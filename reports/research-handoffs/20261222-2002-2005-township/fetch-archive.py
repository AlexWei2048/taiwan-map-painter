import subprocess,urllib.parse as u,concurrent.futures as f,hashlib,json
from pathlib import Path
base='https://raw.githubusercontent.com/kiang/db.cec.gov.tw/e1ddf82858b64ab41572e7dece0119d528d0c858/'
nb='https://raw.githubusercontent.com/chienjchienj/twCecData/041643590b26858796d512e18bac86c06d45df9d/'
a=[(f'{y}-{k}.csv',base+u.quote(f'voteData/{f}/{k}.csv')) for y,f in [(2002,'2002鄉鎮市長選舉'),(2005,'2005鄉鎮市長')] for k in ['elbase','elcand','elctks','elprof']]
a+=[(f'{y}-nccu-{k}.csv',nb+u.quote(('選舉概況表/鄉鎮/' if k=='stats' else '鄉鎮市長/')+f'第{i}屆鄉鎮(縣轄市)長選舉.csv')) for y,i in [(2002,14),(2005,15)] for k in ['votes','stats']]
def get(e):
 n,url=e;r=subprocess.run(['curl','-fLsS','--max-time','45',url,'-o',n],capture_output=True)
 if r.returncode:return [n,url,r.stderr.decode(),0]
 b=Path(n).read_bytes();print(n,len(b),flush=True);return [n,url,hashlib.sha256(b).hexdigest(),len(b)]
with f.ThreadPoolExecutor(max_workers=8) as p:out=list(p.map(get,a))
json.dump(out[:8],open('cec-pins.json','w'));json.dump(out[8:],open('nccu-pins.json','w'))
