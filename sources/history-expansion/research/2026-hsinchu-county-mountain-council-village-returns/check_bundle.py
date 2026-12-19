"""Check that the two replay results jointly cover the 492 physical stations exactly once."""
from collections import Counter
from hashlib import sha256
from pathlib import Path
import gzip, json, sys
base, raw=map(Path,sys.argv[1:])
seen=set(); totals=[0]*4; summary={}
for d in ('13','14'):
    src=json.loads((base/f'd{d}'/'sources.json').read_text())['officialPages']
    for f,e in src.items():
        assert sha256((raw/f).read_bytes()).hexdigest()==e['sha256'], f
    with gzip.open(base/f'd{d}'/'station-evidence.json.gz') as f:
        parcel=json.load(f)
    assert parcel['contestId']==f'council:10004:{d}'
    with gzip.open(base/f'd{d}'/'taiwanvotes-original-village-units.json.gz') as f:
        tv=json.load(f)
    st=parcel['stations']
    ids={r['station'] for r in st}
    assert len(ids)==len(st) and not seen.intersection(ids)
    seen.update(ids)
    totals=[a+b for a,b in zip(totals,parcel['county'],strict=True)]
    unresolved=[r for r in st if r['status']=='scope_unresolved']
    summary[d]=dict(stations=len(st),towns=len(parcel['towns']),voteCells=sum(len(x['candidateVotes'] or []) for x in st),
        zeroVoteCells=sum(int(a[4].replace(',',''))==0 for x in st for a in x['candidateVotes'] or []),
        precinctStatistics=len(st)*4, totals=parcel['county'], scope=dict(Counter(x['status'] for x in st)),
        unresolvedValid=sum(x['statistics'][2] for x in unresolved), tvOriginalUnits=len(tv),
        tvCombinedUnits=sum(len(x['villages'])>1 for x in tv), tvVoteCells=sum(len(x['votes']) for x in tv),
        tvComparison=dict(Counter(x['precinctComparison'] for x in tv)))
assert seen=={f'{i:04}' for i in range(1,493)}
print(json.dumps(dict(districts=summary,totalStatistics=totals),ensure_ascii=False,indent=2))
