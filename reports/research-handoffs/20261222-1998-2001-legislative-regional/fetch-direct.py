import csv,json,concurrent.futures as f,hashlib,subprocess
from pathlib import Path
a=[]
for y,h in [(1998,'b09574a77dbe889722955d9fd9f3cb6b'),(2001,'dbf33acb7a3fdbef8add05a981734a75')]:
 cs=[(r[0],r[1]) for r in csv.reader(open(f'{y}-elbase.csv',encoding='utf-8-sig')) if r[2:5]==['00','000','0000'] and r[0]!='00']
 for p,c in cs:
  for k,l in [('tickets','L'),('profiles','L'),('profiles','D'),('tickets','D')]:
   a.append([f'{y}-{p+c}-{k}-{l}.json',f'https://db.cec.gov.tw/static/elections/data/{k}/ELC/L0/L1/{h}/{l}/{p}_{c}_00_000_0000.json'])
def get(e):
 n,url=e;p=Path(n)
 r=subprocess.run(['curl','-fLsS','--max-time','40',url,'-o',n],capture_output=True)
 if r.returncode:return [n,url,r.stderr.decode(),0]
 b=p.read_bytes()
 try:d=json.loads(b);assert isinstance(d,dict)
 except:return [n,url,'bad json',0]
 return [n,url,hashlib.sha256(b).hexdigest(),len(b)]
with f.ThreadPoolExecutor(max_workers=10) as p:out=list(p.map(get,a))
json.dump(out,open('direct-pins.json','w'));print('direct',sum(bool(x[-1]) for x in out),'/',len(out),[x[:1]+x[-2:] for x in out if not x[-1]][:30],flush=True)
