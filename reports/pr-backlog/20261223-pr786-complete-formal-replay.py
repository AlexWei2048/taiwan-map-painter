#!/usr/bin/env python3
"""Verify all fixed PR #786 data in the formal current repository. No boundary inference."""
import argparse, collections, gzip, hashlib, json
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--repo',type=Path,default=Path('.'));p.add_argument('--fixture',type=Path);a=p.parse_args()
prefix='sources/history-expansion/research/2026-taipei-special-council-village-returns/'
paths={'original':prefix+'original-village-units.json.gz','station':prefix+'station-ballot-statistics.json.gz','zero-proof':'reports/research-handoffs/20261223-taipei-786-zero-groups/proof.json','history-2026':'assets/history-2026.json'}
for b in ['plains','mountain']:paths[b]='assets/village-elections/2026-council-'+b+'/63000.json';paths['precinct-'+b]='assets/village-precincts/2026-council-'+b+'.json'
def path(k):return a.fixture/(k+('.json.gz' if k in ['original','station'] else '.json')) if a.fixture else a.repo/paths[k]
def read(k):return json.load(gzip.open(path(k),'rt')) if k in ['original','station'] else json.loads(path(k).read_text())
def gitblob(k):
 b=path(k).read_bytes();return hashlib.sha1(('blob %d\0'%len(b)).encode()+b).hexdigest()
assert gitblob('original')=='bae622a05f74b052d9435e28eb24a8c9ebb4f658'
assert gitblob('station')=='104eb0bc058d46d9b76164f9c5f086d238efd211'
assert gitblob('zero-proof')=='6b1be2985b50a05404903ee877101e0257837b30'
raw,station,proof,h=map(read,['original','station','zero-proof','history-2026'])
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];results=[]
for ballot,n,groups,votes,winner,winner_votes in [('plains',448,8,896,'李芳儒',3382),('mountain',445,11,1335,'李傅鈺婷',2083)]:
 r=[x for x in raw if x['electorate']==ballot];u=read(ballot)['units']
 kr=lambda x:(x['contestId'],x['town'],x['rawVillageLabel'])
 ku=lambda x:(x['contestId'],x['townOfficial'],x['nameOfficial'])
 rm={kr(x):x for x in r};um={ku(x):x for x in u}
 assert len(r)==len(u)==len(rm)==len(um)==n and rm.keys()==um.keys()
 zeros={x['id']:x for x in proof['zeros'] if x['ballot']==ballot}
 gp={x['id']:x for x in proof['groups'] if x['ballot']==ballot}
 assert len(zeros)==4 and len(gp)==groups
 zc=gc=0;sums=collections.Counter();cv=collections.Counter()
 for k,x in rm.items():
  y=um[k];assert x['candidateVotes']==dict(y['votes'])
  assert ('combined' if x['unit']=='combined_villages' else 'village')==y['unitType']
  assert set(x['referenceMapIds'])==set(y['referenceMapIds']) and set(x['mappedStationNumbers'])==set(y['stationIds'])
  if x['fullyMappedStatistics'] is None:
   z=zeros[y['id']];assert z['candidateVotes']==dict(y['votes']) and z['statistics']==y['statistics'] and all(v==0 for v in y['statistics'].values())
   assert z['sameVersionGeometrySafe'] and z['rows'] and all(all(v==0 for v in row['values']) for row in z['rows']);zc+=1
  else:assert x['fullyMappedStatistics']==y['statistics']
  if y['unitType']=='combined':
   g=gp[y['id']];assert g['eligible'] and g['sameVersionGeometrySafe'] and not g['scopeConflicts']
   assert g['members']==x['memberVillages'] and set(sum(g['codes'],[]))==set(y['referenceMapIds'])
   assert dict(g['votes'])==dict(y['votes']) and g['stats']==y['statistics'];gc+=1
  sums.update(y['statistics']);cv.update(dict(y['votes']))
 assert zc==4 and gc==groups and sum(len(y['votes']) for y in u)==votes
 sk=lambda s:(s['contestId'],s['station']);ss={sk(s):s for s in station if s['electorate']==ballot};fs={sk(s):s for s in read('precinct-'+ballot)['stations'] if s['countyCode']=='63000'}
 assert len(ss)==len(fs)==1790 and ss.keys()==fs.keys()
 for k,s in ss.items():assert s['statistics']==fs[k]['statistics'] and s['town']==fs[k]['townOfficial']
 cid=r[0]['contestId'];parent=next(x for x in h['contests'] if x['contest_id']==cid)
 roster=[x for x in h['candidacies'] if x['contest_id']==cid]
 assert dict(cv)=={x['candidacy_id']:x['votes'] for x in roster}
 assert dict(sums)=={k:parent[k] for k in fields}
 assert [(x['candidate_name_official'],x['votes']) for x in roster if x['elected_official']]==[(winner,winner_votes)]
 results.append(dict(ballot=ballot,units=n,singleVillages=n-groups,combined=groups,candidateCells=votes,statisticsFields=n*4,priorMatchedStatisticsUnits=n-4,independentlyPrintedZeroUnits=zc,precinctRows=len(ss),precinctFields=len(ss)*4,parents=dict(sums),winner=winner,winnerVotes=winner_votes))
print(json.dumps(dict(schemaVersion=1,pr=786,fixedHead='5abf8d40f1c930caaddbe0190bfefe4bb7407aed',main='f6a39a116757fe16711694a08507f51dc38f83df',results=results,blobs={paths[k]:gitblob(k) for k in paths},netNew=0,exactElectionDayBoundaryClaim=False),ensure_ascii=False,indent=2))
