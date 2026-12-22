import csv,json,concurrent.futures as f,hashlib,subprocess
from pathlib import Path
themes={'區域':('T1','3912e98c630d7b5d4fcaec36aac02178'),'平原':('T2','8264e79befb42f8d0f93d1f0ad609407'),'山原':('T3','0d8aa15b66488c2fbff4deabe4a760a3')}
a=[]
for b,(leg,h) in themes.items():
 cs=[(r[0],r[1])for r in csv.reader(open(b+'-elbase.csv',encoding='utf-8-sig'))if r[2:5]==['00','000','0000'] and r[0]!='00' and r[1]!='000']
 for p,c in cs:
  for k in ['profiles','tickets']:
   a.append((f'{b}-{p+c}-{k}-D.json',f'https://db.cec.gov.tw/static/elections/data/{k}/ELC/T2/{leg}/{h}/D/{p}_{c}_00_000_0000.json'))
def get(e):
 n,u=e;p=Path(n);r=subprocess.run(['curl','-fLsS','--max-time','35',u,'-o',n],capture_output=True)
 if r.returncode:return [n,u,r.stderr.decode(),0]
 b=p.read_bytes()
 try:assert isinstance(json.loads(b),dict)
 except:return [n,u,'bad json',0]
 return [n,u,hashlib.sha256(b).hexdigest(),len(b)]
with f.ThreadPoolExecutor(max_workers=8)as p:out=list(p.map(get,a))
json.dump(out,open('direct-pins.json','w'));print('direct',sum(x[-1]>0 for x in out),'/',len(out),flush=True)
