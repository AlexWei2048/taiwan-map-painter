"""Read-only check. Usage: python verify-partial-incumbency.py <main checkout> <tenure.html> <original newspaper JPEG>."""
import hashlib
import json
from datetime import date
from html.parser import HTMLParser
from pathlib import Path
import sys

root, office_file, reported_file = map(Path, sys.argv[1:])
d = Path(__file__).resolve().parent
pkg = json.loads((d / 'partial-incumbency-review.json').read_text())
reported = json.loads((d / 'evidence.json').read_text())
def verify_hash(path, source):
    data = path.read_bytes()
    assert hashlib.sha256(data).hexdigest() == pkg['sources'][source]['sha256'], path
    return data
office = verify_hash(office_file, 'officeTenure')
verify_hash(reported_file, 'candidateAnchor')

class TableRows(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_row, self.cells, self.rows = False, [], []
    def handle_starttag(self, tag, attrs):
        if tag == 'tr': self.in_row, self.cells = True, []
    def handle_endtag(self, tag):
        if tag == 'tr' and self.in_row: self.rows.append(' '.join(self.cells)); self.in_row = False
    def handle_data(self, data):
        if self.in_row and data.strip(): self.cells.append(data.strip())
table = TableRows()
table.feed(office.decode('utf-8'))
strings = [' '.join(s for s in r if s) for r in pkg['sources']['officeTenure']['rawRows']]
positions = []
for x in strings:
    ix, = [i for i, s in enumerate(table.rows) if x in s]
    positions.append(ix)
assert positions == [positions[0], positions[0]-1, positions[0]-2]  # site lists newest first
def roc(s):
    y,m,d = map(int,s.split('.'))
    return date(y+1911,m,d)
former, acting, elected = pkg['sources']['officeTenure']['rawRows']
previous_end = roc(former[1].split('-')[1])
acting_start, acting_end = map(roc,acting[1].split('-'))
next_start = roc(elected[1].split('-')[0])
day = date.fromisoformat(pkg['electionDate'])
assert previous_end < acting_start <= day <= acting_end < next_start
assert [acting_start.isoformat(),acting_end.isoformat()] == pkg['sources']['officeTenure']['actingInterval']

doc = json.loads((root / 'assets/history-by-elections.json').read_text())
index, contest = next((i,c) for i,c in enumerate(doc['contests']) if c['id']==pkg['contestId'])
assert contest['date']==pkg['electionDate'] and contest['office']==pkg['office']
assert contest['status']=='catalog-only' and contest['candidates'] is None and contest['turnout'] is None
assert contest['partial_candidate_returns']['rosterComplete'] is False
assert all(contest['partial_turnout'][k] is None for k in ('valid','invalid'))
source_rows = reported['candidateReturns']['rows']
rows = contest['partial_candidate_returns']['rows']
assert len(rows)==len(source_rows)==5
assert len(pkg['targets'])==len({t['name'] for t in pkg['targets']})==3
assert all(r['name']!=acting[0] for r in source_rows)
for t in pkg['targets']:
    n,r = next((i,r) for i,r in enumerate(rows) if r['name']==t['name'])
    src, = [r for r in source_rows if r['name']==t['name']]
    assert t['pointer']==f'/contests/{index}/partial_candidate_returns/rows/{n}/incumbent'
    assert r['votes']==src['votes']==t['reportedVotesAnchor']
    assert r['name'] not in {former[0],acting[0],elected[0]}
    assert 'incumbent' in r and r['incumbent'] is t['expected'] is None and t['value'] is False
assert [r['incumbent'] for r in rows if r['name'] not in {t['name'] for t in pkg['targets']}] == [False, False]
print('3 exact null-to-false candidates verified; existing 2 non-incumbents, official results and turnout untouched.')
