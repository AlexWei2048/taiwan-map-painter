from html.parser import HTMLParser
import urllib.parse as P,urllib.request as U,concurrent.futures as C,hashlib,json,csv,sys
from pathlib import Path
class H(HTMLParser):
 def __init__(self):super().__init__();self.l=[]
 def handle_starttag(self,t,a):
  u=P.unquote(dict(a).get('href',''))
  if '/data/csv/縣市長_' in u and ('_1997-98_' in u or '_2001-02_' in u): self.l.append((u.split('/')[-1],P.urljoin('https://www.taiwanvotes.tw/',P.quote(u,safe=':/?=&%'))))
p=H();p.feed(Path('/tmp/isl2000/tv-download.html').read_text());print(len(p.l))
def get(x):
 n,u=x
 try:
  b=U.urlopen(U.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=30).read();Path(n).write_bytes(b);r=list(csv.DictReader(b.decode('utf-8-sig').splitlines()));return [n,u,hashlib.sha256(b).hexdigest(),len(r),sum(bool(row.get('村里')) for row in r)]
 except Exception as e:return [n,u,str(e),0,0]
jobs=p.l if len(sys.argv)>1 else [x for x in p.l if any(z in x[0] for z in ['臺北縣','澎湖縣'])]
with C.ThreadPoolExecutor(max_workers=8) as e:r=list(e.map(get,jobs))
Path('tv-pins.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print(r)
