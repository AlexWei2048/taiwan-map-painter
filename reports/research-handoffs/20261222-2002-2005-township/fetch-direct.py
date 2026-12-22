import csv,json,concurrent.futures as f,hashlib,subprocess
from pathlib import Path
a=[]
for y,h in [(2002,'32b6dc971e2bcdd8d865fbb37c44012b'),(2005,'01d4e5b37a39e04e65f1f7ab79cc5be4')]:
 cs=[(r[0],r[1]) for r in csv.reader(open(f'{y}-elbase.csv',encoding='utf-8-sig')) if r[2:5]==['00','000','0000'] and r[0]!='00']
 for p,c in cs:
  for k,l in [('tickets','L'),('profiles','L'),('profiles','D'),('tickets','D')]:
   a.append([f'{y}-{p+c}-{k}-{l}.json',f'https://db.cec.gov.tw/static/elections/data/{k}/ELC/D2/00/{h}/{l}/{p}_{c}_00_000_0000.json'])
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
