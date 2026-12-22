import urllib.request as U,concurrent.futures as C,hashlib,json,pathlib
def get(x):
 c,y=x;u=f'https://raw.githubusercontent.com/Kaz9487/tw-election-atlas/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/{y}/villages/{c}.json';p=pathlib.Path(f'{c}-{y}-atlas.json')
 try:b=U.urlopen(u,timeout=25).read();a=json.loads(b);assert a.get('type')=='Topology';p.write_bytes(b);return c,y,u,hashlib.sha256(b).hexdigest(),len(b)
 except Exception as e:return c,y,u,str(e),0
with C.ThreadPoolExecutor(max_workers=6) as e:r=list(e.map(get,[(c,y) for c in ['63000','65000','68000','66000','67000'] for y in ['10412','107']]))
pathlib.Path('vintage-source-index.json').write_text(json.dumps(r));print([(c,y,n) for c,y,u,h,n in r]);print([x for x in r if not x[-1]])
