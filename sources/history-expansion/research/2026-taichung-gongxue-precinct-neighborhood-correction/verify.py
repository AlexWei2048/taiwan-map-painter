"""Check October, November amendment, official online scope and both existing ballot tables."""
import gzip, hashlib, json, re, subprocess
from pathlib import Path
from urllib.request import urlopen

base = Path(__file__).resolve().parent
spec = json.loads((base / 'sources.json').read_text())
result = json.loads((base / 'corrections.json').read_text())

def fetch(key):
    with urlopen(spec[key]['url'], timeout=55) as response:
        b = response.read()
    assert hashlib.sha256(b).hexdigest() == spec[key]['sha256'], key
    return b

def page(key, i):
    return subprocess.check_output(['pdftotext', '-f',str(i),'-l',str(i),'-layout','-','-'], input=fetch(key)).decode()

previous = page('october', 49)
for key in ('november_signed', 'november_text'):
    t = page(key, 2).replace('異','異')
    before = list(re.finditer(r'異動前\s+(\d[-,0-9]+)', t))
    assert len(before) == 2
    for x, m, end in zip(result, before, [before[1].start(),len(t)], strict=True):
        body = t[m.start():end]
        assert m.group(1) == x['general_neighbors_previous']
        assert x['station']+'投開票所' in body
        assert re.search(r'異動後\s+([\d,-]+)', body).group(1) == x['general_neighbors_corrected']
        assert '工學里' in body
data = json.loads(fetch('online'))
for x in result:
    s=x['station']
    line = re.search(r'[^\n]*'+s+r'投開票所[^\n]*\n?', previous)
    assert line and x['general_neighbors_previous'] in previous[line.start()-140:line.end()]
    assert '工學里' in previous[line.start()-140:line.end()]
    matches = [b for d in data['depts'] for v in d['lis'] for b in v['tboxs'] if b['tboxNo']==s]
    one, = matches
    assert one['ScopeLiName']==x['village'] and one['neighbor']==x['general_neighbors_corrected']
for ballot in ('mayor','council'):
    rows = json.loads(gzip.decompress(fetch(ballot)))
    for x in result:
        existing, = [r for r in rows if r.get('station')==x['station']]
        control = x['ballot_controls'][ballot]
        assert control['contestId']==existing['contestId'] and control['statistics']==existing['statistics']
        assert existing['scopeGeneralNeighborsRaw']==x['general_neighbors_previous']
        assert existing['village']==x['village'] and existing['town']==x['town']
        v = control['statistics']
        assert v['valid_votes']+v['invalid_votes']==v['ballots_cast']<=v['registered_voters']
        if ballot=='mayor':
            assert existing['officialOnlineNeighbors']==x['general_neighbors_corrected']
assert {x['general_neighbors_previous'] for x in result}=={x['general_neighbors_corrected'] for x in result}
assert all(x['general_neighbors_previous']!=x['general_neighbors_corrected'] for x in result)
print('PASS: two precinct corrections, both official editions, online scope, 16 preserved ballot statistics.')
