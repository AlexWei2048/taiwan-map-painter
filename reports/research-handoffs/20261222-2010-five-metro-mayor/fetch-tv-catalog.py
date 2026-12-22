from pathlib import Path
from urllib.request import urlopen,Request
import json,hashlib,concurrent.futures
m={'臺北市':'01000','新北市':'02000','臺中市':'03000','臺南市':'04000','高雄市':'05000'}
t={'縣市長':'mayor','縣市議員':'regional','平地原住民議員':'plains','山地原住民議員':'mountain'}
tasks=[]
for name,url in json.load(open('tv-catalog-matches.json')):
 label,yr,city=name.split('/')[-1].split('_');city=city.split('.')[0]
 if label in t:tasks.append((m[city],t[label],url))
def get(x):
 c,k,u=x
 try:
  b=urlopen(Request(u,headers={'User-Agent':'Mozilla/5.0','Referer':'https://www.taiwanvotes.tw/'}),timeout=30).read()
  assert '得票數' in b.decode('utf-8-sig')
  p=Path(f'{c}-tv.csv') if k=='mayor' else Path('../2010-metro-council')/f'{c}-{k}-tv.csv'
  p.write_bytes(b);return c,k,u,hashlib.sha256(b).hexdigest(),len(b)
 except Exception as e:return c,k,u,str(e),0
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as e:r=list(e.map(get,tasks))
Path('tv-results-index.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print('success',sum(bool(x[-1]) for x in r),'/',len(r));print([x for x in r if not x[-1]])
