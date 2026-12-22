import csv,collections as C,json,re
from pathlib import Path
from opencc import OpenCC
norm=lambda x:cc.convert(x).replace('臺','台').strip()
cc=OpenCC('t2s')
def rows(t,f):
 return ([x.strip().lstrip("'") for x in r] for r in csv.reader(open(t+'-'+f+'.csv',encoding='utf-8-sig')))
root=Path('../../main/assets')
out={}
for t in ('president','regional','party','plains','mountain'):
 names={tuple(r[:5]):r[5] for r in rows(t,'elbase')}
 cand={r[5]:r[6] for r in rows(t,'elcand')} if t=='party' else {}
 def name(k):
  return names[k] if k in names else names[k[:2]+('00',)+k[3:]]
 raw=C.Counter();formal=C.Counter()
 for r in rows(t,'elctks'):
  if r[5]!='0' or r[3]=='000' or r[4]!='0000':continue
  k=tuple(r[:5]);c=norm(name(k[:2]+('00','000','0000')));town=norm(name(k[:4]+('0000',)))
  identity=norm(cand[r[6]]) if t=='party' else r[6]
  raw[(c,town,k[2] if t=='regional' else '',identity,int(r[7]))]+=1
 data=json.load(open(root/('history-president-2012.json' if t=='president' else 'history-legislative-2012.json')))
 for r in data['rows']:
  if r['level']!='town' or r['electorate']!=('regional' if t=='president' else t):continue
  d=re.search(r'第(\d+)选区',r['district'])
  formal[(norm(r['county']),norm(r['town']),d.group(1).zfill(2) if t=='regional' and d else '',norm(r['party']) if t=='party' else str(r['number']),int(r['votes']))]+=1
 a=raw-formal;b=formal-raw
 out[t]={'original':raw.total(),'formal':formal.total(),'exact':(raw&formal).total(),'originalOnly':list(a.items()),'formalOnly':list(b.items())}
 print(t,raw.total(),formal.total(),(raw&formal).total(),a.total(),b.total(),list(a.items())[:3],list(b.items())[:3])
Path('formal-preflight.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
