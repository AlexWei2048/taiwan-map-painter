import csv,json,concurrent.futures as f,hashlib,subprocess
from pathlib import Path
cs=[(r[0],r[1]) for r in csv.reader(open('1996-elbase.csv',encoding='utf-8-sig')) if r[2:5]==['00','000','0000'] and r[0]!='00'];jobs=[]
for p,c in cs:
 for k,l in [('tickets','D'),('profiles','D'),('tickets','L'),('profiles','L')]:
  jobs.append((f'1996-{p+c}-{k}-{l}.json',f'https://db.cec.gov.tw/static/elections/data/{k}/ELC/N0/N1/040a6f261826dc8c7f3a8c15c679e4ef/{l}/{p}_{c}_00_000_0000.json'))
def get(e):
 n,u=e;p=Path(n);r=subprocess.run(['curl','-fLsS','--max-time','45',u,'-o',n],capture_output=True)
 if r.returncode:return [n,u,r.stderr.decode(),0]
 b=p.read_bytes()
 try:assert isinstance(json.loads(b),dict)
 except:return [n,u,'bad json',0]
 return [n,u,hashlib.sha256(b).hexdigest(),len(b)]
with f.ThreadPoolExecutor(max_workers=10) as p:out=list(p.map(get,jobs))
json.dump(out,open('direct-pins.json','w'));print('direct',sum(bool(x[-1])for x in out),'/',len(out),flush=True)
