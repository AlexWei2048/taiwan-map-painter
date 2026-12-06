"""Recheck the pinned scan, independently transcribed keys and preserved arithmetic gaps."""
import csv
import hashlib
import json
import sys
from collections import Counter
from pathlib import Path

here = Path(__file__).resolve().parent
meta = json.loads((here / 'evidence.json').read_text())
assert hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest() == meta['sha256']
base = json.loads(Path('sources/history-expansion/legislative-1989-secondary-staging.json').read_text())
base_d = {d['district']: d for d in base['contests']}
with (here / 'roster.csv').open(newline='') as f:
    rows = list(csv.DictReader(f))
assert len(rows) == meta['candidateCount']
assert Counter(r['party_evidence'] for r in rows) == meta['printedPartyCounts']
keys = {(r['district'], int(r['ballot'])) for r in rows}
assert len(keys) == len(rows)
assert keys == {(d,c['number']) for d in {r['district'] for r in rows} for c in base_d[d]['candidates']}
for r in rows:
    d, n = r['district'], int(r['ballot'])
    c, = (c for c in base_d[d]['candidates'] if c['number'] == n)
    assert r['name'] == c['name'] and r['gender'] == '男' and c['gender'] is None, (d,n,r,c)
    if r['party_evidence'] == 'explicit_recommendation':
        assert r['printed_party_cell'] == r['staged_recommendation'] + '推薦'
        assert r['staged_recommendation'] == c['party_as_listed']
    else:
        assert not r['staged_recommendation']
assert [(r['district'],r['ballot'],r['name']) for r in rows if r['printed_public_office']] == [('教育團體','5','陳哲男')]
gaps = {d: sum(c['votes'] for c in base_d[d]['candidates']) - base_d[d]['statistics']['valid_votes'] for d in {r['district'] for r in rows}}
assert {d:v for d,v in gaps.items() if v} == {'農民團體':-9270,'漁民團體':-9793,'教育團體':-14481}
print('Matched 33 original registrations across five contests; 14 explicit nominations.')
print('Three occupational ballot-count differences remain open; no vote or winner certified here.')
