import concurrent.futures,hashlib,subprocess,json,urllib.parse as u
from pathlib import Path
a=[]
base='https://raw.githubusercontent.com/kiang/db.cec.gov.tw/e1ddf82858b64ab41572e7dece0119d528d0c858/'
for b in ['區域','平原','山原']:
 for f in ['elbase','elcand','elctks','elprof']:
  a.append([b+'-'+f+'.csv',base+u.quote('voteData/2002縣市議員/'+b+'/'+f+'.csv',safe='/')])
base='https://raw.githubusercontent.com/chienjchienj/twCecData/041643590b26858796d512e18bac86c06d45df9d/'
for k,p in [('votes',''),('stats','選舉概況表/')]:
 a.append(['nccu-'+k+'.csv',base+u.quote(p+'縣(市)議員/第15屆縣(市)議員選舉.csv',safe='/')])
def get(x):
 n,url=x;r=subprocess.run(['curl','-fLsS','--max-time','60',url,'-o',n],capture_output=True)
 if r.returncode:return [n,url,r.stderr.decode(),0]
 b=Path(n).read_bytes();return [n,url,hashlib.sha256(b).hexdigest(),len(b)]
with concurrent.futures.ThreadPoolExecutor(max_workers=8)as p:r=list(p.map(get,a))
json.dump(r,open('pins.json','w'),ensure_ascii=False);print([(z[0],z[-1])for z in r],flush=True)
