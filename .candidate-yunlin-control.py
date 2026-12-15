import hashlib,json,sys
from pathlib import Path
from collections import Counter,defaultdict
out=Path(sys.argv[1])
h=json.load(open('assets/history-2026.json'))
fields=('registered_voters','ballots_cast','valid_votes','invalid_votes')
stats={}
rows_all=0; cells_all=0
for office,want,ncont in [('mayor',2552,1),('township',1568,20),('council',7150,6)]:
 p=out/f'{office}.json'; d=json.loads(p.read_bytes())
 assert d['countyCode']=='10009' and d['office']==office and d['ballot']=='regional' and d['date']=='2026-11-28'
 assert d['status']=='candidate_not_production' and d['noNewVillageMapping'] is True
 assert d['newVillageVoteCells']==d['newVillageMappings']==d['newExactBoundaries']==0
 v=json.load(open(f'assets/village-elections/2026-{office}-regional/10009.json'))
 units={u['id']:u for u in v['units']}
 stindex={s:u for u in units.values() for s in u['stationIds']}
 assert len(units)==392 and len(stindex)==638
 cids={u['contestId'] for u in units.values()}
 contests={c['contest_id']:c for c in h['contests'] if c['contest_id'] in cids}
 cans={c['candidacy_id']:c for c in h['candidacies'] if c['contest_id'] in cids}
 assert len(contests)==ncont
 counts=Counter(); ct=defaultdict(Counter); vt=defaultdict(Counter); seen=set()
 denoms={}
 for row in d['stations']:
  s=row['station']; assert s in stindex and s not in seen;seen.add(s)
  u=stindex[s];cid=row['contestId'];assert cid==u['contestId'] and row['existingVillageId']==u['id'] and row['townCode']==u['townCode']
  st=row['statistics'];assert set(st)==set(fields) and all(isinstance(n,int) and n>=0 for n in st.values())
  vv={x['candidateId']:x['votes'] for x in row['votes']}
  assert len(vv)==len(row['votes']) and set(vv)=={k for k,c in cans.items() if c['contest_id']==cid}
  for x in row['votes']:assert int(cans[x['candidateId']]['ballot_number'])==x['number'] and isinstance(x['votes'],int) and x['votes']>=0
  assert sum(vv.values())==st['valid_votes'] and st['valid_votes']+st['invalid_votes']==st['ballots_cast']<=st['registered_voters']
  ct[cid].update(st);ct[cid].update(vv);vt[u['id']].update(st);vt[u['id']].update(vv)
  counts['rows']+=1;counts['cells']+=len(vv);denoms[s]=st['registered_voters']
 assert counts=={'rows':638,'cells':want} and seen==set(stindex)
 for uid,u in units.items():assert vt[uid]==Counter({**u['statistics'],**dict(u['votes'])})
 for cid,c in contests.items():assert ct[cid]==Counter({**{k:c[k] for k in fields},**{k:x['votes'] for k,x in cans.items() if x['contest_id']==cid}})
 stats[office]={'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'stationRows':638,'voteCells':want,'statisticsFields':2552,'contests':ncont,'villageControls':392,'registered':denoms}
 rows_all+=638;cells_all+=want
 assert set(denoms)==set(stindex)
assert rows_all==1914 and cells_all==11270
diff=sum(stats['mayor']['registered'][s]!=stats['township']['registered'][s] for s in stats['mayor']['registered'])
assert diff==335,diff
for g in stats.values():del g['registered']
receipt={'baselineMain':'e5075ea29c4636b4f74dba2bddf9b41c517a038c','sourceHeads':{'698':'125c267c15e4b27c3d2636f906eeb1d94f9dfffd','699':'90be1f3bc581ec9d5b2aa04114b56c8ba112b8ef','700':'44ccd08e55cbdeb7d2d822fbae3058804d0fc12c','701':'3325b3673e2f717a7eb6194454f5e8cd8cf538e9'},'state':'verified_candidate_not_published','countyCode':'10009','groups':stats,'stationRows':rows_all,'voteCells':cells_all,'statisticsFields':rows_all*4,'differentMayorTownshipRegisteredStationCount':diff,'newVillageVoteCells':0,'newVillageMappings':0,'newExactBoundaries':0,'excluded':['council districts 7 and 8','97 original combined special-ballot units'],'primary':{'cec':'record','nccu':'unchecked','taiwanvotes':'unchecked'}}
(out/'receipt.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(receipt,ensure_ascii=False))
