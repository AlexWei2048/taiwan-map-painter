from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin,urlsplit,unquote
from concurrent.futures import ThreadPoolExecutor
import collections,csv,hashlib,json,subprocess
root=Path('party2016')
class Links(HTMLParser):
 def __init__(self):super().__init__();self.links={}
 def handle_starttag(self,t,a):
  u=dict(a).get('href','')
  p=unquote(urlsplit(u).path).split('/')[-1]
  if t=='a' and p.startswith('立委不分區政黨票_2016_'):self.links[p.split('_')[-1].removesuffix('.csv')]=urljoin('https://www.taiwanvotes.tw/download/',u)
l=Links();l.feed((root/'tv-index.html').read_text());assert len(l.links)==22
def each(p):
 code=p.stem;j=json.loads(p.read_text());u=l.links[j['units'][0]['countyOfficial']]
 dest=root/'tv'/(code+'.csv')
 subprocess.run(['curl','-fsSL','--max-time','24',u,'-o',str(dest)],check=True)
 names={x['id']:x['nameOfficial'] for x in j['candidates']}
 e={}
 for x in j['units']:
  for k,v in x['votes']:
   z=(x['countyOfficial'],x['townOfficial'],x['nameOfficial'],names[k]);assert z not in e;e[z]=v
 a={}
 for x in csv.DictReader(dest.open(encoding='utf-8-sig')):
  z=tuple(x[k] for k in ('縣市','鄉鎮市區','村里','政黨'));assert z not in a and x['屆期']=='2016';a[z]=int(x['得票數'].replace(',',''))
 inter=set(e)&set(a); diff=[(z,e[z],a[z]) for z in sorted(inter) if e[z]!=a[z]]
 return code,{'url':u,'sha256':hashlib.sha256(dest.read_bytes()).hexdigest(),'official':len(e),'derived':len(a),'exact':len(inter)-len(diff),'unmatched':sorted(set(e)-set(a)),'extra':sorted(set(a)-set(e)),'conflicts':diff}
with ThreadPoolExecutor(max_workers=4) as ex:
 o=dict(ex.map(each,sorted(p for p in root.glob('*.json') if p.stem.isdigit())))
(root/'tv-proof.json').write_text(json.dumps(o,ensure_ascii=False,separators=(',',':'))+'\n')
for c,x in o.items():print(c,x['exact'],len(x['unmatched']),len(x['extra']),len(x['conflicts']),flush=True)
