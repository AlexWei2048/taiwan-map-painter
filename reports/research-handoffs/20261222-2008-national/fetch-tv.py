from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import unquote,urljoin,quote
import urllib.request as U,hashlib,json,concurrent.futures as C
types={'總統':'president','區域立委':'regional','立委不分區政黨票':'party','平地原住民立委':'plains','山地原住民立委':'mountain'}
class P(HTMLParser):
 def __init__(self):super().__init__();self.links=[]
 def handle_starttag(self,t,a):
  h=dict(a).get('href','');n=unquote(h)
  if t=='a' and '/data/csv/' in n and '_2008_' in n:
   typ,_,area=n.split('/data/csv/')[-1].split('_',2);area=area.split('.csv')[0]
   if typ in types:self.links.append((types[typ],area,urljoin('https://www.taiwanvotes.tw/',quote(n,safe=':/?=&%'))))
p=P();p.feed(Path('../2010-metro-mayor/tv-download.html').read_text())
def get(x):
 k,a,u=x
 try:
  b=U.urlopen(U.Request(u,headers={'User-Agent':'Mozilla/5.0','Referer':'https://www.taiwanvotes.tw/'}),timeout=35).read();assert '得票數' in b.decode('utf-8-sig');Path(k+'-tv-'+a+'.csv').write_bytes(b);return [k,a,u,hashlib.sha256(b).hexdigest(),len(b)]
 except Exception as e:return [k,a,u,str(e),0]
with C.ThreadPoolExecutor(max_workers=8) as e:r=list(e.map(get,p.links))
Path('tv-pins.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print('Fetched',sum(bool(i[-1]) for i in r),'/',len(r));print([i[:2]+i[-2:] for i in r if not i[-1]])
