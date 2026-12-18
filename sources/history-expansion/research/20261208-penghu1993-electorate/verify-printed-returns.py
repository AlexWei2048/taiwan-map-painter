"""Read-only check of the newspaper's original units against fixed formal inputs."""
from collections import Counter, defaultdict
from pathlib import Path
from hashlib import sha256
import csv, json, sys
home = Path(__file__).parent
archive = json.loads((home/'original-replay-20261215.json').read_text())
old = json.loads((home/'evidence.json').read_text())
assets = json.loads(Path(sys.argv[1]).read_text())
[x] = [r for r in assets['contests'] if r['id'] == archive['id']]
with (home/'printed-returns-107.csv').open(newline='') as f:
    rows = list(csv.reader(f))[1:]
assert [int(r[0]) for r in rows] == list(range(1,108))
assert len({tuple(r[1:3]) for r in rows}) == archive['distinctPrintedTownLabels']
out = defaultdict(lambda: [0,0])
for _, town, label, a, b in rows:
    assert label and min(int(a),int(b)) >= 0
    out[town][0] += int(a)
    out[town][1] += int(b)
names = list(out)
assert [Counter(r[1] for r in rows)[n] for n in names] == [43,22,15,12,9,6]
assert set(names) == set(t['name'] for t in x['partial_town_results'])
formal = {t['name']:t for t in x['partial_town_results']}
sub = {t['name']:list(t['votesByBallotNumber'].values()) for t in old['townObservations']['printedSubtotals']}
for t in archive['townGazettePrinted']:
    name = t['name']
    assert out[name] == sub[name] == [c['votes'] for c in formal[name]['candidates']]
    assert t['values'] == [formal[name]['turnout'][k] for k in archive['order']]
    assert sum(out[name]) == t['values'][2]
assert [sum(col) for col in zip(*out.values())] == archive['countyVotes'] == [c['votes'] for c in x['candidates']]
assert [sum(t['values'][i] for t in archive['townGazettePrinted']) for i in range(4)] == [64172,41035,40384,651]
p = x['partial_turnout']
assert x['turnout'] is None and p['electorate'] is None
assert [p['countyLevelReview']['electorate'],p['ballots'],p['valid'],p['invalid']] == archive['countyGazettePrinted']
assert p['electorateConflict'] == {'countyAsPrinted':63902,'townSum':64172}
if len(sys.argv)>2:
    for e in archive['evidence']:
        assert sha256((Path(sys.argv[2])/(e['key']+'.jpg')).read_bytes()).hexdigest() == e['sha256']
print('PASS: 107 distinct printed rows, 214 vote observations, 12 town controls, 2 county candidate controls, 270 electorate discrepancy retained')
