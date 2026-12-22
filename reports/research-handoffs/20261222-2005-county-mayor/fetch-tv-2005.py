import json,urllib.request as U,urllib.parse as P,concurrent.futures as C,hashlib
from html.parser import HTMLParser
from pathlib import Path
class Parser(HTMLParser):
 def __init__(self):super().__init__();self.links={}
 def handle_starttag(self,t,a):
  h=dict(a).get('href','');n=P.unquote(h)
  if t=='a' and '/data/csv/縣市長_2005-06_' in n:
   area=n.split('_',2)[-1].split('.csv')[0];self.links[area]=P.urljoin('https://www.taiwanvotes.tw/',P.quote(n,safe=':/?=&%'))
p=Parser();p.feed(Path('tv-download.html').read_text())
j=[(x['prv_code']+x['city_code'],p.links[x['area_name']]) for rr in json.load(open('city-profiles.json')).values() for x in rr]
def get(x):
 c,u=x
 try:
  b=U.urlopen(U.Request(u,headers={'User-Agent':'Mozilla/5.0','Referer':'https://www.taiwanvotes.tw/'}),timeout=30).read();Path(c+'-tv.csv').write_bytes(b);return [c,u,hashlib.sha256(b).hexdigest(),len(b)]
 except Exception as e:return [c,u,str(e),0]
with C.ThreadPoolExecutor(max_workers=8) as ex:r=list(ex.map(get,j))
Path('tv-pins.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print(sum(bool(x[-1]) for x in r),len(r))
