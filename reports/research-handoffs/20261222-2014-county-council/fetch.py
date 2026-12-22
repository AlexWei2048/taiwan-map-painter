from pathlib import Path
import json,urllib.request as U,urllib.parse as P,concurrent.futures as C,hashlib,os
root=Path(os.environ.get('ISLAND_ROOT','/tmp/isl1271/main'));formal=json.load(open(root/'assets/history-local-2014.json'))
codes={'10002':'宜蘭縣','10004':'新竹縣','10005':'苗栗縣','10007':'彰化縣','10008':'南投縣','10009':'雲林縣','10010':'嘉義縣','10013':'屏東縣','10014':'臺東縣','10015':'花蓮縣','10016':'澎湖縣','10017':'基隆市','10018':'新竹市','10020':'嘉義市','09020':'金門縣','09007':'連江縣'}
simplified={'10002':'宜兰县','10004':'新竹县','10005':'苗栗县','10007':'彰化县','10008':'南投县','10009':'云林县','10010':'嘉义县','10013':'屏东县','10014':'台东县','10015':'花莲县','10016':'澎湖县','10017':'基隆市','10018':'新竹市','10020':'嘉义市','09020':'金门县','09007':'连江县'}
ballots={'regional':('T1','11316a6845489f12a74b9a505e5212ab','縣市議員'),'plains':('T2','81672ee8570ed38d1e47c58ada741aed','平地原住民議員'),'mountain':('T3','d0155fc4457d2a064541e6c9f22e6ecc','山地原住民議員')}
actual={(x['county_name'],x['electorate']) for x in formal['contests'] if x['election_id']=='2014-council'};tasks=[]
for c,n in codes.items():
 for k,(l,h,tv) in ballots.items():
  if (simplified[c],k) not in actual:continue
  for t in ['tickets','profiles']:tasks.append((c,k,t,f'https://db.cec.gov.tw/static/elections/data/{t}/ELC/T2/{l}/{h}/L/{c[:2]}_{c[2:]}_00_000_0000.json'))
  tasks.append((c,k,'tv','https://www.taiwanvotes.tw/data/csv/'+P.quote(tv+'_2014_'+n)+'.csv?v=20261215012911'))
def get(x):
 c,k,t,u=x;p=Path(f'{c}-{k}-{t}.'+('csv' if t=='tv' else 'json'))
 try:
  b=U.urlopen(U.Request(u,headers={'User-Agent':'Mozilla/5.0','Referer':'https://www.taiwanvotes.tw/' if t=='tv' else 'https://db.cec.gov.tw/'}),timeout=40).read()
  if t!='tv':json.loads(b)
  else:assert '得票數' in b.decode('utf-8-sig')
  p.write_bytes(b);return c,k,t,u,hashlib.sha256(b).hexdigest(),len(b)
 except Exception as e:return c,k,t,u,str(e),0
with C.ThreadPoolExecutor(max_workers=8) as e:r=list(e.map(get,tasks))
Path('sources.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print('success',sum(bool(x[-1]) for x in r),'/',len(r));print([x[:3]+x[-2:] for x in r if not x[-1]])
