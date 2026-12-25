"""Validate the research packet against its evidence and optionally current production."""
import csv
from datetime import date
import hashlib
import json
from pathlib import Path
import sys

here = Path(__file__).parent
packet = json.loads((here / 'evidence.json').read_text(encoding='utf8'))
k, = packet['contests']
ids = {row['id'] for row in packet['sources']}
for contest in (k,):
    assert date.fromisoformat(contest['date']) >= date(1987, 7, 15)
    assert contest['id'] == ':'.join(('by:township', contest['date'], contest['county'], contest['district']))
    assert sum(c['elected'] for c in contest['candidates']) == contest['seats'] == 1
    assert len({c['name'] for c in contest['candidates']}) == len(contest['candidates'])
    assert all(set(refs) <= ids for refs in contest['fieldEvidence'].values())
    assert contest['turnout']['valid'] is None and contest['turnout']['invalid'] is None
assert all(c['incumbent'] is False and c['name'] != k['officeholderOnPollingDay']['name'] for c in k['candidates'])
assert k['officeholderOnPollingDay']['acting'] and k['officeholderOnPollingDay']['source'] in ids
assert all(c['party'] == '中國國民黨' for c in k['candidates'])
assert {c['partySource'] for c in k['candidates'] if c['number'] > 1} == set(k['fieldEvidence']['challenger_recommendation'])
with (here / 'kinhu-2003-precincts-raw.csv').open(encoding='utf8', newline='') as f:
    rows = list(csv.DictReader(f))
assert len(rows) == len({row['label_as_reported'] for row in rows}) == 10
assert all(r['evidence_id'] in ids and r['disposition'] == 'withhold_precinct_dataset' for r in rows)
assert [c['number'] for c in k['candidates']] == [1, 2, 3]
sums = [sum(int(row[f'candidate_{n}']) for row in rows) for n in (1, 2, 3)]
votes = [c['votes'] for c in k['candidates']]
assert sums == [1667, 1246, 1403] and votes == [1657, 1246, 1403]
assert k['precinctConflict']['difference'] == sums[0] - votes[0] == 10
assert k['arithmeticOnly']['candidateVoteSum'] == sum(votes) == 4306
assert k['arithmeticOnly']['ballotsLessCandidateVoteSum'] == k['turnout']['ballots'] - sum(votes) == 66
assert round(100 * k['turnout']['ballots']/k['turnout']['electorate'], 1) == k['reportedTurnoutPct']
if len(sys.argv) >= 2:
    prod = json.loads(Path(sys.argv[1]).read_text(encoding='utf8'))
    def key(row):
        return (row['office'],row['date'],row['county'].replace('縣','县'),row['district'].replace('鎮','镇'))
    actual = {key(c) for c in prod['contests']}
    assert not actual.intersection(map(key, (k,))), 'Already present on main: re-evaluate incremental packet'
if len(sys.argv) == 3:
    for id_, local_file in {'news-results':'news03.html'}.items():
        ref = next(s for s in packet['sources'] if s['id']==id_)
        assert hashlib.sha256((Path(sys.argv[2]) / local_file).read_bytes()).hexdigest() == ref['sha256']
if len(sys.argv) >= 4:
    for id_, local_file in {'cna-chen-zhqiang-registration':'cna515.html','kmdn-chen-yongcai-registration':'kinmen484.html','kinhu-acting-office':'tenure.html'}.items():
        ref = next(s for s in packet['sources'] if s['id']==id_)
        assert hashlib.sha256((Path(sys.argv[3]) / local_file).read_bytes()).hexdigest() == ref['sha256']
print('PASS: 1 contest, 3 candidates, 10 raw precinct rows, known +10 discrepancy isolated')
