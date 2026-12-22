from pathlib import Path
import urllib.request as U,urllib.parse as P,concurrent.futures as C,hashlib,json
h='86cecbfc1f34decd0f283331496c1a75';codes={'10002':'宜蘭縣','10004':'新竹縣','10005':'苗栗縣','10007':'彰化縣','10008':'南投縣','10009':'雲林縣','10010':'嘉義縣','10013':'屏東縣','10014':'臺東縣','10015':'花蓮縣','10016':'澎湖縣','09020':'金門縣','09007':'連江縣'};tasks=[]
for c,n in codes.items():
 for t in ['tickets','profiles']:
  tasks.append((c,t,f'https://db.cec.gov.tw/static/elections/data/{t}/ELC/D2/00/{h}/L/{c[:2]}_{c[2:]}_00_000_0000.json'))
 tasks.append((c,'tv','https://www.taiwanvotes.tw/data/csv/'+P.quote('鄉鎮市長_2014_'+n)+'.csv?v=20261215012911'))
def get(x):
 c,t,u=x;p=Path(f'{c}-{t}.'+('csv' if t=='tv' else 'json'))
 try:
  b=U.urlopen(U.Request(u,headers={'User-Agent':'Mozilla/5.0','Referer':'https://www.taiwanvotes.tw/' if t=='tv' else 'https://db.cec.gov.tw/'}),timeout=35).read()
  if t!='tv':json.loads(b)
  else:assert '得票數' in b.decode('utf-8-sig')
  p.write_bytes(b);return c,t,u,hashlib.sha256(b).hexdigest(),len(b)
 except Exception as e:return c,t,u,str(e),0
with C.ThreadPoolExecutor(max_workers=8) as e:r=list(e.map(get,tasks))
Path('sources.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print('success',sum(bool(x[-1]) for x in r),'/',len(r));print([x[:2]+x[-2:] for x in r if not x[-1]])
