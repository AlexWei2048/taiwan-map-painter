import json,urllib.request as U,urllib.parse as P,hashlib,concurrent.futures as C
from pathlib import Path
trees={'regional':('直轄市區域議員','82651c02bc8fec94c43855263e22cb40d715e2b3'),'plains':('直轄市平原議員','fa9601074fdec7227586daa900e078c7abe3adad'),'mountain':('直轄市山原議員','c0cc67267fda6a8b547e4aa639fd73da11468f74')};tasks=[]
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
