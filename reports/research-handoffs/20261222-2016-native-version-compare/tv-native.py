import csv,hashlib,json,sys,subprocess,collections as C
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin,urlsplit,unquote
cur,old,out=map(Path,sys.argv[1:4])
class Links(HTMLParser):
 def __init__(self):super().__init__();self.links={}
 def handle_starttag(self,t,a):
  h=dict(a).get('href','');p=unquote(urlsplit(h).path).split('/')[-1]
  for b,s in [('plains','平地原住民立委'),('mountain','山地原住民立委')]:
   if t=='a' and p.startswith(s+'_2016_'):self.links[b,p.split('_')[-1].removesuffix('.csv')]=urljoin('https://www.taiwanvotes.tw/download/',h)
p=Links();p.feed((cur/'tv-index.html').read_text());assert len(p.links)==44
def read(p):return csv.reader(p.open(encoding='utf-8-sig'))
def grouped(root,b):
 base={tuple(r[:5]):r[5] for r in read(root/b/'elbase.csv')}
 candies={r[5]:r[6] for r in read(root/b/'elcand.csv')}
 o=C.defaultdict(dict)
 for r in read(root/b/'elctks.csv'):
  if r[5]!='0' or r[3]=='000' or r[4]=='0000':continue
  a,c,_,town,village=r[:5]
  cn=base[a,c,'00','000','0000'];tn=base[a,c,'00',town,'0000'];vn=base[a,c,'00',town,village]
  k=(tn,vn,r[6],candies[r[6]])
  assert k not in o[cn],(root,b,cn,k)
  o[cn][k]=int(r[7])
 return o
expected={(b,k):grouped(root,b) for b in ('plains','mountain') for k,root in [('older',old),('current',cur)]}
download=old/'tv';download.mkdir(exist_ok=True)
def run(z):
 (b,c),u=z; dst=download/f'{b}-{c}.csv';subprocess.run(['curl','-fsSL','--retry','1','--max-time','30',u,'-o',str(dst)],check=True)
 a={}
 for r in csv.DictReader(dst.open(encoding='utf-8-sig')):
  assert r['縣市']==c and r['屆期']=='2016'
  k=(r['鄉鎮市區'],r['村里'],r['號次'],r['候選人']);assert k not in a
  a[k]=int(r['得票數'].replace(',',''))
 v={'url':u,'sha256':hashlib.sha256(dst.read_bytes()).hexdigest(),'cells':len(a)}
 pair={k:expected[b,k][c] for k in ('older','current')}
 for n,j in pair.items():
  its=a.keys()&j.keys()
  v[n]={'exact':sum(a[k]==j[k] for k in its),'numericDifference':sum(a[k]!=j[k] for k in its),'notInThatVersion':len(a.keys()-j.keys()),'extraInThatVersion':len(j.keys()-a.keys())}
 v['resolveChangedVotes']=dict(C.Counter(('older' if a[k]==pair['older'][k] else 'current' if a[k]==pair['current'][k] else 'neither') for k in (pair['older'].keys()&pair['current'].keys()&a.keys()) if pair['older'][k]!=pair['current'][k]))
 return b,c,v
with ThreadPoolExecutor(max_workers=6) as e:d=list(e.map(run,p.links.items()))
out.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
for b in ('plains','mountain'):
 print(b,'resolveChangedVotes',dict(sum((C.Counter(row[2]['resolveChangedVotes']) for row in d if row[0]==b),C.Counter())))
 for k in ('older','current'):
  print(k,dict(sum((C.Counter(row[2][k]) for row in d if row[0]==b),C.Counter())))
