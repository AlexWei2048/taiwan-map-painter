from pathlib import Path
from urllib.request import urlopen,Request
import json,hashlib,concurrent.futures
rows=json.load(open('expected-geo.json'))
def get(x):
 u='https://raw.githubusercontent.com/Kaz9487/tw-election-atlas/a97be58c2256a15334bcc0c9357bba76489f880e/'+x['path'];c=x['path'].split('/')[-1][:5]
 try:
  b=urlopen(Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=35).read();assert len(b)==x['size'] and hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==x['sha'];Path(c+'-geo-10012.json').write_bytes(b);return c,u,x['sha'],hashlib.sha256(b).hexdigest(),len(b)
 except Exception as e:return c,u,x['sha'],str(e),0
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as e:r=list(e.map(get,rows))
Path('geo-source-index.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print('success',sum(bool(x[-1]) for x in r),'/',len(r))
