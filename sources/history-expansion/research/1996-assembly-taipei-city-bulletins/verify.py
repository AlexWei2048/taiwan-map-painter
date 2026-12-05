#!/usr/bin/env python3
import csv
import json
from collections import Counter
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parents[3]
def read(name):
    with (here / name).open() as f:
        return list(csv.DictReader(f))

source = json.loads((here / 'source.json').read_text())
baseline = json.loads((root / 'sources/history-expansion/national-assembly-1996-regional-raw-reconciled.json').read_text())
groups = {int(d['code'][-2:]): d for d in baseline['districts'] if d['county'] == '臺北市'}
assert set(groups) == {1, 2, 3}
index = {(i, c['number']): c for i, d in groups.items() for c in d['candidates']}
registry = read('bulletin-observations.csv')
report = read('returns-observations.csv')
key = lambda r: (int(r['district']), int(r['number']))
assert len(registry) == 50 and len({key(r) for r in registry}) == 50
assert {key(r) for r in registry} == set(index)
parties = Counter()
for r in registry:
    idx = key(r)
    c = index[idx]
    assert (r['name_raw'], r['gender_raw']) == (c['name'], c['gender'])
    p = r['party_field_raw']
    if p == '電視節目主持人':
        assert idx == (2, 5) and c['party'] == '無'
        parties['occupation'] += 1
    elif not p or p == '無':
        assert c['party'] == '無'
        parties['blank' if not p else 'explicitNone'] += 1
    else:
        assert p == c['party']
        parties['party'] += 1
assert parties == {'party':42,'explicitNone':2,'blank':5,'occupation':1}

seen = set()
for doc in source['districtBulletins']:
    i, areas = doc['district'], set(doc['adminAreas'])
    assert len(areas) == 4 and not (areas & seen)
    assert areas == {t['town'] for t in groups[i]['towns']}
    seen |= areas
assert len(seen) == 12
assert {key(r) for r in report} == {(2, i) for i in range(8,17)} | {(3, i) for i in range(1,18)}
assert len(report) == 26
ranks = {(i, c['number']): rank for i,d in groups.items() for rank,c in enumerate(sorted(d['candidates'], key=lambda c:-c['votes']), 1)}
for r in report:
    idx = key(r)
    c = index[idx]
    assert int(r['rank_raw']) == ranks[idx]
    assert int(r['votes_raw']) == c['votes']
    assert bool(int(r['elected_raw'])) == c['elected']
    if int(r['female_mark_raw']):
        assert c['gender'] == '女'
assert sum(int(r['elected_raw']) for r in report) == 15
assert groups[3]['seats'] == source['resultSource']['district3SeatsAsPrinted']
assert sum(int(r['votes_raw']) for r in report if key(r)[0]==3) == groups[3]['valid_votes']
print("50 identities, 42 party names, 12 administrative-area memberships, 26 vote/rank lines, 15 winners; one occupation printed in party column.")
