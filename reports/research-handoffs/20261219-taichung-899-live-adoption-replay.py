import csv, hashlib, io, json, tarfile
from collections import Counter
from pathlib import Path
root=Path('.')
hashes={"regional":"a73cb5553bac666fe46b6498600ed73c1a50e1ba37b849088422a9e942cfcb9e","plains":"6c06de84723b2dfdbe0f5cf96d6bb34008d7877783da71102759ce5091961617","mountain":"5ab47a149f6decce821b3f51e5b78c321ade79006cb49add9f72550bb80143a7"}
result={"archive_sha256": hashlib.sha256((root/'source.tar.gz').read_bytes()).hexdigest(),"ballots":{}}
assert result["archive_sha256"]=="a58d230167c538b1de282874cbfecdbf24c92afecf25b103a8623e2d20dc73a7"
def keyed(rows, key, value):
    d={}
    for row in rows:
        k=key(row)
        if k in d: raise ValueError(f"duplicate key {k}")
        d[k]=value(row)
    return d
with tarfile.open(root/'source.tar.gz','r:gz') as t:
    def rows(path):
        with t.extractfile(path) as f:
            return list(csv.DictReader(io.TextIOWrapper(f,encoding='utf-8-sig')))
    cv=rows('station-candidate-votes.csv')
    stats=rows('station-voting-statistics.csv')
    held=rows('held-d4-opening-only/station-candidate-votes.csv')
    helds=rows('held-d4-opening-only/station-voting-statistics.csv')
result["held"]={"candidate_cells":len(held),"stat_rows":len(helds),"districts":sorted({r['district_id'] for r in held})}
assert len(held)==1440 and len(helds)==160 and result['held']['districts']==['council:66000:04']
fields=('valid_votes','invalid_votes','ballots_cast','registered_voters')
def s_key(r): return (r['district_id'],r['station'].zfill(4))
def s_vals(r): return tuple(int(r[x]) for x in fields)
for b,h in hashes.items():
    raw=(root/(b+'.json')).read_bytes()
    livehash=hashlib.sha256(raw).hexdigest()
    assert livehash==h,(b,livehash,h)
    j=json.loads(raw)
    assert tuple(j['statisticsFields'])==fields
    live=[r for r in j['stations'] if r['countyCode']=='66000']
    value=keyed(( (r,v) for r in live for v in r['votes']),lambda rv:(rv[0]['contestId'],str(rv[0]['station']).zfill(4),int(rv[1][1])),lambda rv:(rv[1][0],int(rv[1][2])))
    want=keyed((r for r in cv if r['ballot']==b), lambda r:(*s_key(r),int(r['ballot_number'])),lambda r:(r['candidate_id'],int(r['votes'])))
    stat=keyed(live,lambda r:(r['contestId'],str(r['station']).zfill(4)),lambda r:tuple(r['statistics']) if isinstance(r['statistics'],list) else tuple(r['statistics'][k] for k in fields))
    swant=keyed((r for r in stats if r['ballot']==b),s_key,s_vals)
    assert all(r['contestId']!='council:66000:04' for r in live)
    result['ballots'][b]={"live_sha256":livehash,"expected_candidate_cells":len(want),"actual_candidate_cells":len(value),"candidate_disagreements":sum(want.get(k)!=value.get(k) for k in want.keys()|value.keys()),"expected_stat_rows":len(swant),"actual_stat_rows":len(stat),"stat_disagreements":sum(swant.get(k)!=stat.get(k) for k in swant.keys()|stat.keys())}
print(json.dumps(result,ensure_ascii=False,indent=2))
assert all(x['candidate_disagreements']==0 and x['stat_disagreements']==0 for x in result['ballots'].values())
