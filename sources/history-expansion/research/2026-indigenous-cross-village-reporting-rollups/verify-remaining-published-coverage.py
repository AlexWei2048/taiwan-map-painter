"""Classify the remaining #873 groups without writing production data."""
import collections, gzip, hashlib, json, pathlib, sys
base = pathlib.Path(sys.argv[1])
def raw(f): return (base/f).read_bytes()
def js(f): return json.loads(raw(f))
def sha(f): return hashlib.sha256(raw(f)).hexdigest()
def public(f, expected=None):
    assert raw(f)==raw('live-'+f), f
    if expected: assert sha(f)==expected, f
    return js(f)
indexes=json.loads(gzip.decompress(raw('rollup-review-index.json.gz')))['records']
old=['published-station-subset-receipt.json','published-yilan-miaoli-subset-receipt.json']
done={tuple(g[4:6]) for f in old for g in js(f)['groups']}
assert len(done)==38
manifest='2026-council-intake.json'
m=public(manifest)
prod={}
seen=set()
for b in ('plains','mountain'):
    f=next(f for f in m['files'] if f['ballot']==b)
    n=pathlib.Path(f['file']).name
    for row in public(n,f['sha256'])['stations']:
        k=(b,row['contestId'],row['station'])
        assert k not in prod,k
        prod[k]=row
reporting_name='2026-council-reporting-intake.json'
reporting=public(reporting_name)
groups_index={}
reporting_assets=[]
for b in ('plains','mountain'):
    f=next(f for f in reporting['files'] if f['countyCode']=='10007' and f['ballot']==b)
    n=pathlib.Path(f['file']).name
    reporting_assets.append(n)
    for unit in public(n,f['sha256'])['units']:
        k=(b,unit['contestId'],frozenset(x['station'] for x in unit['stationEvidence']))
        assert k not in groups_index
        groups_index[k]=unit
paths={r['sourceRecord']['path'] for r in indexes}
sources={p:[json.loads(l) for l in raw(p).splitlines()] for p in paths}
summary=collections.defaultdict(collections.Counter)
results=[]
for r in indexes:
    p,l=(r['sourceRecord'][k] for k in ('path','line'))
    if (p,l) in done: continue
    e=sources[p][l-1]
    rs=e.get('originalStations',e.get('officialNonoverlappingRows'))
    assert rs and [s['station'] for s in rs]==[s['station'] for s in r['originalStations']]
    county=r['countyCode']; b=r['ballot']; c=r['contestId']
    out=dict(county=county,ballot=b,contest=c,town=r['townOriginal'],loc=[p,l],
          stations=[s['station'] for s in rs],researchStatus=r['state'])
    missing=[]; differences=[]; cells=present=0
    for s,ix in zip(rs,r['originalStations']):
        sid=s['station']; k=(b,c,sid)
        if k not in prod:
            missing.append(sid);continue
        assert k not in seen,k
        seen.add(k); present+=1
        t=prod[k]
        v={str(n):v for cid,n,v,_ in t['votes']}
        fields=[]
        if t['unitId'] is not None: fields.append('unitId')
        if t['townOfficial']!=r['townOriginal']: fields.append('town')
        if t['sourceSheet']!=r['worksheet'] or [t['sourceRow'],*t['continuationRows']]!=ix['excelRows']: fields.append('sourceRows')
        if t['statistics']!=s['statistics']: fields.append('statistics')
        if v!=s['votes'] or any(r['candidateIdsByOfficialBallotNumber'].get(str(n))!=cid for cid,n,_,_ in t['votes']): fields.append('candidateVotesOrIds')
        if sum(v.values())!=t['statistics']['valid_votes']: fields.append('sum')
        if fields:differences.append([sid,fields])
        cells+=len(v)
    status='published_exact' if not missing and not differences else ('no_published_station_rows' if not present else 'partial_or_mismatch')
    out.update(status=status,present=present,missing=missing,differences=differences,voteCells=cells,mayAllocate=False)
    stats=summary[county]
    if county=='10007':
        key=(b,c,frozenset(out['stations']))
        u=groups_index.get(key)
        if u:
            totals=collections.Counter()
            aggregate=collections.Counter()
            for src in rs:
                totals.update({r['candidateIdsByOfficialBallotNumber'][n]:v for n,v in src['votes'].items()})
                aggregate.update(src['statistics'])
            assert u['unitId'] is None
            out['reportingLayer']='exact_station_set_and_values' if dict(aggregate)==u['statisticsAfter'] and dict(totals)==u['candidateVotesControlOnly'] else 'same_station_set_different_fields'
        else:
            out['reportingLayer']='no_single_unit_with_same_station_set'
        stats[out['reportingLayer']]+=1
    stats[status]+=1
    if status=='published_exact':
        stats.update(stationBallotRows=present,voteCells=cells,statisticsFields=4*present)
    results.append(out)
assert len(results)==64
print(json.dumps(dict(verifiedMain='ffebfdbc38eeef2a9b026649cc6994aa2fa7c8cf',
    priorVerifiedGroups=len(done),newProductionValues=0,mayAllocate=False,
    sha256={f:sha(f) for f in [manifest,'2026-council-plains.json','2026-council-mountain.json',
                            'rollup-review-index.json.gz',reporting_name,*reporting_assets,*old,*sorted(paths)]},
    counts=summary,groups=results),sort_keys=True,ensure_ascii=False,separators=(',',':')))
