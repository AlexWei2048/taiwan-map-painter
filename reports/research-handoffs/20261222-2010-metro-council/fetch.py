from pathlib import Path
import json,urllib.request as U,urllib.parse as P,concurrent.futures as C,hashlib
codes={'01000':'臺北市','02000':'新北市','03000':'臺中市','04000':'臺南市','05000':'高雄市'}
ballots={'regional':('T1','ff2fdc7573bd29b676f87b654d4fb474','縣市議員'),'plains':('T2','666313f37989bfaa3275a8a6f5f051dc','平地原住民議員'),'mountain':('T3','4a448c87ba7ac7757e9f266682935c99','山地原住民議員')}
tasks=[]
for c,n in codes.items():
 for k,(l,h,tv) in ballots.items():
  for t in ['tickets','profiles']:tasks.append((c,k,t,f'https://db.cec.gov.tw/static/elections/data/{t}/ELC/T1/{l}/{h}/L/{c[:2]}_{c[2:]}_00_000_0000.json'))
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