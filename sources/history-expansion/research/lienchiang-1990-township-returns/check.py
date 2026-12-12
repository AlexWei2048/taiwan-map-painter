"""Run from repo root to verify the batch; does not change production data."""
import json
from pathlib import Path
e = json.loads(Path(__file__).with_name('evidence.json').read_text())
d = {r['district']: r for r in e['contests']}
assert len(d)==4 and len(e['contests'])==4
assert e['office']=='township' and e['nature']=='regular'
assert e['date']=='1990-01-20'
main_asset = Path('assets/history-local-1990.json')
if main_asset.exists():
    existing = json.loads(main_asset.read_text())
    assert not any(x.get('county_id') == e['county'] and x.get('election_id') == '1990-township' for x in existing.get('contests', [])), 'Check newly integrated township data before merging'
assert [len(r['candidates']) for r in d.values()]==[1,1,2,1]
for r in d.values():
    assert r['seats_filled']==1==sum(c['elected_reported'] for c in r['candidates'])
    assert r['valid_votes_from_candidate_total']==sum(c['votes'] for c in r['candidates'])
assert sum(r['valid_votes_from_candidate_total'] for r in d.values())==e['county_valid_votes_from_complete_candidate_totals']==2471
sub = e['juguang_original_internal_check_only']['candidate_votes']
assert {c['name']:c['votes'] for c in d['莒光鄉']['candidates']} == {name:sum(v.values()) for name,v in sub.items()}
assert all(v is None for v in e['applicable_but_unresolved'].values())
tasks = json.loads(Path('reports/backfill-task-library.json').read_text())['records']
assert {(x['year'],x['office'],x['county']) for x in tasks} >= {(1990,'township','连江县')}
print('PASS: four contests, full five-person vote sums, four winners, Juguang subtotals, count and null safeguards')
