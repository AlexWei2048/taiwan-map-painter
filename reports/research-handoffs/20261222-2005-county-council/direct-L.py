import csv,json,concurrent.futures as f,hashlib,subprocess
from pathlib import Path
themes={'區域':('T1','b7242ac7d8f160998b8e2d07293c9785'),'平原':('T2','7393cd9f10c13e4b90aec3dddf74eeed'),'山原':('T3','4a83969c983a6752ccebb1577daa7b11')}
a=[]
for b,(leg,h) in themes.items():
 if b!='區域':continue
 cs=[(r[0],r[1])for r in csv.reader(open(b+'-elbase.csv',encoding='utf-8-sig'))if r[2:5]==['00','000','0000'] and r[0]!='00' and r[1]!='000']
 for p,c in cs:
  for k in ['profiles','tickets']:
   a.append((f'{b}-{p+c}-{k}-L.json',f'https://db.cec.gov.tw/static/elections/data/{k}/ELC/T2/{leg}/{h}/L/{p}_{c}_00_000_0000.json'))
def get(e):
 n,u=e;p=Path(n);r=subprocess.run(['curl','-fLsS','--max-time','35',u,'-o',n],capture_output=True)
 if r.returncode:return [n,u,r.stderr.decode(),0]
 b=p.read_bytes()
 try:assert isinstance(json.loads(b),dict)
 except:return [n,u,'bad json',0]
 return [n,u,hashlib.sha256(b).hexdigest(),len(b)]
with f.ThreadPoolExecutor(max_workers=8)as p:out=list(p.map(get,a))
json.dump(out,open('direct-L-pins.json','w'));print('direct',sum(x[-1]>0 for x in out),'/',len(out),flush=True)
