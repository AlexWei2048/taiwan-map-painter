"""Run from repository root; optional argument is downloaded municipal yearbook PDF."""
import hashlib,json,sys
from pathlib import Path
e=json.loads(Path(__file__).with_name('evidence.json').read_text())
for year in (1998,2002):
 data=json.loads(Path(f'assets/history-local-{year}.json').read_text())
 ds=[x for x in data['contests'] if x['election_id']==f'{year}-council' and x['county_id']==e['county']]
 assert {x['district_number'] for x in ds}==set(range(1,7)) and len(ds)==6
 sums=[sum(x[k] for x in ds) for k in e['fields']]
 assert sums==(e['currentSixDistrictTotals'] if year==1998 else e['scopeControl2002']['stats'])
 if year!=1998: continue
 a=[x for x in data['candidacies'] if x['contest_id'] in {y['contest_id'] for y in ds}]
 def profile(rows):
  return dict(male=sum(r['gender']=='男' for r in rows),female=sum(r['gender']=='女' for r in rows),total=len(rows))
 assert profile(a)==e['candidateCounts'] and profile([r for r in a if r['elected_official']])==e['electedCounts']
 base=e['reportedCityTotals']
 assert [x-y for x,y in zip(sums,base)]==e['currentMinusYearbook']
 assert base[1]==sum(base[2:]) and base[2]==sum(r['votes'] for r in a)
 assert next([x[k] for k in e['fields']] for x in ds if x['district_number']==2)==e['nccuPartialCheck']['sourceValues']
if len(sys.argv)>1: assert hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest()==e['source']['sha256']
print('6+6 district scopes verified; 1998 ballot totals and candidate/elected counts reconcile; electorate delta +20 preserved')
