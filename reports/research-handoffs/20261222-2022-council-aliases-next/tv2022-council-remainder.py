from html.parser import HTMLParser
from urllib.parse import unquote,urlsplit,urljoin
from pathlib import Path
import csv,subprocess,hashlib,json,re,sys
from concurrent.futures import ThreadPoolExecutor
cand,html,tmp,out=map(Path,sys.argv[1:5]);tmp.mkdir(exist_ok=True)
class Links(HTMLParser):
 def __init__(self):super().__init__();self.l={}
 def handle_starttag(self,t,a):
  if t!='a':return
  h=dict(a).get('href','');p=unquote(urlsplit(h).path).split('/')[-1]
  for kind,b in [('縣市議員','regional'),('平地原住民議員','plains'),('山地原住民議員','mountain')]:
   if p.startswith(kind+'_2022_'):self.l[b,p.split('_')[-1].removesuffix('.csv')]=urljoin('https://www.taiwanvotes.tw/download/',h)
ix=Links();ix.feed(html.read_text())
def each(p):
 x=json.load(p.open());b,c=p.stem.split('-');u=ix.l.get((b,x['units'][0]['countyOfficial']))
 if not u:return p.stem,dict(unavailable='not in download catalogue')
 f=tmp/(b+'-'+c+'.csv');res=subprocess.run(['curl','-fsSL','--max-time','18','--retry','1',u,'-o',str(f)],capture_output=True,text=True)
 if res.returncode:return p.stem,dict(url=u,unavailable=res.stderr[-300:])
 a={};meta={n['id']:n for n in x['candidates']}
 for r in x['units']:
  for id,v in r['votes']:
   n=meta[id];k=(r['townOfficial'],r['nameOfficial'],r['districtCode'],n['number'],n['nameOfficial']);assert k not in a;a[k]=v
 got={}
 for r in csv.DictReader(f.open(encoding='utf-8-sig')):
  assert r['屆期']=='2022' and r['縣市']==x['units'][0]['countyOfficial']
  d=re.search(r'第(\d+)選舉區$',r['選區']);assert d
  k=(r['鄉鎮市區'],r['村里'],d[1].zfill(2),r['號次'],r['候選人']);assert k not in got
  got[k]=int(r['得票數'].replace(',',''))
 k0=a.keys()&got.keys();bad=[(k,a[k],got[k]) for k in sorted(k0) if a[k]!=got[k]]
 return p.stem,dict(url=u,sha256=hashlib.sha256(f.read_bytes()).hexdigest(),exact=len(k0)-len(bad),diff=bad,missing=[(k,a[k]) for k in sorted(a.keys()-got.keys())],extra=[(k,got[k]) for k in sorted(got.keys()-a.keys())])
with ThreadPoolExecutor(max_workers=6) as p:v=dict(p.map(each,sorted(f for f in cand.glob('*.json') if re.fullmatch(r'(regional|plains|mountain)-[0-9]{5}',f.stem))))
out.write_text(json.dumps(v,ensure_ascii=False,separators=(',',':'))+'\n')
for n,w in v.items():print(n,w.get('unavailable') or [w['exact'],len(w['diff']),len(w['missing']),len(w['extra'])])
