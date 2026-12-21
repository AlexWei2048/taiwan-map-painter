from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import unquote,urljoin,urlsplit
import hashlib,csv,json,sys,subprocess
folder,html=map(Path,sys.argv[1:3]); rd=lambda p:json.loads(p.read_text())
class Links(HTMLParser):
 def __init__(self):super().__init__();self.paths={}
 def handle_starttag(self,t,a):
  u=dict(a).get('href','');p=unquote(urlsplit(u).path).split('/')[-1]
  if t=='a' and any(p.startswith(k+'_2020_') for k in ('平地原住民立委','山地原住民立委')):
   self.paths[p.removesuffix('.csv')]=urljoin('https://www.taiwanvotes.tw/download/',u)
links=Links();links.feed(html.read_text()); assert len(links.paths)==44
files=sorted(folder.glob('plains-*.json'))+sorted(folder.glob('mountain-*.json'))
assert len(files)==34
def check(f):
 s=rd(f); n=s['units'][0]['countyOfficial']; kind='平地原住民立委' if s['ballot']=='plains' else '山地原住民立委'
 u=links.paths[f'{kind}_2020_{n}'];p=folder/'tv'/f'{f.stem}.csv'
 subprocess.run(['curl','-fsSL','--max-time','24',u,'-o',str(p)],check=True)
 ids={c['id']:c['number'] for c in s['candidates']};own={}
 for o in s['units']:
  for id,v in o['votes']:
   k=(o['countyOfficial'],o['townOfficial'],o['nameOfficial'],ids[id]);assert k not in own
   own[k]=v
 tv={}
 for a in csv.DictReader(p.open(encoding='utf-8-sig')):
  k=tuple(a[v] for v in ('縣市','鄉鎮市區','村里','號次'))
  assert k not in tv and a['屆期']=='2020'
  tv[k]=int(a['得票數'].replace(',',''))
 hits=set(own)&set(tv); dif=[(k,own[k],tv[k]) for k in sorted(hits) if own[k]!=tv[k]]
 return f.stem,dict(url=u,sha256=hashlib.sha256(p.read_bytes()).hexdigest(),source='same_cec_derivative',cec=len(own),tv=len(tv),exact=len(hits)-len(dif),missing=sorted(set(own)-set(tv)),extra=sorted(set(tv)-set(own)),discrepancies=dif)
with ThreadPoolExecutor(max_workers=4) as pool:
 results=dict(pool.map(check,files))
for k,v in results.items(): print(k, v['exact'],len(v['missing']),len(v['extra']),len(v['discrepancies']),flush=True)
(folder/'cross-check.json').write_text(json.dumps(results,ensure_ascii=False,separators=(',',':'))+'\n')
