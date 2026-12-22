from urllib.request import urlopen,Request
from pathlib import Path
import json,hashlib,concurrent.futures
rows=json.load(open('expected-archive.json'))
def get(x):
 try:
  b=urlopen(Request(x['url'],headers={'User-Agent':'Mozilla/5.0'}),timeout=45).read()
  assert len(b)==x['size'] and hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==x['blob']
  p=Path(x['ballot']);p.mkdir(exist_ok=True);(p/x['file']).write_bytes(b);x['sha256']=hashlib.sha256(b).hexdigest()
 except Exception as e:x['error']=str(e)
 return x
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as e:r=list(e.map(get,rows))
Path('archive-index.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print([(x['ballot'],x['file'],x.get('error','ok')) for x in r])
