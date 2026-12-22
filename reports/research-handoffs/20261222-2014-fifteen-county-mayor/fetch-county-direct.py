from pathlib import Path
import urllib.request as U,urllib.parse as P,concurrent.futures as C,hashlib,json
x=json.load(open('ELC_C2.json'));themes=[t for t in x[0]['theme_items'] if t['vote_date']=='2014-11-29' and t['subject_id']=='C2'];assert len(themes)==1;h=themes[0]['theme_id'];print('actual theme',h,flush=True)
cc={'10004':'新竹縣','10005':'苗栗縣','10007':'彰化縣','10008':'南投縣','10009':'雲林縣','10010':'嘉義縣','10013':'屏東縣','10002':'宜蘭縣','10015':'花蓮縣','10014':'臺東縣','10016':'澎湖縣','10017':'基隆市','10018':'新竹市','10020':'嘉義市','09020':'金門縣','09007':'連江縣'}
todo=[]
for c,n in cc.items():
 for t in ['tickets','profiles']:todo.append((c,t,f'https://db.cec.gov.tw/static/elections/data/{t}/ELC/C2/00/{h}/L/{c[:2]}_{c[2:]}_00_000_0000.json'))
 todo.append((c,'tv','https://www.taiwanvotes.tw/data/csv/'+P.quote('縣市長_2014_'+n)+'.csv?v=20261215012911'))
 todo.append((c,'atlas',f'https://raw.githubusercontent.com/Kaz9487/tw-election-atlas/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10309/villages/{c}.json'))
def get(x):
 c,t,u=x;p=Path(c+'-'+t+('.csv' if t=='tv' else '.json'))
 try:
  if not p.exists():p.write_bytes(U.urlopen(U.Request(u,headers={'User-Agent':'Mozilla/5.0','Referer':'https://www.taiwanvotes.tw/' if t=='tv' else 'https://db.cec.gov.tw/'}),timeout=20).read())
  b=p.read_bytes()
  if t!='tv':json.loads(b)
  else:assert b'2014' in b
  return c,t,u,hashlib.sha256(b).hexdigest(),len(b)
 except Exception as e:return c,t,u,str(e),0
with C.ThreadPoolExecutor(max_workers=8) as e:r=list(e.map(get,todo))
Path('county-direct-source-index.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print([(c,t,n) for c,t,u,h,n in r if not n]);print('success',sum(bool(x[-1]) for x in r),'of',len(r))
