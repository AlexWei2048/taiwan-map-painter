from pathlib import Path
import json,urllib.request as U,urllib.parse as P,concurrent.futures as C,hashlib
from html.parser import HTMLParser
class Parser(HTMLParser):
 links={}
 def handle_starttag(self,t,attrs):
  if t=='a':
   a=dict(attrs).get('href','');n=P.unquote(a)
   if '/data/csv/縣市長_2009-10_' in n:
    name=n.split('_')[-1].split('.')[0];self.links[name]=P.urljoin('https://www.taiwanvotes.tw/',a)
p=Parser();p.feed(Path('../2010-metro-mayor/tv-download.html').read_text())
tasks=[]
for a in json.load(open('city-profiles.json')).values():
 for r in a:
  c=r['prv_code']+r['city_code'];name=r['area_name']
  for t in ['tickets','profiles']:tasks.append((c,t,f'https://db.cec.gov.tw/static/elections/data/{t}/ELC/C2/00/ca9356e2d1cdde43ef4f7115f4898bf5/L/{c[:2]}_{c[2:]}_00_000_0000.json'))
  if name in p.links:tasks.append((c,'tv',p.links[name]))
  else:print('not in catalog',c,name)
def get(x):
 c,t,u=x
 try:
  b=U.urlopen(U.Request(u,headers={'User-Agent':'Mozilla/5.0','Referer':'https://www.taiwanvotes.tw/' if t=='tv' else 'https://db.cec.gov.tw/'}),timeout=35).read()
  if t!='tv':json.loads(b)
  else:assert '得票數' in b.decode('utf-8-sig')
  Path(f'{c}-{t}.'+('csv' if t=='tv' else 'json')).write_bytes(b);return c,t,u,hashlib.sha256(b).hexdigest(),len(b)
 except Exception as e:return c,t,u,str(e),0
with C.ThreadPoolExecutor(max_workers=8) as e:r=list(e.map(get,tasks))
Path('sources.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print('success',sum(bool(x[-1]) for x in r),'/',len(r));print([x[:2]+x[-2:] for x in r if not x[-1]])
