import urllib.request as U,urllib.parse as P,concurrent.futures as C,hashlib,json
from pathlib import Path
b='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/3ae16237ad085e0499cb739c56309b6b92c4f67e/'
d=json.load(open('verified-three-source-towns.json'))
j=[('registry.json','assets/village-geography.json')]+[(f'{c}-Dec2004.json',f'assets/village-elections/2004-legislative-regional/{c}.json')for c in d]
def get(x):
 f,p=x;u=b+P.quote(p,safe='/')
 try:
  r=U.urlopen(U.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=60).read();Path(f).write_bytes(r);return [f,u,hashlib.sha256(r).hexdigest(),len(r),hashlib.sha1(b'blob '+str(len(r)).encode()+bytes([0])+r).hexdigest()]
 except Exception as e:return [f,u,str(e),0]
with C.ThreadPoolExecutor(max_workers=10)as ex:r=list(ex.map(get,j))
Path('map-pins.json').write_text(json.dumps(r,ensure_ascii=False,indent=2))
print('successful',sum(x[3]>0 for x in r),len(r),'failed',[(x[0],x[2])for x in r if not x[3]])
