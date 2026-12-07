#!/usr/bin/env python3
"""Validate research rows against repo and (optionally) captured party notices."""
import csv
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys

here = Path(__file__).parent
data = {c['id']: c for c in json.loads(Path('assets/history-by-elections.json').read_text())['contests']}
queue = {r['taskId'] for r in json.loads(Path('reports/by-election-backfill-queue.json').read_text())['records']}
evidence = json.loads((here/'other-evidence.json').read_text())
with (here/'kaohsiung-candidate-numbers.csv').open() as f:
    numbers = list(csv.DictReader(f))

def candidate(contest, name):
    values = [r for r in contest['partial_candidate_returns']['rows'] if r['name'] == name]
    assert len(values) == 1, (contest['id'], name)
    return values[0]

assert len(numbers) == 4
assert len({(r['contestId'], r['number']) for r in numbers}) == len(numbers)
for r in numbers:
    c = data[r['contestId']]
    assert r['contestId']+'#tickets' in queue
    existing = candidate(c, r['name'])
    assert existing['party'] == r['nominationParty'] and existing['elected'] is False
    assert existing['number'] in (None, int(r['number']))
    assert all(place+'區' in c['source_notes'] for place in r['administrativeAreasInSource'].split('、'))
    assert all(other['number'] != int(r['number']) for other in c['partial_candidate_returns']['rows'] if other is not existing)
    assert r['sourceKey'] in evidence['sources']

for e in evidence['findings']:
    c = data[e['contestId']]
    assert e['taskId'] in queue
    if 'scheduledSeats' in e:
        assert e['scheduledSeats'] == c['scheduledSeats'] == 4 and e['supersededScheduledSeats'] == 3
    if 'currentParty' in e:
        assert candidate(c,e['name'])['party'] == e['currentParty'] != e['contradictingMetadataParty']
    for r in e.get('candidates',[]):
        old = candidate(c,r['name'])
        assert old['gender'] in (None,r['gender']) and old['elected'] is False
        assert r['sourceKey'] in evidence['sources']

class Rows(HTMLParser):
    def __init__(self):
        super().__init__()
        self.rows = []
        self.row = self.cell = None
    def handle_starttag(self,tag,attrs):
        if tag=='tr': self.row = []
        if tag=='td' and self.row is not None: self.cell = []
    def handle_data(self,text):
        if self.cell is not None: self.cell.append(text)
    def handle_endtag(self,tag):
        if tag=='td' and self.cell is not None:
            self.row.append(''.join(self.cell).strip())
            self.cell = None
        if tag=='tr' and self.row is not None:
            self.rows.append(self.row)
            self.row = None

def table(path):
    parser = Rows()
    parser.feed(Path(path).read_text(encoding='utf-8-sig'))
    return parser.rows
if len(sys.argv)>1:
    final, preliminary = [table(p) for p in sys.argv[1:3]]
    keys = '二三四五'
    actual = [row[:3] for row in final if len(row)>=3 and re.fullmatch(r'第[二三四五]選區\(.+\)',row[0]) and re.fullmatch(r'\d+號',row[1])]
    expected = [[f"第{k}選區({r['administrativeAreasInSource']})",r['number']+'號',r['name']] for k,r in zip(keys,numbers)]
    assert actual == expected
    assert [row[:2] for row in preliminary if len(row)>=2 and re.fullmatch(r'第[二三四五]選區\(.+\)',row[0])] == [[a,c] for a,_,c in expected]
print('4 historical candidate numbers, 4 party/geography comparisons, 2 gender cells, 1 party adjudication, 1 seat amendment checked.')
