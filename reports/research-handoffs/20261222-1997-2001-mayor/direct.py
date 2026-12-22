import urllib.request as U, concurrent.futures as C, json, hashlib
from pathlib import Path
B='https://db.cec.gov.tw/static/elections/data/'
h={1997:'8a062c6eb5089dceb912a02713b136d8',2001:'333346bf02c9949349a6735cebaddf4f'}
def get(x):
 n,u=x
 try:
  b=U.urlopen(U.Request(u,headers={'User-Agent':'Mozilla/5.0','Referer':'https://db.cec.gov.tw/'}),timeout=35).read();o=json.loads(b);Path(n).write_bytes(b)
  return [n,u,hashlib.sha256(b).hexdigest(),len(b),list(o)[:4],sum(len(v) for v in o.values() if isinstance(v,list))]
 except Exception as e:return [n,u,str(e),0]
jobs=[(f'{y}-county-{k}.json',B+f'{k}/ELC/C2/00/{t}/C/00_000_00_000_0000.json') for y,t in h.items() for k in ['profiles','tickets']]
with C.ThreadPoolExecutor(max_workers=4) as e:p=list(e.map(get,jobs))
print(p,flush=True)
jobs=[]
for y,t in h.items():
 for rr in json.load(open(f'{y}-county-profiles.json')).values():
  if not isinstance(rr,list):continue
  for x in rr:
   if not isinstance(x,dict) or not x.get('prv_code') or not x.get('city_code'):continue
   a=x['prv_code'];c=x['city_code']
   for k,l in [('tickets','L'),('profiles','L'),('profiles','D')]:
    jobs.append((f'{y}-{a}{c}-{k}-{l}.json',B+f'{k}/ELC/C2/00/{t}/{l}/{a}_{c}_00_000_0000.json'))
with C.ThreadPoolExecutor(max_workers=8) as e:r=list(e.map(get,jobs))
Path('direct-pins.json').write_text(json.dumps(p+r,indent=2));print('direct',len(r),sum(x[3]>0 for x in r),[(x[0],x[3],x[-1]) for x in r if x[3]>0][:15],flush=True)
