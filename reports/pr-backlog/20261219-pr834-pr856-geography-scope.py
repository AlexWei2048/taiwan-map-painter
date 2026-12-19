"""Read-only, fixed-head scope / live replay for #834 and #856 (Python standard library)."""
import urllib.request,concurrent.futures,json
from pathlib import Path
report=json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf-8"))
base=report["baseMain"]
sources=report["sources"]
nw,nk=sources["834"],sources["856"]
raw='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/'
live='https://alexwei2048.github.io/taiwan-map-painter/'
def get(url):
    with urllib.request.urlopen(url,timeout=25) as r:
        return r.read()
def online(path):
    a,b=get(raw+base+'/'+path),get(live+path+'?acceptance='+base)
    assert a==b,path
    return a
paths=[report["formal"],nw['path'],nk['canonical'],nw['readiness'],nk['readiness'],report["runtime"]]
with concurrent.futures.ThreadPoolExecutor() as ex:
    geo, wugu, qing, wa, qa, runtime=list(ex.map(online,paths))
g,w,q,wa,qa=map(json.loads,(geo,wugu,qing,wa,qa))
assert wugu==get(raw+nw['head']+'/'+nw['path'])
assert b'assets/village-geography.json' in runtime
we=next(x for x in g['administrativeEvents'] if x['id']=='ntpc-2026-07-01-borough-reorganization')
qe=next(x for x in g['administrativeEvents'] if x['id']=='kaohsiung-2026-07-01-reorganization')
assert we['geometryStatus']=='not_certified' and we['comparability']=='not_directly_comparable_without_verified_common_geometry'
e1,e2=we[nw['formalField']],qe[nk['formalField']]
for e in [e1,e2]:
    assert not (e['exactGeometry'] or e['legalPrecinctMapping'] or e['transferVotes'])
assert e1['observedRelationCount']==len(w)==nw['count']==wa['verification']['relationsCompared']
assert e1['sourceSha256']==wa['source']['sha256']
assert sorted(i for r in w for i in r['physicalPages'])==list(range(1,347))
assert all(r['canTransferHistoricalVotes'] is False for r in w)
x=json.loads(get(raw+nk['head']+'/'+nk['path']))
wk=lambda r:(r['oldTown'],r['oldVillage'],r['oldNeighborhood'],r['newVillage'],r['newNeighborhood'])
qk=lambda r:(r['town'],r['fromVillage'],r['fromNeighbor'],r['toVillage'],r['toNeighbor'])
research={wk(r):[i for d in r['documents'] for i in d['physicalPages']] for r in x}
formal={qk(r):r['physicalPages']['nz4.pdf'] for r in q['rows']}
assert len(formal)==len(research)==len(x)==nk['count']==e2['observedRelationCount']==21
assert research==formal
assert sorted(i for v in formal.values() for i in v)==[i for i in range(1,114) if i not in nk['excludedPages']]
assert any(d['label']=='nz4.pdf' and d['sha256']=='cc12e3516c9d96eb552a8a551dce5c39d31ec55114da362b89d3d35494685b1f' for d in q['evidence']['documents'])
print('6/6 online byte checks; 110 Wugu + 21 Qingxiang fixed-head keys/page locators; 0 new election fields')
