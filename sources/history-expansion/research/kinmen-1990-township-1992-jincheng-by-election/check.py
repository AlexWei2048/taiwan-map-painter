"""Run from repo root. Check catalog deduplication and evidence boundaries."""
import json
from pathlib import Path

def read(p):
    return json.loads(Path(p).read_text())

e = read(Path(__file__).with_name('evidence.json'))
regular = e['regular_1990']
s = regular['county_statistics']
assert regular['date'] == '1990-01-20'
assert round(100*s['ballots_cast']/s['registered_voters'], 2) == s['turnout_pct_printed']
assert s['valid_votes'] is s['invalid_votes'] is None
assert round(100*6/s['candidate_count'], 2) == s['elected_to_candidates_rate_pct_as_printed']
assert round(100*5/s['candidate_count'], 2) != s['elected_to_candidates_rate_pct_as_printed']
assert s['winner_count_as_printed_in_county_annals']==5
assert [x['name'] for x in regular['winner_evidence'] if x['elected']] == ['徐文理','陳永財']
b = e['by_election_1992']
catalog = read('assets/history-by-elections.json')['contests']
assert not any(x['id']==b['id'] or (x['date']==b['date'] and x['county']==b['county'] and x['office']==b['office']) for x in catalog)
assert b['status']=='catalog-only' and b['turnout'] is b['seats'] is None
partial=b['partial_candidate_returns']
assert partial['expectedCandidates']==len(partial['rows'])==2
assert [x['name'] for x in partial['rows'] if x['elected']] == ['許永鎮']
assert all(x['number'] is x['party'] is x['votes'] is None for x in partial['rows'])
print('PASS: catalog deduplication; 1990 county turnout, unknown fields and 5 vs 6 discrepancy; 1992 winner and roster')
