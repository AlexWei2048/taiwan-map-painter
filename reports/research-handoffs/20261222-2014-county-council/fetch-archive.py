import json,urllib.request as U,urllib.parse as P,hashlib,concurrent.futures as C
from pathlib import Path
trees={'regional':('縣市區域議員','486cdeef8c6d855a3bb8433f6a449e8958470c9a'),'plains':('縣市平原議員','9b902b5112cb036996e8abea4e98c2a27e20f856'),'mountain':('縣市山原議員','9a6b1b296c371f82f8dfae4e27927fadebdffc2f')};tasks=[]
for k,(n,h) in trees.items():
 a=json.load(U.urlopen(U.Request('https://api.github.com/repos/kiang/db.cec.gov.tw/git/trees/'+h,headers={'User-Agent':'IslandPalette'}),timeout=30))
 for f in a['tree']:
  if f['path'] in ['elbase.csv','elcand.csv','elctks.csv','elprof.csv']:tasks.append((k,n,h,f['path'],f['sha']))
def get(x):
 k,n,t,f,h=x;u='https://raw.githubusercontent.com/kiang/db.cec.gov.tw/master/voteData/'+P.quote('2014-103年地方公職人員選舉')+'/'+P.quote(n)+'/'+f
 try:
  b=U.urlopen(u,timeout=40).read();assert hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==h;Path(k+'-'+f).write_bytes(b);return k,f,u,t,h,hashlib.sha256(b).hexdigest(),len(b)
 except Exception as e:return k,f,u,t,h,str(e),0
with C.ThreadPoolExecutor(max_workers=6) as e:r=list(e.map(get,tasks))
Path('archive-index.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print([(k,f,n) for k,f,u,t,h,x,n in r])
