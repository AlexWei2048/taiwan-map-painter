#!/usr/bin/env python3
"""Read-only #698 handoff. Inputs: official PDF, pinned repository root; JSON to stdout."""
import csv, hashlib, json, subprocess, sys
from collections import defaultdict, Counter
from pathlib import Path
pdf, root = map(Path, sys.argv[1:])
base = '611307d54ecf108dd913fb5f5fe8e535f657eb06'
head = '125c267c15e4b27c3d2636f906eeb1d94f9dfffd'
code, date, contest = '10009', '2026-11-28', 'mayor:10009'
history = root/'assets/history-2026.json'
villages = root/'assets/village-elections/2026-mayor-regional/10009.json'
research = root/'sources/history-expansion/research/2026-yunlin-mayor-precincts'
sha = lambda f: hashlib.sha256(f.read_bytes()).hexdigest()
read = lambda f: json.loads(f.read_text())
assert sha(history)=='e674ec410d4998676ae6c9d205e22f7574f49e3a5b8f0dfca38377bff5e5be92'
assert sha(villages)=='37568f9f8ae55cac96b42fbe121c064736abc25a54c30ff0ca4eb44a764373b1'
assert sha(research/'precincts.csv')=='f1d74cf00d2378c4cd53c5df81ef4c165bbc1fd76e8e13277787358b03c77307'
subprocess.run([sys.executable,str(research/'verify.py'),str(pdf),str(history)],stdout=sys.stderr,check=True)
src=read(research/'ledger-entry.json')['source']; assert sha(pdf)==src['sha256']
for f in (root/'assets/village-precincts').glob('2026-mayor*.json'):
 for r in read(f).get('stations',[]):
  assert r.get('countyCode')!=code and r.get('contestId')!=contest, ('already published',f)
v = read(villages)
assert (v['countyCode'],v['office'],v['ballot'],v['electionDate'])==(code,'mayor','regional',date)
ids={int(c['number']):c['id'] for c in v['candidates']}
assert ids=={int(r['ballot_number']):r['candidacy_id'] for r in read(history)['candidacies'] if r['contest_id']==contest}
ix={}; totals=defaultdict(Counter)
for u in v['units']:
 assert u['contestId']==contest and u['sourceId']=='698' and u['sourceGrain']=='explicit_station_village_mapping'
 for sid in u['stationIds']:
  assert sid not in ix
  ix[sid]=u
stats=('registered_voters','ballots_cast','valid_votes','invalid_votes')
out=[];seen=set()
with (research/'precincts.csv').open(newline='') as f:
 for n,row in enumerate(csv.DictReader(f),1):
  s=row['precinct']; assert s not in seen;seen.add(s)
  u=ix[s]
  assert row['town_original']==u['townOfficial'] and row['village_original']==u['nameOfficial'],s
  assert n in u['sourceRows'], s
  a={k:int(row[k]) for k in stats}
  b={i:int(row[f'vote_{i}']) for i in ids}
  assert sum(b.values())==a['valid_votes'] and a['valid_votes']+a['invalid_votes']==a['ballots_cast']<=a['registered_voters']
  totals[u['id']].update(a);totals[u['id']].update({ids[i]:x for i,x in b.items()})
  page=int(row['page'])
  loc=dict(url=src['pdf']+'#page='+str(page),table=src['table'],pdfPage=page,station=s,sha256=src['sha256'])
  out.append(dict(countyCode=code,contestId=contest,station=s,townOfficial=u['townOfficial'],townCode=u['townCode'],
   existingVillageId=u['id'],scopeStatus='already_published_same_ballot_station_reference',villageOriginal=row['village_original'],
   statistics=a,statisticsSource=loc,votes=[dict(candidateId=ids[i],number=i,votes=b[i],source={**loc,'columnBallotNumber':i}) for i in sorted(ids)],
   ballotAccountingResearchOnly={k:int(row[k]) for k in ('issued_not_cast','issued','unused')}))
assert seen==set(ix) and len(out)==638 and len(totals)==392
for u in v['units']:
 assert totals[u['id']]==Counter({**u['statistics'],**dict(u['votes'])}),u['id']
result=dict(schemaVersion=1,status='candidate_not_production',baselineMain=base,date=date,office='mayor',ballot='regional',county='云林县',countyCode=code,
 noNewVillageMapping=True,source={'pr':698,'head':head,'pdf':src['pdf'],'sha256':src['sha256'],'table':src['table'],'pages':[1,24]},
 primary={'cec':'record','nccu':'unchecked','taiwanvotes':'unchecked'},stationRows=len(out),voteCells=sum(len(x['votes']) for x in out),
 statisticsFields=len(out)*len(stats),existingVillageUnitsVerified=len(totals),newVillageVoteCells=0,newVillageMappings=0,newExactBoundaries=0,stations=out)
print(json.dumps(result,ensure_ascii=False,separators=(',',':')))
