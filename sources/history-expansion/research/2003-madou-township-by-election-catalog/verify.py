#!/usr/bin/env python3
"""Check the staging boundaries and deduplicate against GitHub main input files."""
import json
import sys
from pathlib import Path
data = json.loads(Path(__file__).with_name('evidence.json').read_text())
contest = data['contest']
assert data['researchId'].endswith(':麻豆鎮')
assert contest['nature'] == 'by-election' and contest['term'] == 14
assert all(contest[field] is None for field in ('pollingDate', 'officialContestId', 'registered_voters', 'ballots_cast', 'valid_votes', 'invalid_votes'))
[candidate] = data['candidateEvidence']
assert candidate['candidate_name'] == '陳彰茂' and candidate['reported_winner'] is True
assert all(candidate[field] is None for field in ('elected_official', 'votes', 'ballot_number', 'vote_share', 'party_name', 'incumbent_at_election'))
assert set(candidate['sourceIds']) <= {s['id'] for s in data['sources']}
assert data['sources'][0]['extentPages'] == 348
assert candidate['gender'] == '男'
assert len(sys.argv) == 5, 'Pass production by-election JSON, queue, ledger, and 2005 regular JSON.'
regular = json.loads(Path(sys.argv[-1]).read_text())
[match] = [r for r in regular['candidacies'] if r.get('candidacy_id') == '2005-township:台南县:regional:麻豆镇:2']
assert match['candidate_name_official'] == candidate['candidate_name'] and match['gender'] == candidate['gender'] and match['incumbent_at_election'] is True
for name in sys.argv[1:-1]:
    raw = Path(name).read_text()
    json.loads(raw)
    assert '麻豆鎮' not in raw and '麻豆镇' not in raw, f'already present in {name}; recheck scope before submission'
print('OK: new Madou catalog record; 1 reported winner and same-town sex evidence; formal fields remain null; no match in main production, queue, or ledger.')
