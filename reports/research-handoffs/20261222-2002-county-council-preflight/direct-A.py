import csv,json,concurrent.futures as f,hashlib,subprocess
from pathlib import Path
themes={'區域':('T1','8178fcf3d7aabd51203614f208b75031'),'平原':('T2','d926cb4c22f10843cba98e9204d261fd'),'山原':('T3','4e2234748f2ac1e777228490d344c2f0')}
a=[]
for b,(leg,h) in themes.items():
 if b!='區域':continue
 cs=[(r[0],r[1])for r in csv.reader(open(b+'-elbase.csv',encoding='utf-8-sig'))if r[2:5]==['00','000','0000'] and r[0]!='00' and r[1]!='000']
 for p,c in cs:
  for k in ['profiles','tickets']:
   a.append((f'{b}-{p+c}-{k}-A.json',f'https://db.cec.gov.tw/static/elections/data/{k}/ELC/T2/{leg}/{h}/A/{p}_{c}_00_000_0000.json'))
def get(e):
 n,u=e;p=Path(n);r=subprocess.run(['curl','-fLsS','--max-time','35',u,'-o',n],capture_output=True)
 if r.returncode:return [n,u,r.stderr.decode(),0]
 b=p.read_bytes()
 try:assert isinstance(json.loads(b),dict)
 except:return [n,u,'bad json',0]
 return [n,u,hashlib.sha256(b).hexdigest(),len(b)]
with f.ThreadPoolExecutor(max_workers=8)as p:out=list(p.map(get,a))
json.dump(out,open('direct-A-pins.json','w'));print('direct',sum(x[-1]>0 for x in out),'/',len(out),flush=True)
