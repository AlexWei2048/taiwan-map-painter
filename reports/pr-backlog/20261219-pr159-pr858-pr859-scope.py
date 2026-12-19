"""Read-only release-scope replay against a local candidate tree (no remote writes)."""
import json
from pathlib import Path
p=Path
read=lambda name:json.loads(p(name).read_bytes())
r=read('reports/pr-backlog/20261219-pr159-pr858-pr859-scope.json')
a=read('assets/history-local-1994-council.json')
w=read('reports/research-handoffs/20261218-159-taipei-county-ballot-controls.json')
d={(x['number'],x['electorate']):x for x in a['districts'] if x['county']=='臺北縣'}
assert len(d)==len(w['rows'])==12
for x in w['rows']:
    y=d[x['district'],x['electorate']]
    assert y['issued_not_cast']==x['proposed']
    assert all(y[k]==v for k,v in x['controls'].items())
    assert y['ballot_accounting_source_url']==w['source']['url']
assert sum(y['issued_not_cast']==0 for y in d.values())==4
g=read('assets/village-geography.json')
e=next(x for x in g['administrativeEvents'] if x['id']=='kaohsiung-2026-07-01-reorganization')
old=read(e['zuoyingFuaiFushanNeighborhoodTransferEvidence']['originalLocator'])
new=read(e['zuoyingFurongNeighborhoodTransferEvidence']['originalLocator'])
assert e['zuoyingFuaiFushanNeighborhoodTransferEvidence']['observedRelationCount']==47
assert e['zuoyingFurongNeighborhoodTransferEvidence']['observedRelationCount']==25
scopekey=lambda x:(x['oldVillage'],x['oldNeighborhood'],x['newVillage'],x['newNeighborhood'])
prior=set()
for n,k in [(858,19),(859,28)]:
    v=old['inputs'][str(n)]
    assert len(v['crosswalk'])==k and len({scopekey(x) for x in v['crosswalk']})==k
    assert v['head']==next(x for x in r['scopes'] if x['pr']==n)['head']
    prior.update(map(scopekey,v['crosswalk']))
assert len(prior)==47 and len(set(map(scopekey,new['relations'])))==25
assert not prior.intersection(map(scopekey,new['relations']))
assert sorted(i for x in new['relations'] for d in x['documents'] for i in d['physicalPages'])==[i for i in range(1,137) if i not in (33,85,128,136)]
assert all(x['canTransferHistoricalVotes'] is False for x in new['relations'])
assert not any(e[k][flag] for k in ['zuoyingFuaiFushanNeighborhoodTransferEvidence','zuoyingFurongNeighborhoodTransferEvidence'] for flag in ['exactGeometry','legalPrecinctMapping','transferVotes'])
print('3 closure scopes independently matched; 25 new partial relation records only')
