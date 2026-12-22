from pathlib import Path
import json,urllib.request as U,urllib.parse as P,concurrent.futures as C,hashlib
codes={'01000':'臺北市','02000':'新北市','03000':'臺中市','04000':'臺南市','05000':'高雄市'};h='e613c42ee1eddb1fc8c7a75a420ef033';tasks=[]
for c,n in codes.items():
 for t in ['tickets','profiles']:tasks.append((c,t,f'https://db.cec.gov.tw/static/elections/data/{t}/ELC/C1/00/{h}/L/{c[:2]}_{c[2:]}_00_000_0000.json'))
 tasks.append((c,'tv','https://www.taiwanvotes.tw/data/csv/'+P.quote('直轄市長_2010_'+n)+'.csv?v=20261215012911'))
def get(x):
 c,t,u=x;p=Path(f'{c}-{t}.'+('csv' if t=='tv' else 'json'))
 try:
  b=U.urlopen(U.Request(u,headers={'User-Agent':'Mozilla/5.0','Referer':'https://www.taiwanvotes.tw/' if t=='tv' else 'https://db.cec.gov.tw/'}),timeout=30).read()
  if t!='tv':json.loads(b)
  else:assert '得票數' in b.decode('utf-8-sig')
  p.write_bytes(b);return c,t,u,hashlib.sha256(b).hexdigest(),len(b)
 except Exception as e:return c,t,u,str(e),0
with C.ThreadPoolExecutor(max_workers=8) as e:r=list(e.map(get,tasks))
Path('sources.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print('success',sum(bool(x[-1]) for x in r),'/',len(r));print([x[:2]+x[-2:] for x in r if not x[-1]])
