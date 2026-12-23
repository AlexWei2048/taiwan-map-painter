import json,urllib.request as U,urllib.parse as P,concurrent.futures as C,hashlib
from pathlib import Path
B='https://db.cec.gov.tw/static/elections/data/'
H='38b0ef91b5866696f58891ecf69cb3c7'
def get(x):
 k,u=x
 try:
  b=U.urlopen(U.Request(u,headers={'User-Agent':'Mozilla/5.0','Referer':'https://db.cec.gov.tw/'}),timeout=45).read();Path(k).write_bytes(b);return [k,u,hashlib.sha256(b).hexdigest(),len(b)]
 except Exception as e:return [k,u,str(e),0]
j=[]
for x in json.load(open('city-profiles.json'))['00_000_00_000_0000']:
 c=x['prv_code']+x['city_code']
 for k,l in [('tickets','L'),('profiles','L'),('profiles','D'),('tickets','D')]:j.append((f'{c}-{k}-{l}.json',B+f'{k}/ELC/P0/00/{H}/{l}/{c[:2]}_{c[2:]}_00_000_0000.json'))
with C.ThreadPoolExecutor(max_workers=10) as ex:
 r=list(ex.map(get,j))
Path('direct-pins.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print('success',sum(bool(x[-1])for x in r),len(r),'fail',[(x[0],x[2])for x in r if not x[-1]],flush=True)
