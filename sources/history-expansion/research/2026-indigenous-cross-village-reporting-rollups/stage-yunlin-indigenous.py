"""Rebuild a read-only Yunlin 2026 indigenous precinct candidate and #873 cross-check."""
import argparse,csv,gzip,hashlib,json,subprocess,sys
from pathlib import Path
p=argparse.ArgumentParser()
for k in ('pdf','county_research','prior_rollup','baseline'): p.add_argument(k,type=Path)
p.add_argument('--receipt',action='store_true')
a=p.parse_args()
read=lambda p:json.loads(p.read_text(encoding='utf-8'))
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
base='e5075ea29c4636b4f74dba2bddf9b41c517a038c'
pdf_hash='2c8424c927872bcdcd7148b99321f9e6c46781652575c2a03ae254ed74c56a2f'
proof=read(a.county_research/'ledger-entry.json')['source']
assert sha(a.pdf)==proof['sha256']==pdf_hash
p0=a.baseline/'assets/history-2026.json'
assert sha(p0)=='e674ec410d4998676ae6c9d205e22f7574f49e3a5b8f0dfca38377bff5e5be92'
subprocess.run([sys.executable,str(a.county_research/'verify.py'),str(a.pdf),str(p0)],check=True,stdout=sys.stderr)
p0=read(p0)
r=read(a.county_research/'candidate-key.json')
cols=('registered_voters','ballots_cast','valid_votes','invalid_votes')
by={};layers={};controls={};files={};sums={}
for d,ballot,n in [(7,'plains',3),(8,'mountain',4)]:
 contest=f'council:10009:{d:02}'
 src_file=a.baseline/f'assets/village-precincts/2026-council-{ballot}.json'
 doc=read(src_file); files[ballot]=sha(src_file)
 assert doc['ballot']==ballot
 assert not any(str(x.get('countyCode'))=='10009' or x.get('contestId')==contest for x in doc['stations']),('already staged',ballot)
 c={int(v['ballot_number']):v['candidacy_id'] for v in p0['candidacies'] if v['contest_id']==contest}
 assert set(c)==set(range(1,n+1)) and all(c[i]==r[f'{d}:{i}']['candidacy_id'] for i in c)
 rows=[]
 with (a.county_research/f'd{d}-precincts.csv').open(newline='',encoding='utf-8') as stream:
  for z in csv.DictReader(stream):
   station=z['precinct'];label=z['source_village_scope']
   st={k:int(z[k]) for k in cols}
   tickets=[[c[i],i,int(z[f'vote_{i}'])] for i in sorted(c)]
   assert sum(x[2] for x in tickets)==st['valid_votes'] and st['valid_votes']+st['invalid_votes']==st['ballots_cast']<=st['registered_voters']
   f,l=int(z['pdf_first_page']),int(z['pdf_page_with_statistics'])
   assert 77<=f<=l<=128 and (ballot,station) not in by
   row=dict(countyCode='10009',contestId=contest,station=station,townOfficial=z['town_original'],unitId=None,
    scopeStatus='source_multi_village_unsplit' if '、' in label else 'source_scope_only_no_village_assignment',
    originalVillageLabel=label,statistics=st,votes=tickets,
    locator=dict(table='縣表3-2',firstPdfPage=f,lastPdfPage=l,station=station),
    ballotAccountingResearchOnly={k:int(z[k]) for k in ('issued_not_cast','issued','unused')})
   rows.append(row);by[ballot,station]=row
 assert len(rows)==638 and {i['station'] for i in rows}=={f'{i:04}' for i in range(1,639)}
 total={k:sum(x['statistics'][k] for x in rows) for k in cols}
 target=next(x for x in p0['contests'] if x['contest_id']==contest)
 assert all(total[k]==target[k] for k in cols)
 controls[ballot]=total; layers[ballot]=rows
 sums[ballot]=dict(stations=len(rows),candidateCells=len(rows)*n,statisticsFields=len(rows)*4,
  zeroElectorate=sum(x['statistics']['registered_voters']==0 for x in rows),
  multiVillageStationRows=sum(x['scopeStatus']=='source_multi_village_unsplit' for x in rows))
assert sum(x['multiVillageStationRows'] for x in sums.values())==97
with gzip.open(a.prior_rollup,'rt',encoding='utf-8') as fh:
 checks=[g for g in json.load(fh)['groups'] if g['county']=='10009']
assert len(checks)==12
audited=[]; unique=set()
for g in checks:
 b=g['ballot']
 rows=[by[b,s] for s in g['originalStations']]
 assert len({x['station'] for x in rows})==len(rows)
 assert all(x['contestId']==g['contest'] and x['townOfficial']==g['town'] for x in rows)
 st={k:sum(x['statistics'][k] for x in rows) for k in cols}
 cv={k:sum(next(z[2] for z in x['votes'] if z[0]==k) for x in rows) for k in g['originalCandidateControl']}
 assert st==g['originalStatistics'] and cv==g['originalCandidateControl'],(g['group'],st,cv)
 unique.update((b,x['station']) for x in rows)
 audited.append(dict(group=g['group'],ballot=b,contestId=g['contest'],originalMembers=g['originalMembers'],originalStations=g['originalStations'],stats=st,votes=cv,mayAllocate=False))
receipt=dict(baselineMain=base,sourceResearchPR=700,scopeResearchPR=873,countyCode='10009',date='2026-11-28',status='candidate_not_production',publishedBaselineSha256=files,
 source=dict(pdf=proof['pdf'].split('#')[0],sha256=pdf_hash,table='縣表3-2'),counts=sums,topLevelControls=controls,
 pendingRollupsCompared=len(audited),distinctControlStationBallots=len(unique),crosscheck=audited,
 newVillageVoteCells=0,newVillageMappings=0,newExactBoundaries=0,
 pending=['Other counties, vote types and task scopes are not included','No legal village assignment inferred; 97 multi-village station rows kept as printed.','Same authority PDF vs XLS; not independent three-source election data.'])
if not a.receipt:receipt['stationsByBallot']=layers
print(json.dumps(receipt,ensure_ascii=False,indent=2 if a.receipt else None,separators=None if a.receipt else (',',':')))
