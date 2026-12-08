"""Verify against main's sources/history-1994-township.json and original PDF."""
from pathlib import Path
import csv
import hashlib
import json
import sys
d=json.loads(Path(__file__).with_name('evidence.json').read_text())
rows=d['town_candidate_counts']
with Path(__file__).with_name('town-candidate-counts.csv').open(newline='') as f:
    assert list(csv.DictReader(f))==[{k:str(v) for k,v in r.items()} for r in rows]
assert len(rows)==len({r['town'] for r in rows})==26
assert all(r['candidate_count']==r['male_candidates']+r['female_candidates'] for r in rows)
assert tuple(sum(r[k] for r in rows) for k in ('candidate_count','male_candidates','female_candidates'))==(55,53,2)
a=json.loads(Path(sys.argv[1]).read_text())
p=[p for p in a['partial_counties'] if p['county']==d['county']]
profiles={r['town']:r for v in p if '83年彰化' in v.get('source_locator','') for r in v['profiles']}
for row in rows:
    assert row['candidate_count']==profiles[row['town']]['candidate_count']
new=d['new_winner_gender']
assert len(new)==len({r['task_id'] for r in new})==4
for r in new:
    t=r['town']
    assert profiles[t]['winner_name']==r['winner_name']
    assert next(x for x in rows if x['town']==t)['female_candidates']==0
    matches=[w for v in p for w in v.get('winners',[]) if w['town']==t and w['name']==r['winner_name']]
    assert matches and all(w.get('gender') is None for w in matches)
if len(sys.argv)>2:
    assert hashlib.sha256(Path(sys.argv[2]).read_bytes()).hexdigest()==d['source']['sha256']
print('26 local counts reconcile to county 55/53/2; four missing winner fields match the original all-male rows.')
