import csv,hashlib,json,re,subprocess
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin,urlsplit,unquote
root=Path('n2016');stage=Path('regstage')
class Links(HTMLParser):
 def __init__(self):super().__init__();self.l={}
 def handle_starttag(self,t,a):
  h=dict(a).get('href','');p=unquote(urlsplit(h).path).split('/')[-1]
  if t=='a' and p.startswith('區域立委_2016_'):
   self.l[p.split('_')[-1].removesuffix('.csv')]=urljoin('https://www.taiwanvotes.tw/download/',h)
ls=Links();ls.feed((root/'tv-index.html').read_text());assert len(ls.l)==22
out=root/'tv';out.mkdir(exist_ok=True)
paths=sorted(p for p in (root/'regional-shards').glob('*.json') if p.stem.isdigit())
def each(p):
 x=json.load(p.open());code=p.stem; county=x['units'][0]['countyOfficial']; url=ls.l[county]
 dest=out/(code+'.csv');subprocess.run(['curl','-fsSL','--retry','1','--max-time','28',url,'-o',str(dest)],check=True)
 a={};c={q['id']:q for q in x['candidates']}
 for u in x['units']:
  for id,v in u['votes']:
   n=c[id];k=(u['townOfficial'],u['nameOfficial'],u['districtCode'],n['number'],n['nameOfficial'])
   assert k not in a; a[k]=v
 b={}
 for r in csv.DictReader(dest.open(encoding='utf-8-sig')):
  assert r['屆期']=='2016' and r['縣市']==county
  m=re.search(r'第(\d+)選區$',r['選區']); assert m
  k=(r['鄉鎮市區'],r['村里'],m[1].zfill(2),r['號次'],r['候選人'])
  assert k not in b,k; b[k]=int(r['得票數'].replace(',',''))
 both=a.keys()&b.keys();different=[(k,a[k],b[k]) for k in sorted(both) if a[k]!=b[k]]
 return code,{'url':url,'sha256':hashlib.sha256(dest.read_bytes()).hexdigest(),'exact':len(both)-len(different),'mismatch':different,'missing':[(k,a[k]) for k in sorted(a.keys()-b.keys())],'extra':[(k,b[k]) for k in sorted(b.keys()-a.keys())]}
with ThreadPoolExecutor(max_workers=6) as ex:d=dict(ex.map(each,paths))
(root/'tv-regional-proof.json').write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
for k,v in d.items():print(k,v['exact'],len(v['mismatch']),len(v['missing']),len(v['extra']))
