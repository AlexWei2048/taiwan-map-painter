#!/usr/bin/env python3
"""python verify.py BASELINE.json JAN21_PAGE2.jpg BACKFILL_TASKS.json"""
import hashlib
import json
import sys
from collections import Counter
from pathlib import Path
e = json.loads(Path(__file__).with_name('evidence.json').read_text())
b = json.loads(Path(sys.argv[1]).read_text())
q = {r['taskId']:r for r in json.loads(Path(sys.argv[3]).read_text())['records']}
assert hashlib.sha256(Path(sys.argv[2]).read_bytes()).hexdigest() == e['reference']['sha256']
assert (b['county'], b['election_date'], b['nature']) == (e['county'], e['election_date'], e['nature'])
idx = {(d['office'], d['town'], c['ballot_number'], c['candidate_name']):(d,c)
       for d in b['districts_and_towns'] for c in d['candidates']}
keys = set()
for r in e['records']:
    k = tuple(r[f] for f in ('office','town','ballot_number','candidate_name'))
    assert k not in keys
    keys.add(k)
    d,c = idx[k]
    assert c['period_result_elected_mark']
    assert c['party_name'] is r['old_value'] is None
    assert c['party_affiliation_column_as_printed'] == r['raw'] == r['new_value'] + '推薦'
    assert q[r['task_id']]['office'] == r['office'] and q[r['task_id']]['field'] == 'party'
    if r['office'] == 'council':
        assert c['district_number'] == r['district']
assert Counter(r['office'] for r in e['records']) == {'council':8,'township':2}
print('10 candidate keys, previous null values and explicit recommendation readings matched, 2 task IDs and newspaper SHA-256 verified')
