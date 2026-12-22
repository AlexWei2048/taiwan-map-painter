from pathlib import Path
import json,urllib.request as U,urllib.parse as P,concurrent.futures as C,hashlib
from html.parser import HTMLParser
class Parser(HTMLParser):
 links={}
 def handle_starttag(self,t,attrs):
  if t=='a':
   a=dict(attrs).get('href','');n=P.unquote(a)
   for b,label in [('regional','縣市議員'),('plains','平地原住民議員'),('mountain','山地原住民議員')]:
    if '/data/csv/'+label+'_2009-10_' in n:
     self.links[b,n.split('_')[-1].split('.')[0]]=P.urljoin('https://www.taiwanvotes.tw/',a)
p=Parser();p.feed(Path('../2010-metro-mayor/tv-download.html').read_text())
codes={r['prv_code']+r['city_code']:r['area_name'] for arr in json.load(open('../2009-county-mayor/city-profiles.json')).values() for r in arr}
ballots={'regional':('T1','6ca2d0e461edce590d76d0270575165c'),'plains':('T2','aeee6c746ad3d5c9a58aa6f6289dec5d'),'mountain':('T3','98cb3b9425094191c481e6c467b3a26f')}
tasks=[]
for c,name in codes.items():
 for b,(label,theme) in ballots.items():
  if (b,name) not in p.links:continue
  for t,l in [('tickets','L'),('profiles','L'),('town-profiles','D')]:
   if t=='town-profiles':continue
   tasks.append((c,b,t,f'https://db.cec.gov.tw/static/elections/data/{t}/ELC/T2/{label}/{theme}/{l}/{c[:2]}_{c[2:]}_00_000_0000.json'))
  tasks.append((c,b,'tv',p.links[b,name]))
def get(x):
 c,k,t,u=x;f=Path(f'{c}-{k}-{t}.'+('csv' if t=='tv' else 'json'))
 try:
  b=U.urlopen(U.Request(u,headers={'User-Agent':'Mozilla/5.0','Referer':'https://www.taiwanvotes.tw/' if t=='tv' else 'https://db.cec.gov.tw/'}),timeout=35).read()
  if t!='tv':json.loads(b)
  else:assert '得票數' in b.decode('utf-8-sig')
  f.write_bytes(b);return c,k,t,u,hashlib.sha256(b).hexdigest(),len(b)
 except Exception as e:return c,k,t,u,str(e),0
with C.ThreadPoolExecutor(max_workers=8) as e:r=list(e.map(get,tasks))
Path('sources.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print('success',sum(bool(x[-1]) for x in r),'/',len(r));print([x[:3]+x[-2:] for x in r if not x[-1]])
