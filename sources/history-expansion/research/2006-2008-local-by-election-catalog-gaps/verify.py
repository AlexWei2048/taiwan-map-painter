#!/usr/bin/env python3
"""Check catalog benchmark and candidate reconciliation without changing the archive."""
from collections import Counter
import json
from pathlib import Path

here = Path(__file__).parent
evidence = json.loads((here / 'evidence.json').read_text())
main = json.loads(Path('assets/history-by-elections.json').read_text())['contests']
contest = {c['id']: c for c in main}
tasks = {t['taskId'] for t in json.loads(Path('reports/by-election-backfill-queue.json').read_text())['records']}

def category(c):
    if c['office'] == 'township' and c['district'].endswith(('鄉','鎮')):
        return 'town-or-township-chief'
    if c['office'] == 'council':
        return 'county-council' if c['county'].endswith(('县','縣')) else 'city-council'
    if c['office'] == 'mayor':
        return 'county-mayor' if c['county'].endswith(('县','縣')) else 'city-mayor'

for b in evidence['benchmarks']:
    matching = [c for c in main if b['start'] <= c['date'] <= b['end']]
    k = Counter(category(c) for c in matching if c['nature'] == 'by-election')
    print(b['start'][:7], {o: [k[o], n] for o, n in b['counts'].items()})
for hint in evidence['catalogLeads']:
    assert hint['pollDate'] is None and hint['officialWinner'] is None and hint['candidateVotes'] is None
    assert not any(hint['district'] in c['district'] and hint['term'] == c['term'] for c in main), hint['researchKey']
r = evidence['resultReview']
c = contest[r['contestId']]
assert set(r['taskIds']) <= tasks
assert [row[:5] for row in r['rows']] == [[a[k] for k in r['columns'][:5]] for a in sorted(c['candidates'],key=lambda a:a['number'])]
assert sum(row[3] for row in r['rows']) == c['turnout']['valid']
assert sum(row[4] for row in r['rows']) == c['seats']
assert c['turnout']['ballots'] == c['turnout']['valid'] + c['turnout']['invalid']
assert all(row[5] is None or row[5] == a['party'] for row,a in zip(r['rows'],sorted(c['candidates'],key=lambda a:a['number'])))
print('Two unregistered leads remain distinct; three original results reconciled.')
