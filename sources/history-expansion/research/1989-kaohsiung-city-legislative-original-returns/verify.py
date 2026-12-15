import csv
import hashlib
import io
import json
import sys
import zipfile
from pathlib import Path

here = Path(__file__).resolve().parent
repo = here.parents[3]
evidence = json.loads((here / 'evidence.json').read_text(encoding='utf-8'))
if len(sys.argv) > 1:
    archive = Path(sys.argv[1]).read_bytes()
    source = evidence['source']
    assert hashlib.sha256(archive).hexdigest() == source['archiveSha256']
    with zipfile.ZipFile(io.BytesIO(archive)) as zf:
        members = [m for m in zf.namelist() if m.rsplit('/', 1)[-1].startswith(source['pdfMemberBasenamePrefix'])]
        assert len(members) == 1
        assert hashlib.sha256(zf.read(members[0])).hexdigest() == source['pdfSha256']

def read_csv(name):
    with (here / name).open(encoding='utf-8', newline='') as fp:
        return list(csv.DictReader(fp))

meta = evidence['verification']
staging = json.loads((repo / meta['regional']['staging']).read_text(encoding='utf-8'))
districts = {i: next(c for c in staging['contests'] if c['district'] == f'高雄市第{word}選舉區') for i, word in [(1,'一'),(2,'二')]}
turnout = {r['ballot']: r for r in read_csv('turnout.csv')}
results = read_csv('regional-results.csv')
core = ['registered_voters','ballots_cast','valid_votes','invalid_votes']
assert len(results) == 24 and len(turnout) == 11
counts = {}
for district, contest in districts.items():
    rows = [r for r in results if int(r['district']) == district]
    observed = [(int(r['number']),r['name'],int(r['votes']),r['elected']=='true') for r in rows]
    expected = [(c['number'],c['name'],c['votes'],c['elected_as_listed']) for c in contest['candidates']]
    assert all(r['elected'] in ('true', 'false') for r in rows)
    assert sorted(observed) == sorted(expected)
    s = turnout[f'regional_d{district}']
    assert all(int(s[k]) == contest['statistics'][k] for k in core)
    assert len(rows) == int(s['candidates_total'])
    assert sum(r[2] for r in observed) == int(s['valid_votes'])
    counts[district] = sum(r[3] for r in observed)
    assert counts[district] == int(s['elected_total']) == contest['sourceSeats']
assert sum(counts.values()) == meta['regional']['winnerRowsMatched']
for r in turnout.values():
    registered, cast, valid, invalid = [int(r[k]) for k in core]
    assert registered >= cast + int(r['issued_not_cast'])
    assert cast == valid + invalid
    assert f'{100*cast/registered:.2f}' == r['turnout_pct_as_printed']
    assert int(r['candidates_total']) == int(r['candidates_male']) + int(r['candidates_female'])
    if r['elected_total']:
        assert int(r['elected_total']) == int(r['elected_male']) + int(r['elected_female'])
    else:
        assert r['elected_male'] == r['elected_female'] == ''
for key in core + ['issued_not_cast','candidates_total','candidates_male','candidates_female','elected_total','elected_male','elected_female']:
    assert sum(int(turnout[f'regional_d{i}'][key]) for i in [1,2]) == int(turnout['regional_total'][key])
assert (len(turnout)-3) * len(core) == meta['localOnlyTurnout']['newLocalCoreFields']
print('PASS: 24 candidate rows, 8 winners, 2 district reconciliations, 11 turnout rows')
