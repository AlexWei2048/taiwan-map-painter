"""Read-only candidate scope validation; from repository root."""
import json
from pathlib import Path
def read(p):return json.loads(Path(p).read_bytes())
g=read('assets/village-geography.json');e=next(x for x in g['administrativeEvents'] if x['id']=='kaohsiung-2026-07-01-reorganization')
p=read('reports/pr-backlog/20261219-pr851-pr860-pr854-pr857-pr861-scope.json');q=read('reports/research-handoffs/20261219-855-889-nanzih-qingfeng-replay.json')
assert len(p['scopes'])==5 and sum(x['alreadyPublishedRelations'] for x in p['scopes'])==73
cases={'zuoyingZizhuPidongXinshangNeighborhoodTransferEvidence':14,'zuoyingCaigongCaifuFuhuaNeighborhoodTransferEvidence':59}
counts=dict.fromkeys(cases,0)
for item in p['scopes']:
    k=item['formalField'];old=read(item['liveEvidence']);ev=old['inputs'][str(item['number'])]
    assert ev['head']==item['head'] and ev['crosswalk']==item['researchCrosswalk']
    a=read(item['researchCrosswalk'])
    assert len(a)==item['alreadyPublishedRelations'] and all(x['canTransferHistoricalVotes'] is False for x in a)
    counts[k]+=len(a)
for k,n in counts.items(): assert n==cases[k]==e[k]['observedRelationCount']
field=e[q['formalField']]
assert field['observedRelationCount']==q['totalUniqueRelations']==12 and field['originalPageCount']==168
keys=set()
for s in q['sources']:
    pages=[j for row in s['rows'] for doc in row['documents'] for j in doc['physicalPages']]
    assert sorted(pages)==list(range(1,s['pages']+1))
    for r in s['rows']:
        key=(r['oldTown'],r['oldVillage'],r['oldNeighborhood'],r['newVillage'],r['newNeighborhood'])
        assert key not in keys and r['canTransferHistoricalVotes'] is False
        keys.add(key)
assert len(keys)==12
assert all(not e[k][f] for k in list(cases)+[q['formalField']] for f in ['exactGeometry','legalPrecinctMapping','transferVotes'])
print('5 verified scopes / 73 previous relations; 12 new original Qingfeng links only')
