import json,urllib.request as U,concurrent.futures as C,hashlib
from pathlib import Path
base='https://db.cec.gov.tw/static/elections/data/';h='e479e53600167be4d5a9a9ac82948b3b'
def get(x):
 n,u=x
 try:
  b=U.urlopen(U.Request(u,headers={'User-Agent':'Mozilla/5.0','Referer':'https://db.cec.gov.tw/'}),timeout=35).read();Path(n).write_bytes(b);return [n,u,hashlib.sha256(b).hexdigest(),len(b)]
 except Exception as e:return [n,u,str(e),0]
def run(j,name):
 with C.ThreadPoolExecutor(max_workers=8) as e:r=list(e.map(get,j))
 Path(name+'.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print(name,sum(bool(x[-1]) for x in r),len(r),[x[:2]+x[-2:] for x in r if not x[-1]],flush=True)
run([('city-'+k+'.json',base+f'{k}/ELC/N0/00/{h}/C/00_000_00_000_0000.json') for k in ['profiles','tickets']],'city-pins')
j=[]
for rr in json.load(open('city-profiles.json')).values():
 for x in rr:
  p,c=x['prv_code'],x['city_code']
  for k,l in [('tickets','L'),('profiles','L'),('profiles','D')]:j.append((p+c+'-'+k+'-'+l+'.json',base+f'{k}/ELC/N0/00/{h}/{l}/{p}_{c}_00_000_0000.json'))
run(j,'direct-pins')
