import concurrent.futures as F,json,hashlib,subprocess
from pathlib import Path
from urllib.parse import quote
cec='https://raw.githubusercontent.com/kiang/db.cec.gov.tw/e1ddf82858b64ab41572e7dece0119d528d0c858/'
nccu='https://raw.githubusercontent.com/chienjchienj/twCecData/041643590b26858796d512e18bac86c06d45df9d/'
jobs=[]
for f in ('elbase','elctks','elcand','elprof'):
 jobs.append((f'1998-{f}.csv',cec+quote(f'voteData/1998鄉鎮市長/{f}.csv')))
# actual mirrored paths, pinned tree inventory
x=json.load(open('/tmp/isl2001mayor/nccu-mirror-tree.json'))
for a in x['tree']:
 if '第13屆鄉鎮(縣轄市)長選舉.csv' in a['path']:
  jobs.append(('1998-nccu-'+('stats' if a['path'].startswith('選舉概況表/') else 'votes')+'.csv',nccu+quote(a['path'])))
def get(job):
 p,u=job;r=subprocess.run(['curl','-fLsS','--max-time','45',u,'-o',p],capture_output=True)
 if r.returncode:return [p,u,r.stderr.decode(),0]
 b=Path(p).read_bytes();return [p,u,hashlib.sha256(b).hexdigest(),len(b)]
with F.ThreadPoolExecutor(max_workers=6) as pool:out=list(pool.map(get,jobs))
json.dump(out,open('pins.json','w'));print(out)
