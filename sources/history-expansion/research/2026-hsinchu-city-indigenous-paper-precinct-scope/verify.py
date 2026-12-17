"""Compare manual scan transcription with the pinned ballot-specific CEC snapshot."""
from pathlib import Path
from urllib.request import urlopen
import csv, collections, gzip, hashlib, json, subprocess, re
root=Path(__file__).resolve().parent
sources=json.loads((root/'sources.json').read_text())
def get(key):
    x=sources[key]
    with urlopen(x['url'],timeout=40) as r:
        b=r.read()
    assert hashlib.sha256(b).hexdigest()==x['sha256'],key
    return b
scan=get('notice')
assert re.search(rb'Pages:\s+12\b',subprocess.check_output(['pdfinfo','-'],input=scan))
with (root/'notice-rows.tsv').open() as f:
    raw=list(csv.DictReader(f,delimiter='\t'))
assert len(raw)==len({r['village'] for r in raw})==len({r['original_station'] for r in raw})==122
assert collections.Counter(int(r['page']) for r in raw)=={3:13,4:14,5:14,6:13,7:13,8:13,9:14,10:14,11:14}
def st(s):return str(s).zfill(4)
def records(code):
    src=json.loads(get(code))
    return {(b['tboxNo'],l['liName']):b['ScopeLiName'] for d in src['depts'] for l in d['lis'] for b in l['tboxs']}
found=set()
for code,ballot,tag in [('plain','plains','平地'),('mountain','mountain','山地')]:
    data=records(code)
    for r in raw:
        origin,v=st(r['original_station']),r['village']
        assert (origin,v) in data,(ballot,origin,v)
        if f'不含{tag}原住民議員' in data[origin,v]:
            assert r['instruction_destination'],(ballot,origin,v)
            target=st(r['instruction_destination'])
            assert f'{tag}原住民議員異動至本所' in data[target,v]
            found.add((ballot,v,origin,target))
review=json.loads(get('prior_review'))
assert found=={tuple(x[k] for k in ('electorate','village','oldStation','countingStation')) for x in review['transfers']}
assert collections.Counter(x[0] for x in found)=={'plains':6,'mountain':4}
returns=json.loads(gzip.decompress(get('prior_returns')))
sums=collections.Counter()
joint=[]
for x in returns:
    stats=x['statistics']
    assert stats['valid_votes']+stats['invalid_votes']==stats['ballots_cast']<=stats['registered_voters']
    sums[x['electorate']]+=stats['valid_votes']
    if len(x['villageMembers'])>1:joint.append(stats['valid_votes'])
assert sums=={'plains':840,'mountain':1002} and len(joint)==8 and sum(joint)==47
print('PASS: 122 printed rows x 2 online ballot rosters; 10 moves (6 plains / 4 mountain); 8 unsplit groups, 47 valid votes.')
