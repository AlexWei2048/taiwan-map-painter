import urllib.request as U,concurrent.futures as C,hashlib,json,pathlib
def get(x):
 c,t=x;u=f'https://db.cec.gov.tw/static/elections/data/{t}/ELC/C1/00/45ca615ee3ff7b12238c79783524bd8f/L/{c[:2]}_{c[2:]}_00_000_0000.json';p=pathlib.Path(f'{c}-{t}.json')
 try:
  b=U.urlopen(U.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=20).read();p.write_bytes(b);a=json.loads(b);return c,t,u,hashlib.sha256(b).hexdigest(),len(a)
 except Exception as e:return c,t,u,str(e),0
with C.ThreadPoolExecutor(max_workers=6) as e:r=list(e.map(get,[(c,t) for c in ['63000','65000','68000','66000','67000','64000'] for t in ['tickets','profiles']]))
pathlib.Path('metro-source-index.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print([(c,t,n) for c,t,u,h,n in r]);print([x for x in r if not x[-1]])
