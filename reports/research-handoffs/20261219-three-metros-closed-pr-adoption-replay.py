import csv, hashlib, io, json, tarfile
from pathlib import Path
THE_CASES=[{"n":895,"head":"629aaa2e3f56f9bd40f31857d3c046d14f84da6e","originalHead":"629aaa2e3f56f9bd40f31857d3c046d14f84da6e","path":"sources/history-expansion/research/2026-taipei-indigenous-precinct-candidate-votes/intake-csv.tar.gz","code":"63000","county":"台北市","expected":{"continuationRows":19,"stationRows":5370,"voteCells":37127},"ballots":{"regional":{"stationRows":1790,"voteCells":28177},"plains":{"stationRows":1790,"voteCells":3580},"mountain":{"stationRows":1790,"voteCells":5370}},"hash":"8bda50e148c3711a4a718a6460d221457282feb06bd73d55e7d0930b186e236c","prodTree":"63f19e700e847f9e3220b2b0efab5a8619aeec13","researchTree":"63f19e700e847f9e3220b2b0efab5a8619aeec13","exactFiles":12,"totalFiles":12},{"n":897,"head":"0291468627620e486db7f61a6eaa155e02e7f775","originalHead":"0291468627620e486db7f61a6eaa155e02e7f775","path":"sources/history-expansion/research/2026-taoyuan-council-precinct-votes/intake-csv.tar.gz","code":"68000","county":"桃园市","expected":{"continuationRows":1,"stationRows":4437,"voteCells":36714},"ballots":{"regional":{"stationRows":1479,"voteCells":16008},"plains":{"stationRows":1479,"voteCells":8874},"mountain":{"stationRows":1479,"voteCells":11832}},"hash":"8004c9cc49a3e7e904ee2a7a4f47fb1c49eab7e8610624eb7733fcd3bcf93ca3","prodTree":"3710fd3ec5d11ed80ca1435b981db9ef4de97bae","researchTree":"3710fd3ec5d11ed80ca1435b981db9ef4de97bae","exactFiles":16,"totalFiles":16},{"n":898,"head":"a188ce762eb68f92888a370581fcfefb06b0692e","originalHead":"a188ce762eb68f92888a370581fcfefb06b0692e","path":"sources/history-expansion/research/2026-tainan-council-precinct-votes/intake-csv.tar.gz","code":"67000","county":"台南市","expected":{"continuationRows":134,"stationRows":4689,"voteCells":18809},"ballots":{"regional":{"stationRows":1563,"voteCells":12557},"plains":{"stationRows":1563,"voteCells":3126},"mountain":{"stationRows":1563,"voteCells":3126}},"hash":"b301b546370593ae10e05c6a0490a3477e0f40a6c11b5918870855dc4ce81da5","prodTree":"9e35f289fe252f4790afe70b765209ca86b6e605","researchTree":"9e35f289fe252f4790afe70b765209ca86b6e605","exactFiles":16,"totalFiles":16}]
HASHES={"regional":"a73cb5553bac666fe46b6498600ed73c1a50e1ba37b849088422a9e942cfcb9e","plains":"6c06de84723b2dfdbe0f5cf96d6bb34008d7877783da71102759ce5091961617","mountain":"5ab47a149f6decce821b3f51e5b78c321ade79006cb49add9f72550bb80143a7"}
FIELDS=('valid_votes','invalid_votes','ballots_cast','registered_voters')
def unique(rows,key,value):
    d={}
    for row in rows:
        k=key(row)
        assert k not in d,k
        d[k]=value(row)
    return d
def load_records(code):
    with tarfile.open(f'{code}.tar.gz','r:gz') as arc:
        def read(name):
            with arc.extractfile(name) as f:
                return list(csv.DictReader(io.TextIOWrapper(f,encoding='utf-8-sig')))
        return read('station-candidate-votes.csv'),read('station-voting-statistics.csv')
live={}
for ballot,digest in HASHES.items():
    raw=Path(ballot+'.json').read_bytes()
    assert hashlib.sha256(raw).hexdigest()==digest
    data=json.loads(raw)
    assert tuple(data['statisticsFields'])==FIELDS
    live[ballot]=data['stations']
out={"liveSha256ByBallot":HASHES,"cases":[]}
for case in THE_CASES:
    code=case['code']
    assert case['prodTree']==case['researchTree'] and case['exactFiles']==case['totalFiles']
    assert hashlib.sha256(Path(code+'.tar.gz').read_bytes()).hexdigest()==case['hash']
    orig, orig_statistics=load_records(code)
    d={}
    for b,live_rows in live.items():
        c=[r for r in live_rows if r['countyCode']==code]
        vv=unique(((r,v) for r in c for v in r['votes']),lambda rv:(rv[0]['contestId'],str(rv[0]['station']).zfill(4),int(rv[1][1])),lambda rv:(rv[1][0],int(rv[1][2])))
        ev=unique((r for r in orig if r['ballot']==b),lambda r:(r['district_id'],r['station'].zfill(4),int(r['ballot_number'])),lambda r:(r['candidate_id'],int(r['votes'])))
        st=unique(c,lambda r:(r['contestId'],str(r['station']).zfill(4)),lambda r:tuple(r['statistics']) if isinstance(r['statistics'],list) else tuple(r['statistics'][k] for k in FIELDS))
        es=unique((r for r in orig_statistics if r['ballot']==b),lambda r:(r['district_id'],r['station'].zfill(4)),lambda r:tuple(int(r[k]) for k in FIELDS))
        d[b]={"votes":len(vv),"rows":len(st),"voteDiff":sum(vv.get(k)!=ev.get(k) for k in vv.keys()|ev.keys()),"statsDiff":sum(st.get(k)!=es.get(k) for k in st.keys()|es.keys())}
        assert d[b]['votes']==case['ballots'][b]['voteCells'] and d[b]['rows']==case['ballots'][b]['stationRows']
    assert all(x['voteDiff']==0 and x['statsDiff']==0 for x in d.values()),d
    out['cases'].append({"pr":case['n'],"county":case['county'],"source_head":case['head'],"archive_sha256":case['hash'],"exact_research_files":case['exactFiles'],"ballots":d})
print(json.dumps(out,ensure_ascii=False,indent=2))
