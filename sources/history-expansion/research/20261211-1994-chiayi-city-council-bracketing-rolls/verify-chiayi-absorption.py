"""Verify the 15 accepted fields and independently replay six official source hashes."""
import hashlib
import json
from pathlib import Path
import sys
root=Path(sys.argv[1])
def read(n): return (root / n).read_bytes()
def sha(n): return hashlib.sha256(read(n)).hexdigest()
e=json.loads(read('e638.json'))
j='history-local-1994-council.json'
assert read(j)==read('live-'+j)
d=[r for r in json.loads(read(j))['districts'] if r['county']=='嘉義市' and r['electorate']=='regional']
assert [len(x['candidates']) for x in d]==[18,17]
assert [sum(c[2] for c in x['candidates']) for x in d]==[56965,61029]
assert sum(len(x['incumbent_sources']) for x in d)==34
ledger=json.loads(read('sources/backfill-research-ledger.json'))['tasks']
out=[]
for r in e['records']:
    q=next(x for x in d if x['number']==r['districtNumber'])
    number=r['candidate']['ballotNumber']
    c=next(x for x in q['candidates'] if x[0]==number)
    assert c[1]==r['candidate']['originalName']
    s=q['incumbent_sources'].get(str(number),{})
    assert s.get('value') is r['newValue']
    assert ledger[r['taskId']]['state']==('unresolved' if r['newValue'] is None else 'resolved')
    if s:
        assert s['votes']==c[2] and s['source_report'].endswith('20261211-1994-chiayi-city-council-bracketing-rolls/evidence.json')
    out.append(dict(taskId=r['taskId'],candidate=r['candidate'],district=r['districtNumber'],productionValue=s.get('value')))
src=e['externalSource']
scans={s['file']:s['sha256'] for a in src['items'].values() for s in a['scans']}
assert len(scans)==6 and all(sha(k)==v for k,v in scans.items())
meta='03-08.meta'
assert read(meta).strip()==b'<div> SYSTEM ERROR:</div>'
result=dict(main=sys.argv[2], publishedMainAssetSha256=sha(j), receivedOriginalScanSha256=scans,
    metadataExpectedSha256=src['catalogSha256'],metadataObservedResponseSha256=sha(meta),
    metadataStatus='server_error_html_not_archive', fields=out, accepted=15, stillUnresolved=1,
    sourceLocator='議事錄 021z-03-08, 00401252/00401253/00401282/00401283',
    formalValueWrite=False, newData=0)
print(json.dumps(result,ensure_ascii=False,indent=2,sort_keys=True))
