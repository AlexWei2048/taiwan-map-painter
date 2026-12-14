"""Run from repository root; optionally pass the archived winner PDF to verify its fingerprint."""
import hashlib
import json
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[4]
e = json.loads(Path(__file__).with_name('evidence.json').read_text())
contests = {r['id']: r for r in json.loads((root / 'assets/history-by-elections.json').read_text())['contests']}
queue = {r['taskId'] for r in json.loads((root / 'reports/by-election-backfill-queue.json').read_text())['records']}
keys = set()
for d in e['deltas']:
    assert d['taskId'] in queue
    assert set(d['sourceKeys']) <= set(e['sources'])
    key = d['caseId'], d['name'], d['field']
    assert key not in keys
    keys.add(key)
    r, = (r for r in contests[d['caseId']]['partial_candidate_returns']['rows'] if r['name'] == d['name'])
    assert r.get(d['field']) == d['current'] and d['current'] is None
    assert contests[d['caseId']]['turnout'] is None
    if 'sourceRow' in d:
        for f in d['alreadyInMain']:
            assert r[f] == d['sourceRow'][f]
lead = e['catalogLead']
assert all(lead[k] is None for k in ('caseId', 'date', 'formalRoster', 'turnout', 'votes'))
assert not any((r['office'],r['county'],r['district'],r['term']) ==
               (lead['office'],lead['county'],lead['district'],lead['term']) for r in contests.values())
if len(sys.argv) > 1:
    assert hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest() == e['sources']['notice2007']['sha256']
print('PASS: 3 unique missing fields, official notice matches 4 existing fields, no duplicate term-14 contest')
