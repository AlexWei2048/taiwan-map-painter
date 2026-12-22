import json,re
from pathlib import Path
out={}
for y in (1996,2000):
 x=json.load(open(f'/tmp/islnext/main/assets/history-president-{y}.json'))
 actual={r['county_name_official'].replace('臺','台'):(r['valid_votes'],r['county_name']) for r in x['contests']}
 votes={(r['county'],int(r['number'])):r['votes'] for r in x['rows'] if r['level']=='county'}
 lines=Path(f'A{y}005.txt').read_text().splitlines();ok={};bad=[]
 for l in lines:
  a=l.split()
  if len(a)<3 or a[0] not in actual:continue
  valid,c=actual[a[0]];nums=[int(a[i]) for i in range(2,len(a),2)]
  expect=[votes[c,n] for n in range(1,5 if y==1996 else 6)]
  if int(a[1])!=valid or nums!=expect:bad.append([a,valid,expect])
  else:ok[c]=[valid,nums]
 print(y,len(ok),bad);assert len(ok)==25 and not bad
 out[y]=ok
Path('nccu-check.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
