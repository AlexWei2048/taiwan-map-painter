from pathlib import Path
import urllib.request as U,urllib.parse as P,concurrent.futures as C,hashlib,json
a=json.load(open('ELC_D1.json'));years={int(t['vote_date'][:4]):t['theme_id'] for t in a[0]['theme_items'] if t['vote_date'] in ['2026-11-28','2022-11-26','2014-11-29']};codes={'65000':'新北市','68000':'桃園市','66000':'臺中市','64000':'高雄市'};todos=[]
for y,h in years.items():
 for c,n in codes.items():
  for t in ['tickets','profiles']:
   todos.append((y,c,t,f'https://db.cec.gov.tw/static/elections/data/{t}/ELC/D1/00/{h}/L/{c[:2]}_{c[2:]}_00_000_0000.json'))
  todos.append((y,c,'tv','https://www.taiwanvotes.tw/data/csv/'+P.quote('原住民區長_'+str(y)+'_'+n)+'.csv?v=20261215012911'))
def get(x):
 y,c,t,u=x;p=Path(f'{y}-{c}-{t}.'+('csv' if t=='tv' else 'json'))
 try:
  if not p.exists():p.write_bytes(U.urlopen(U.Request(u,headers={'User-Agent':'Mozilla/5.0','Referer':'https://www.taiwanvotes.tw/' if t=='tv' else 'https://db.cec.gov.tw/'}),timeout=25).read())
  b=p.read_bytes()
  if t!='tv':json.loads(b)
  return y,c,t,u,hashlib.sha256(b).hexdigest(),len(b)
 except Exception as e:return y,c,t,u,str(e),0
with C.ThreadPoolExecutor(max_workers=8) as e:r=list(e.map(get,todos))
Path('sources.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print('success',sum(bool(x[-1]) for x in r),'of',len(r));print([x for x in r if not x[-1]])
