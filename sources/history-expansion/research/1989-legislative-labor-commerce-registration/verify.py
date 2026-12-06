"""Verify file fingerprints and exact joins with the existing secondary and local records."""
import csv
import hashlib
import json
import sys
from collections import Counter
from pathlib import Path

here = Path(__file__).resolve().parent
meta = json.loads((here / 'evidence.json').read_text())
for name, expected in zip(sys.argv[1:3], (meta['sha256'], meta['localCrosscheck']['sha256']), strict=True):
    assert hashlib.sha256(Path(name).read_bytes()).hexdigest() == expected
secondary = json.loads(Path('sources/history-expansion/legislative-1989-secondary-staging.json').read_text())
local = json.loads(Path('sources/history-expansion/legislative-1989-yilan-official-text.json').read_text())
dnames = {'勞工團體','商業團體'}
def indexed(doc, key):
    return {(d['district'],c['number']):c for d in doc[key] if d['district'] in dnames for c in d['candidates']}
s, y = indexed(secondary,'contests'), indexed(local,'otherElectorates')
with (here / 'roster.csv').open(newline='') as f:
    raw = list(csv.DictReader(f))
rows = {(r['district'],int(r['ballot'])):r for r in raw}
assert len(raw) == len(rows) == meta['candidateCount']
assert rows.keys() == s.keys() == y.keys()
assert Counter(r['party_evidence'] for r in raw) == meta['partyCounts']
assert sum(bool(r['proposed_recommendation']) for r in raw) == 10
assert Counter(r['gender_printed'] for r in raw) == {'男':36,'女':2}
variants = {(v['district'],v['number']):(v['bulletin'],v['yilanResult'],v['secondary']) for v in meta['nameVariants']}
names = {}
for k,r in rows.items():
    assert r['gender_printed'] == y[k]['gender'] and s[k]['gender'] is None, k
    triplet = (r['name_printed'],y[k]['name'],s[k]['name'])
    if len(set(triplet)) != 1:
        names[k] = triplet
    if r['proposed_recommendation']:
        assert r['proposed_recommendation'] == s[k]['party_as_listed'], k
assert names == variants, names
assert rows['商業團體',5]['party_printed'] == meta['partyVariant']['bulletin']
assert s['商業團體',5]['party_as_listed'] == meta['partyVariant']['secondary']
print('38 original registration keys and gender fields agree with local official results; two name variants pinned.')
print('11 explicit recommendation notations, 10 safely map to existing party labels; no vote adjustments.')
