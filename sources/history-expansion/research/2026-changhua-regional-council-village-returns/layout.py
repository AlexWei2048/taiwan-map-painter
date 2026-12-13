import csv,json,gzip,re
from pathlib import Path
def j(p):return json.loads(gzip.decompress(Path(p).read_bytes()) if p.endswith('.gz') else Path(p).read_bytes())
scopes=j('raw/scope.json.gz')
vr=list(csv.DictReader(open('raw/tv.csv',encoding='utf-8-sig')))
def key(t,v):return t.replace('臺','台'),v.replace('臺','台')
dv={}
for r in vr:
 k=key(r['鄉鎮市區'],r['村里'])
 d=int(re.search(r'第(\d+)選舉區',r['選區'])[1])
 assert d in range(1,9)
 assert dv.setdefault(k,d)==d
D={}
for r in scopes:
 d=dv[key(r['town'],r['rawVillage'])]
 t=r['townCecId']
 D.setdefault(d,{}).setdefault(t,[]).append(r)
assert len(dv)==591 and len(scopes)==1087
def path(k,d,t='000',s='0000'):return f'{k}/10007{d:02}{t}000{s}.html'
if __name__=='__main__':
 for d,ts in sorted(D.items()):
  print(path('T1',d))
  for t,rs in ts.items():
   for k in ('T1','ST'): print(path(k,d,t))
   for r in rs: print(path('T1',d,t,r['station']))
