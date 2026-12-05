"""Validate keyed incumbent evidence against the project baseline and archived NCCU original."""
import csv
import hashlib
import html
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = next(x for x in HERE.parents if (x / 'history-assembly-1996.js').exists())
META = json.loads((HERE / 'evidence.json').read_text())
baseline = json.loads((ROOT / META['baseline']).read_text())
districts = {d['code']: d for d in baseline['districts'] if d['county'] == '臺北市'}
assert baseline['date'] == META['polling_date'] == '1996-03-23'
assert len(districts) == 3 and sum(len(d['candidates']) for d in districts.values()) == 50
raw = Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(raw).hexdigest() == META['sources']['nccu']['sha256']
cells = [[html.unescape(re.sub('<[^>]*>', '', c)).strip()
          for c in re.findall(r'<td\b[^>]*>(.*?)</td>', t, re.I | re.S)]
         for t in re.findall(r'<tr\b[^>]*>(.*?)</tr>', raw.decode('utf-8-sig'), re.I | re.S)]
assert cells[0][9] == '是否現任'
nccu = {(r[0], int(r[2])): r for r in [cells[0][10:]] + cells[1:]}
for d in districts.values():
    for c in d["candidates"]:
        n = nccu[d["district"], c["number"]]
        assert (c["name"], c["votes"], c["elected"]) == (n[1], int(n[6]), n[8] == "Y")
observed = set()
proposals = set()
for row in META['records']:
    d = districts[row['district_code']]
    number = row['ballot_number']
    c = next(x for x in d['candidates'] if x['number'] == number)
    n = nccu[d['district'], number]
    assert c['name'] == row['candidate_name'] == n[1]
    assert c['votes'] == int(n[6]) and c['elected'] == (n[8] == 'Y')
    assert c['incumbent'] is row['baseline_incumbent'] and n[-1] == row['nccu_incumbent_raw']
    key = (d['code'], number)
    assert key not in observed
    observed.add(key)
    assert all(src in META['sources'] for src in row['source_keys'])
    if row['proposed_incumbent'] is True:
        assert (not c['incumbent']) and n[-1] == 'Y'
        proposals.add(key)
    else:
        assert row['proposed_incumbent'] is None
conflicts = {(d['code'], c['number']) for d in districts.values() for c in d['candidates']
             if c['incumbent'] != (nccu[d['district'], c['number']][-1] == 'Y')}
assert len(conflicts) == 9 and len(conflicts - proposals) == 6
assert len(proposals) == 3 and observed - conflicts == {('01|000|02', 10)}
with (HERE / 'review.csv').open(encoding='utf-8', newline='') as f:
    rows = list(csv.DictReader(f))
    assert [(r['district_code'], int(r['ballot_number']), r['candidate_name'], r['status']) for r in rows] == [
        (r['district_code'], r['ballot_number'], r['candidate_name'], r['status']) for r in META['records']]
if len(sys.argv) == 5:
    for i, p in enumerate(sys.argv[2:], 1):
        assert hashlib.sha256(Path(p).read_bytes()).hexdigest() == META['sources'][f'bulletin_d{i}']['sha256']
print('50 baseline/NCCU join keys; 9 conflicting flags; 3 proposals, 6 held, 1 additional corroboration')
