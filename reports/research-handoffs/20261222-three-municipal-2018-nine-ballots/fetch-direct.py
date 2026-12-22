from pathlib import Path
import concurrent.futures as C,urllib.request,json,hashlib
D={'council-regional':('T1','T1','1250b1f46d13d83f30143138454d28cd'),'council-plains':('T1','T2','53c908d0b8c39a46823606c95bdd1d1f'),'council-mountain':('T1','T3','0d1b4e88e63a9ea60fbf1b0611476a97'),'township-regional':('D2','00','e34d0b6d7e29a5d82fec3aeb226f4a2f')}
def go(c,k,t):
 s,l,h=D[k];u=f'https://db.cec.gov.tw/static/elections/data/{t}/ELC/{s}/{l}/{h}/L/{c[:2]}_{c[2:]}_00_000_0000.json';p=Path(f'{c}-{k}-{t}.json');
 try:
  if not p.exists():
   with urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=20) as r:p.write_bytes(r.read())
  x=json.loads(p.read_bytes());return (c,k,t,u,hashlib.sha256(p.read_bytes()).hexdigest(),len(x))
 except Exception as e:return (c,k,t,u,str(e),0)
a=[(c,k,t) for c in ['68000','66000','64000'] for k in D if k!='township-regional' for t in ['tickets','profiles']]
with C.ThreadPoolExecutor(max_workers=6) as e:r=list(e.map(lambda x:go(*x),a))
Path('direct-fetch-sources.json').write_text(json.dumps(r,ensure_ascii=False,indent=2)+'\n');print([(c,k,t,v) for c,k,t,u,h,v in r]);print([x for x in r if x[-1]==0])
