import csv,collections as C,json,glob,re
from pathlib import Path
def rows(t,f):
 return ([x.strip().lstrip("'") for x in r] for r in csv.reader(open(t+'-'+f+'.csv',encoding='utf-8-sig')))
out={}
for t in ('president','regional','party','plains','mountain'):
 names={tuple(r[:5]):r[5] for r in rows(t,'elbase')}
 cand={r[5]:r[6] for r in rows(t,'elcand')} if t=='party' else {}
 def name(k):
  return names[k] if k in names else names[k[:2]+('00',)+k[3:]]
 raw=C.Counter();tv=C.Counter()
 for r in rows(t,'elctks'):
  if r[5]!='0' or r[3]=='000' or r[4]=='0000':continue
  k=tuple(r[:5]);c=name(k[:2]+('00','000','0000'));town=name(k[:4]+('0000',));v=name(k)
  identity=cand[r[6]] if t=='party' else r[6]
  raw[(c,town,v,k[2] if t=='regional' else '',identity,int(r[7]))]+=1
 for f in glob.glob(t+'-tv-*.csv'):
  for r in csv.DictReader(open(f,encoding='utf-8-sig')):
   d=re.search(r'第(\d+)選區',r.get('選區',''))
   tv[(r['縣市'],r['鄉鎮市區'],r['村里'],d.group(1).zfill(2) if t=='regional' and d else '',r['政黨'] if t=='party' else r['號次'],int(r['得票數']))]+=1
 a=raw-tv;b=tv-raw
 out[t]={'files':len(glob.glob(t+'-tv-*.csv')),'original':raw.total(),'tv':tv.total(),'exact':(raw&tv).total(),'originalOnly':list(a.items()),'tvOnly':list(b.items())}
 print(t,out[t]['files'],raw.total(),tv.total(),(raw&tv).total(),a.total(),b.total(),list(a.items())[:3],list(b.items())[:3])
Path('tv-preflight.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
