"""Read-only recheck of currently published exact files, not new source acquisition."""
import json,hashlib,urllib.request
from pathlib import Path
from collections import Counter
root=Path('.')
base='https://alexwei2048.github.io/taiwan-map-painter/'
def get(p):return json.loads((root/p).read_bytes())
def check(p):
    local=(root/p).read_bytes()
    url=base+p+'?lifecycle=ba0bd1d6'
    with urllib.request.urlopen(url,timeout=90) as f:remote=f.read()
    assert hashlib.sha256(local).digest()==hashlib.sha256(remote).digest(),p
    print('EXACT',p,hashlib.sha256(local).hexdigest(),flush=True)
    return json.loads(local)
m=check('assets/village-precincts/2026-council-intake.json')
e=check('reports/village-evaluation.json')
codes={'63000':37127,'68000':36714,'67000':18809,'66000':23758}
actual=Counter(); stations=Counter()
for entry in m['files']:
    p=entry['file'];d=check(p)
    for r in d['stations']:
        if r['countyCode'] in codes:
            actual[r['countyCode']]+=len(r['votes'])
            stations[r['countyCode']]+=1
    for code in codes:
        rr=[x for x in e['regular'] if x.get('year')==2026 and x.get('office')=='council' and x.get('countyCode')==code and x.get('ballot')==entry['ballot']]
        assert rr and all(x.get('precinctFile')==p for x in rr),(code,entry['ballot'])
assert dict(actual)==codes,actual
assert m['held']['voteCells']==1440
print('RECEIPT',dict(actual),dict(stations),'district 4 held',m['held'],flush=True)
