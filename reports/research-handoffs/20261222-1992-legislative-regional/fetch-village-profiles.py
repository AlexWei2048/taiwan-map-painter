from html.parser import HTMLParser
from pathlib import Path
import urllib.parse,subprocess,concurrent.futures,hashlib,json
class P(HTMLParser):
 def __init__(self):super().__init__();self.links=[]
 def handle_starttag(self,t,a):
  if t=='a':
   x=dict(a).get('href','')
   if x.startswith('vote22.asp?pass1='):self.links.append(x)
a=[]
for f in sorted(Path('.').glob('profile-*.html')):
 p=P();p.feed(f.read_text(errors='replace'));i=int(f.stem.split('-')[-1])
 for j,x in enumerate(dict.fromkeys(p.links)):
  u,v=x.split('=',1);a.append((i,j,'https://vote.nccu.edu.tw/cec/'+u+'='+urllib.parse.quote(v,safe='')))
print('links',len(a),'districts',len({x[0]for x in a}),flush=True)
def get(x):
 i,j,u=x;n=f'village-profile-{i}-{j}.html';p=Path(n)
 if not p.exists():
  r=subprocess.run(['curl','-fLsS','--max-time','45',u,'-o',n],capture_output=True)
  if r.returncode:return [i,j,u,0,r.stderr.decode()[:250]]
 b=p.read_bytes();return [i,j,u,len(b),hashlib.sha256(b).hexdigest()]
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as p:
 out=[]
 for r in p.map(get,a):
  out.append(r)
  if len(out)%20==0:print(len(out),'/',len(a),'ok',sum(x[3]>0 for x in out),flush=True)
json.dump(out,open('village-profile-pins.json','w'));print('completed',sum(x[3]>0 for x in out),'/',len(out),flush=True)
