import json,urllib.parse as u,subprocess,concurrent.futures,hashlib,csv
from pathlib import Path
a=json.load(open('links.json'))
def get(x):
  n=u.unquote(x).split('/')[-1].split('?')[0];p=Path(n)
  if not p.exists():
   r=subprocess.run(['curl','-fLsS','--max-time','60','https://www.taiwanvotes.tw'+x,'-o',n],capture_output=True)
   if r.returncode:return [n,'https://www.taiwanvotes.tw'+x,r.stderr.decode(),0]
  b=p.read_bytes();print(n,len(b),flush=True);return [n,'https://www.taiwanvotes.tw'+x,hashlib.sha256(b).hexdigest(),len(b)]
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as p:out=list(p.map(get,a))
json.dump(out,open('tv-pins.json','w'))
