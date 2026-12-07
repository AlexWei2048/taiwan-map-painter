"""Validate the research packet, optionally against production and downloaded sources."""
import hashlib
import json
from pathlib import Path
import sys

packet = json.loads(Path(__file__).with_name('evidence.json').read_text(encoding='utf-8'))
rows = {x['name']: x for x in packet['candidateRows']}
assert len(rows) == len(packet['candidateRows']) == packet['candidateCount'] == 2
assert sum(r['elected'] for r in rows.values()) == packet['seats'] == 1
assert (rows['曾福三']['votes'], rows['高玉生']['votes']) == (1168, 899)
assert rows['曾福三']['elected'] and not rows['高玉生']['elected']
assert sum(r['votes'] for r in rows.values()) == packet['arithmeticOnly']['candidateVoteSum'] == 2067
assert rows['曾福三']['votes'] - rows['高玉生']['votes'] == packet['arithmeticOnly']['winnerMargin'] == 269
assert all(r['number'] is None and r['formalRecommendationPendingNotice'] for r in rows.values())
assert all(v is None for v in packet['turnout'].values())
assert packet['reportedTurnoutPct'] == 48.79 and packet['reportedPrecinctCount'] == 20
if len(sys.argv) > 1:
    current = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
    match, = (c for c in current['contests'] if c['id'] == packet['contestId'])
    assert match['status'] == 'catalog-only', 'Recheck incremental value against updated production'
    prior = {r['name']: r for r in match['partial_candidate_returns']['rows']}
    assert set(prior) == set(rows)
    assert all(r['votes'] is None and r['elected'] is None for r in prior.values())
if len(sys.argv) > 2:
    local = Path(sys.argv[2])
    names = {'magazine-p13':'orig13.jpg', 'cec-roster':'c281.pdf', 'cec-cause':'c283.pdf'}
    for source in packet['sources']:
        if source['id'] in names:
            assert hashlib.sha256((local/names[source['id']]).read_bytes()).hexdigest() == source['sha256']
print('PASS: 2 existing roster keys, 2 newly transcribed votes/results, reported figures isolated')
