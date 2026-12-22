import json,urllib.request as U,hashlib,concurrent.futures as C
from pathlib import Path
ref='a97be58c2256a15334bcc0c9357bba76489f880e';codes=['63000','65000','66000','67000','64000'];u='https://api.github.com/repos/Kaz9487/tw-election-atlas/contents/web/public/data/geo/10012/villages?ref='+ref;a=json.load(U.urlopen(U.Request(u,headers={'User-Agent':'IslandPalette'}),timeout=25))
def get(x):
 c=x['name'].split('.')[0];b=U.urlopen(x['download_url'],timeout=30).read();assert hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==x['sha'];Path(c+'-geo-10012.json').write_bytes(b);return [c,x['download_url'],x['sha'],hashlib.sha256(b).hexdigest(),len(b)]
with C.ThreadPoolExecutor(max_workers=5) as e:r=list(e.map(get,[x for x in a if x['name'].split('.')[0] in codes]))
Path('geo-source-index.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print(r)
