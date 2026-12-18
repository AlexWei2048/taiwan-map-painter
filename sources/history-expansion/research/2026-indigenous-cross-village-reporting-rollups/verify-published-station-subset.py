#!/usr/bin/env python3
"""Validate an existing research subset against pinned public precinct assets.

Run with the original #873 files plus the three 2026-council JSON files from
main a84d19e5 and their live-* equivalents in one directory. Does not modify
production or infer a village allocation.
"""
import gzip
import hashlib
import json
import pathlib
import sys

root = pathlib.Path(sys.argv[1])
COUNTIES = {'10013':933,'65000':936}
def raw(f):
    return (root / f).read_bytes()
def sha(f):
    return hashlib.sha256(raw(f)).hexdigest()
def js(f):
    return json.loads(raw(f))
def nd(f):
    return [json.loads(line) for line in raw(f).splitlines()]

manifest_file='2026-council-intake.json'
assert sha(manifest_file)=="a8131d3921d21f100e79babd41112da267dc0d0f403e8703bba3aa4cd68e8b91"
for name,want in {"rollup-review-index.json.gz":"ddc781271683ddfd639ea4bf39404014726abebd678e744978284a05ddc74415","final-counties.ndjson":"459d80a9d5014bfee5cee3bb0bdfb69979ba885dd17399423cd20ae8499bb679","scoped-variants.ndjson":"2b00c4fe4207442a321be8b6c0a2e4b1175fad0c124904b338b0a89f669525a9"}.items():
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
inputs={f:nd(f) for f in ('final-counties.ndjson','scoped-variants.ndjson')}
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
assert len(groups)==26
assert sum(g[-1]=='arithmetic_only_scope_conflict_hold' for g in groups)==1
print(json.dumps({
  'researchHead':'6a1725ffadcb69a975b51e25e3d279156f02806d',
  'releaseCommit':'a84d19e52a11e3861acff7596496718d47790411',
  'verifiedPublishedRelease':{'10013':{'pr':933,'verifyLive':49264777552},'65000':{'pr':936,'verifyLive':49267322885}},
  'evidenceGranularity':'published_precinct_rows_only_never_village_assignment',
  'inputs': {f:sha(f) for f in ['rollup-review-index.json.gz',*inputs]},
  'production':[tables[b][1] for b in tables]+[{'path':'assets/village-precincts/'+manifest_file,'sha256':sha(manifest_file)}],
  'groupFields':['countyCode','ballot','contestId','town','originalResearchPath','originalResearchLine','stations','voteCells','validVotes','researchState'],
  'groups':groups,
  'totals':{'groups':len(groups),'stationBallotRows':len(checked),'statisticsFields':len(checked)*4,'precinctVoteCells':sum(g[-3] for g in groups),'existingValidVotes':sum(g[-2] for g in groups)},
  'newProductionRows':0,'maySplitVotes':False,'heldScopeUnchanged':True
},ensure_ascii=False,separators=(',',':')))
