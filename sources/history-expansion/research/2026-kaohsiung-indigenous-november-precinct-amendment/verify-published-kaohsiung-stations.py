"""Check the #862 scope controls against #819 transcriptions and #940 live precinct assets.
Pass a directory with move-review.json named review.json, originals/ from its
verifiedSourceFiles (council*.json.gz, *.ods, nov.pdf), the pinned 63acebac
2026-council-{intake,plains,mountain}.json, and corresponding live-* copies.
"""
from pathlib import Path
from hashlib import sha256
from collections import Counter
import gzip
import json
import sys

root = Path(sys.argv[1])
def raw(name):
    return (root/name).read_bytes()
def digest(name):
    return sha256(raw(name)).hexdigest()
assert digest('review.json') == 'e174516250230158211009a120dde4afb3947236f45b9e1420286458a00ffb02'
review = json.loads(raw('review.json'))
inputs = {}
original = {}
for name, meta in review['verifiedSourceFiles'].items():
    if not (name.startswith('council') or name.endswith('.ods') or name=='nov.pdf'):
        continue
    blob = raw('originals/'+name)
    assert sha256(blob).hexdigest() == meta['sha256'], name
    inputs[name] = meta
    if name.startswith('council'):
        for row in json.loads(gzip.decompress(blob)):
            b = row['electorate']
            if b not in ('plains','mountain'):
                continue
            key = b+':'+row['station']
            assert key not in original and row['countyCode']=='64000' and row['electionDate']=='2026-11-28',key
            original[key] = row
assert len(inputs)==18
intake = '2026-council-intake.json'
assert digest(intake)=='062c4473059eb8c80631419feb8138b0c29c0e63cef01e8ac070e5d8a907069c'
assert raw(intake)==raw('live-'+intake)
manifest = json.loads(raw(intake))
fields = ('registered_voters','ballots_cast','valid_votes','invalid_votes')
counts=Counter()
controls=[]
production=[{'file':'assets/village-precincts/'+intake,'sha256':digest(intake)}]
seen=set()
for f in manifest['files']:
    b=f['ballot']
    if b not in ('plains','mountain'):
        continue
    name=Path(f['file']).name
    assert f['sha256']==digest(name) and raw(name)==raw('live-'+name)
    production.append({'file':f['file'],'sha256':f['sha256']})
    data=json.loads(raw(name))
    for r in data['stations']:
        if r['countyCode']!='64000':
            continue
        k=b+':'+r['station']
        assert k not in seen and r['unitId'] is None,k
        seen.add(k)
        src=original[k]
        assert (r['contestId'],r['townOfficial'],r['sourceSheet'],[r['sourceRow'],*r['continuationRows']]) == (src['contestId'],src['townOriginal'],src['originalSheet'],src['originalExcelRows']),k
        for field in fields:
            assert r['statistics'][field]==src['statistics'][field],(k,field)
        votes={cid:v for cid,n,v,col in r['votes']}
        assert len(votes)==len(r['votes']) and votes==src['candidateVotes'],k
        s=r['statistics']
        assert sum(votes.values())==s['valid_votes'] and s['valid_votes']+s['invalid_votes']==s['ballots_cast']<=s['registered_voters'],k
        counts['stations']+=1
        counts['candidateCells']+=len(votes)
        if k not in review['endpoints']:
            continue
        e=review['endpoints'][k]
        assert all(e['statistics'][f]==s[f] for f in fields),k
        w=e['countingWorksheet']
        assert w['sheet']==r['sourceSheet'] and w['excelRows']==src['originalExcelRows'] and w['town']==r['townOfficial'],k
        assert e['electorateNotice']['registeredVoters']==s['registered_voters'],k
        controls.append([k,r['contestId'],r['townOfficial'],r['sourceSheet'],w['excelRows'],len(votes)])
assert seen==original.keys() and len(seen)==4178
assert {x[0] for x in controls}==review['endpoints'].keys() and len(controls)==35
print(json.dumps(dict(publishedCommit='63acebac7b6dfcb79bda709ed4139b3824b647c7',
  publications=[905,940], researchHead='d741083c9241d8c57a94f8afd057b5a7d9c92e44',
  researchSha256=digest('review.json'), production=production,
  controlsFields=['ballotStation','contestId','town','sheet','physicalRows','candidateCells'],
  controls=sorted(controls), counts=dict(counts,statisticsFields=4*len(seen),noticeEndpointRows=len(controls),
  noticeEndpointFields=4*len(controls),noticeEndpointCandidateCells=sum(x[-1] for x in controls)),
  reviewDispositions=review['counts']['byDisposition'], extraHeld=review['separateIssues'][0],
  inputSha256={k:v['sha256'] for k,v in inputs.items()},
  independentThirdSource=False, newProductionValues=0, villageMappingAdopted=False, mayAllocateVotes=False),
  ensure_ascii=False,sort_keys=True,separators=(',',':')))
