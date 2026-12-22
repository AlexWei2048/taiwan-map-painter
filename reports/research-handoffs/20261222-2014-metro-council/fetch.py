from pathlib import Path
import json,urllib.request as U,urllib.parse as P,concurrent.futures as C,hashlib
codes={'63000':'臺北市','65000':'新北市','68000':'桃園市','66000':'臺中市','67000':'臺南市','64000':'高雄市'}
ballots={'regional':('T1','e3d1446824fd2af8ca06ea6b60fd7981','縣市議員'),'plains':('T2','0b204bae91d1fd3405f7e68702af8a4e','平地原住民議員'),'mountain':('T3','83b76fac63510ddaf4352feb649d1cb6','山地原住民議員')}
tasks=[]
for c,n in codes.items():
 for k,(l,h,tv) in ballots.items():
  for t in ['tickets','profiles']:tasks.append((c,k,t,f'https://db.cec.gov.tw/static/elections/data/{t}/ELC/T1/{l}/{h}/L/{c[:2]}_{c[2:]}_00_000_0000.json'))
  tasks.append((c,k,'tv','https://www.taiwanvotes.tw/data/csv/'+P.quote(tv+'_2014_'+n)+'.csv?v=20261215012911'))
def get(x):
 c,k,t,u=x;p=Path(f'{c}-{k}-{t}.'+('csv' if t=='tv' else 'json'))
 try:
  b=U.urlopen(U.Request(u,headers={'User-Agent':'Mozilla/5.0','Referer':'https://www.taiwanvotes.tw/' if t=='tv' else 'https://db.cec.gov.tw/'}),timeout=35).read()
  if t!='tv':json.loads(b)
  else:assert '得票數' in b.decode('utf-8-sig')
  p.write_bytes(b);return c,k,t,u,hashlib.sha256(b).hexdigest(),len(b)
 except Exception as e:return c,k,t,u,str(e),0
with C.ThreadPoolExecutor(max_workers=8) as e:r=list(e.map(get,tasks))
Path('sources.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print('success',sum(bool(x[-1]) for x in r),'/',len(r));print([x[:3]+x[-2:] for x in r if not x[-1]])
