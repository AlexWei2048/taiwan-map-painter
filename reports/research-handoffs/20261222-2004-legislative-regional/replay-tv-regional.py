import csv,collections as C,json,re,glob
from pathlib import Path
def rows(t,f):return ([x.strip().lstrip("'") for x in r] for r in csv.reader(open(t+'-'+f+'.csv',encoding='utf-8-sig')))
t='regional'
names={tuple(r[:5]):r[5] for r in rows(t,'elbase')}
def name(k):return names[k] if k in names else names[k[:2]+('00',)+k[3:]]
raw=C.Counter();tv=C.Counter()
for r in rows(t,'elctks'):
 if r[5]!='0' or r[3]=='000' or r[4]=='0000':continue
 k=tuple(r[:5]);c=name(k[:2]+('00','000','0000'));town=name(k[:4]+('0000',));v=name(k);raw[(c,town,v,k[2],r[6],int(r[7]))]+=1
for f in glob.glob(t+'-tv-*.csv'):
 for r in csv.DictReader(open(f,encoding='utf-8-sig')):
  if not r['村里'] or not r['鄉鎮市區']:continue
  d=re.search(r'第(\d+)選',r['選區']);tv[(r['縣市'],r['鄉鎮市區'],r['村里'],d.group(1).zfill(2) if d else '01',r['號次'],int(r['得票數']))]+=1
a=raw-tv;b=tv-raw
print(raw.total(),tv.total(),(raw&tv).total(),a.total(),b.total(),C.Counter(k[0] for k in a),C.Counter(k[0] for k in b),list(a.items())[:10],list(b.items())[:10])
Path('tv-regional-preflight.json').write_text(json.dumps({'original':raw.total(),'tv':tv.total(),'exact':(raw&tv).total(),'originalOnly':list(a.items()),'tvOnly':list(b.items())},ensure_ascii=False,indent=2))
