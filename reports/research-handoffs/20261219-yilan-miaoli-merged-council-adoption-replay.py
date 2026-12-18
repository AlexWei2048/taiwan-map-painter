import csv,hashlib,io,json,gzip
from pathlib import Path
cases=[{"n":713,"code":"10002","sha256":"03d3d3ca4e1a1d27ba130e6aee656e3b244bdf6a8100dc019af1f91030caf47b"},{"n":719,"code":"10002","sha256":"ba5d5b8d95b9a3afcdd2fc1adc718007d01d001b84c7bbaf2a5a291c03d14c43"},{"n":720,"code":"10002","sha256":"19380c97face61e9fb95e3fe8c20c3efaae59a5deb8a7ccd05ad85fd79c83a2c"},{"n":731,"code":"10005","sha256":"6c4ab1e4976e668d4d4007865e08c8956299f4b877d3ca3f293e9edab31a12e4"},{"n":735,"code":"10005","sha256":"c83a8d62931174245edd5736d73f8fa83863f6ecdeba374cf25452ff39d8b013"},{"n":738,"code":"10005","sha256":"3e6afc40f472b8020eab151e41e1e295aaa23a22e11a10a0387c6feb9d3a5b2f"}]
hashes={"regional":"a73cb5553bac666fe46b6498600ed73c1a50e1ba37b849088422a9e942cfcb9e","plains":"6c06de84723b2dfdbe0f5cf96d6bb34008d7877783da71102759ce5091961617","mountain":"5ab47a149f6decce821b3f51e5b78c321ade79006cb49add9f72550bb80143a7"}
fields=('valid_votes','invalid_votes','ballots_cast','registered_voters')
def ident(r):
    return r['district_id'],r['station'].zfill(4)
def read(t,n):
    return list(csv.DictReader(io.TextIOWrapper(t.extractfile(n), encoding='utf-8-sig')))
def unique(pairs):
    out={}
    for k,v in pairs:
        assert k not in out, k
        out[k]=v
    return out
result={"live_sha256":hashes,"case_results":[]}
data={}
for B,h in hashes.items():
    raw=Path(B+'.json').read_bytes()
    assert hashlib.sha256(raw).hexdigest()==h
    j=json.loads(raw)
    assert tuple(j['statisticsFields'])==fields
    data[B]=j['stations']
for case in cases:
    n=case["n"]
    file=Path(f'{n}.csv.gz')
    assert hashlib.sha256(file.read_bytes()).hexdigest()==case['sha256']
    with gzip.open(file,mode='rt',encoding='utf-8-sig',newline='') as f:
        every=list(csv.DictReader(f))
    relevant=[r for r in every if r['office']=='council']
    out={"pr":n,"code":case['code'],"out_of_council_scope":len(every)-len(relevant),"ballots":{}}
    for b in sorted({r['ballot'] for r in relevant}):
        src=[r for r in relevant if r['ballot']==b]
        live=[r for r in data[b] if r['countyCode']==case['code']]
        if 'candidate_number' in src[0]:
            expected=unique(((*ident(r),int(r['candidate_number'])),(r['candidate_id'],int(r['votes']))) for r in src)
            observed=unique(((r['contestId'],str(r['station']).zfill(4),int(v[1])),(v[0],int(v[2]))) for r in live for v in r['votes'])
            label='candidate_cells'
        else:
            expected=unique((ident(r),tuple(int(r[k]) for k in fields)) for r in src)
            observed=unique(((r['contestId'],str(r['station']).zfill(4)),tuple(r['statistics']) if isinstance(r['statistics'],list) else tuple(r['statistics'][k] for k in fields)) for r in live)
            label='statistic_rows'
        diffs=[k for k in expected.keys()|observed.keys() if expected.get(k)!=observed.get(k)]
        out["ballots"][b]={"kind":label,"source_count":len(expected),"live_count":len(observed),"diff_count":len(diffs),"sample_diffs":[[k,expected.get(k),observed.get(k)] for k in sorted(diffs)[:6]]}
    result['case_results'].append(out)
print(json.dumps(result,ensure_ascii=False,indent=2))
