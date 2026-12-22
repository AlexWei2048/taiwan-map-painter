import urllib.request as U,urllib.parse as P,concurrent.futures as C,hashlib,json,pathlib
codes={'65000':'新北市','66000':'臺中市','68000':'桃園市','64000':'高雄市'};todos=[]
for c,n in codes.items():
 for t in ['tickets','profiles']:
  todos.append((c,t,f'https://db.cec.gov.tw/static/elections/data/{t}/ELC/D1/00/8bb3e865d882c719da6b2bad8d8dc1bc/L/{c[:2]}_{c[2:]}_00_000_0000.json'))
 todos.append((c,'tv','https://www.taiwanvotes.tw/data/csv/'+P.quote('原住民區長_2018_'+n)+'.csv?v=20261215012911'))
def get(x):
 c,t,u=x;p=pathlib.Path(f'{c}-{t}.'+('csv' if t=='tv' else 'json'))
 try:
  if not p.exists():p.write_bytes(U.urlopen(U.Request(u,headers={'User-Agent':'Mozilla/5.0','Referer':'https://www.taiwanvotes.tw/'}),timeout=25).read())
  b=p.read_bytes();return c,t,u,hashlib.sha256(b).hexdigest(),len(b)
 except Exception as e:return c,t,u,str(e),0
with C.ThreadPoolExecutor(max_workers=5) as e:r=list(e.map(get,todos))
pathlib.Path('sources.json').write_text(json.dumps(r,ensure_ascii=False,indent=2)+'\n');print([(c,t,n) for c,t,u,h,n in r]);print([x for x in r if not x[-1]])
