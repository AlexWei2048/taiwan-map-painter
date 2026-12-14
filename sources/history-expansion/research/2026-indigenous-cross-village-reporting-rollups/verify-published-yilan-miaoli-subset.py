#!/usr/bin/env python3
"""Validate an existing research subset against pinned public precinct assets.

Run with the original #873 files plus the three 2026-council JSON files from
main 63acebac (release #940) and their live-* equivalents in one directory. Does not modify
production or infer a village allocation.
"""
import gzip
import hashlib
import json
import pathlib
import sys

root = pathlib.Path(sys.argv[1])
COUNTIES = {'10002':940,'10005':940}
def raw(f):
    return (root / f).read_bytes()
def sha(f):
    return hashlib.sha256(raw(f)).hexdigest()
def js(f):
    return json.loads(raw(f))
def nd(f):
    return [json.loads(line) for line in raw(f).splitlines()]

manifest_file='2026-council-intake.json'
assert sha(manifest_file)=="062c4473059eb8c80631419feb8138b0c29c0e63cef01e8ac070e5d8a907069c"
for name,want in {"rollup-review-index.json.gz":"ddc781271683ddfd639ea4bf39404014726abebd678e744978284a05ddc74415","additional-counties.ndjson":"09e553c563ee0a2e822005e70efdfee847fb6d271677a20af38c1f5ec4ba12fe"}.items():
    assert sha(name)==want, name
assert raw(manifest_file) == raw('live-'+manifest_file)
m = js(manifest_file)
source=js(manifest_file)['sourceArchive']['sha256']
research=json.loads(gzip.decompress(raw('rollup-review-index.json.gz')))
assert research['researchPR'] == 873
def make_table(ballot):
    f=next(x for x in m['files'] if x['ballot']==ballot)
    n=pathlib.Path(f['file']).name
    assert sha(n)==f['sha256'] and raw(n)==raw('live-'+n)
    table=js(n)
    assert table['source']['sha256']==source
    rows=[s for s in table['stations'] if s['countyCode'] in COUNTIES]
    idx={(s['contestId'],s['station']):s for s in rows}
    assert len(idx)==len(rows)
    return idx, {'path':f['file'],'sha256':f['sha256']}
tables={b:make_table(b) for b in ('plains','mountain')}
inputs={f:nd(f) for f in ('additional-counties.ndjson',)}
checked=set()
groups=[]
for record in research['records']:
    county=record['countyCode']
    if county not in COUNTIES: continue
    b=record['ballot']; c=record['contestId']
    loc=record['sourceRecord']
    evidence=inputs[loc['path']][loc['line']-1]
    assert evidence['countyCode']==county
    assert [v['station'] for v in evidence['originalStations']]==[v['station'] for v in record['originalStations']]
    total={}
    count=0
    for row,q in zip(evidence['originalStations'],record['originalStations']):
        s=row['station']
        key=b,c,s
        assert key not in checked, key
        checked.add(key)
        live=tables[b][0][c,s]
        assert live['townOfficial']==record['townOriginal'], key
        assert live['sourceSheet']==record['worksheet'] and [live['sourceRow'],*live['continuationRows']]==q['excelRows'], key
        assert live['statistics']==row['statistics'], key
        assert live['unitId'] is None, key
        counts={str(n):v for cid,n,v,_ in live['votes']}
        assert counts==row['votes'], key
        assert all(record['candidateIdsByOfficialBallotNumber'][str(n)]==cid for cid,n,_,_ in live['votes']), key
        assert sum(counts.values())==live['statistics']['valid_votes'], key
        for n,v in counts.items():total[n]=total.get(n,0)+v
        count+=len(counts)
    assert total==evidence['matchedVotes']
    assert sum(total.values())==record['reviewedExistingValidVotes']
    groups.append([county,b,c,record['townOriginal'],loc['path'],loc['line'],
                   [v['station'] for v in record['originalStations']],count,sum(total.values()),record['state']])
assert len(groups)==12
assert all(g[-1]=='reporting_grain_reconciled_no_boundary' for g in groups)
print(json.dumps({
  'researchHead':'6a1725ffadcb69a975b51e25e3d279156f02806d',
  'releaseCommit':'63acebac7b6dfcb79bda709ed4139b3824b647c7',
  'verifiedPublishedRelease':{'pr':940,'method':'pinned raw main versus public Pages, byte for byte'},
  'evidenceGranularity':'published_precinct_rows_only_never_village_assignment',
  'inputs': {f:sha(f) for f in ['rollup-review-index.json.gz',*inputs]},
  'production':[tables[b][1] for b in tables]+[{'path':'assets/village-precincts/'+manifest_file,'sha256':sha(manifest_file)}],
  'groupFields':['countyCode','ballot','contestId','town','originalResearchPath','originalResearchLine','stations','voteCells','validVotes','researchState'],
  'groups':groups,
  'totals':{'groups':len(groups),'stationBallotRows':len(checked),'statisticsFields':len(checked)*4,'precinctVoteCells':sum(g[-3] for g in groups),'existingValidVotes':sum(g[-2] for g in groups)},
  'perCounty':{k:{'groups':sum(g[0]==k for g in groups),'stationBallotRows':sum(len(g[6]) for g in groups if g[0]==k),'voteCells':sum(g[7] for g in groups if g[0]==k),'validVotes':sum(g[8] for g in groups if g[0]==k)} for k in COUNTIES},
  'newProductionRows':0,'maySplitVotes':False,'heldScopeUnchanged':True
},ensure_ascii=False,separators=(',',':')))
