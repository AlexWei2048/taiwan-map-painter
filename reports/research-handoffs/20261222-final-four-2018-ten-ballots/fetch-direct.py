from pathlib import Path
import concurrent.futures as C,urllib.request,json,hashlib
D={'council-regional':('T2','T1','0863f605f58b84d598be62fabc0b3a7f'),'council-plains':('T2','T2','cc1e43f0b40e734ff16bed7faf4b5d91'),'council-mountain':('T2','T3','aae1cbd3ea7b8fa21db2497250115e75'),'township-regional':('D2','00','e34d0b6d7e29a5d82fec3aeb226f4a2f')}
def go(c,k,t):
 s,l,h=D[k];u=f'https://db.cec.gov.tw/static/elections/data/{t}/ELC/{s}/{l}/{h}/L/{c[:2]}_{c[2:]}_00_000_0000.json';p=Path(f'{c}-{k}-{t}.json');
 try:
  if not p.exists():
   with urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=20) as r:p.write_bytes(r.read())
  x=json.loads(p.read_bytes());return (c,k,t,u,hashlib.sha256(p.read_bytes()).hexdigest(),len(x))
 except Exception as e:return (c,k,t,u,str(e),0)
a=[(c,k,t) for c in ['10014','10017','10018','09007'] for k in D if __import__('json').load(open('../out-'+c+'/'+k+'.json'))['rows'] for t in ['tickets','profiles']]
with C.ThreadPoolExecutor(max_workers=6) as e:r=list(e.map(lambda x:go(*x),a))
Path('direct-fetch-sources.json').write_text(json.dumps(r,ensure_ascii=False,indent=2)+'\n');print([(c,k,t,v) for c,k,t,u,h,v in r]);print([x for x in r if x[-1]==0])
