"""Audit this handoff: python verify.py [directory containing the three downloaded PDFs]."""
import csv
import hashlib
import json
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
import subprocess
import sys

root = Path(__file__).parent
doc = json.loads((root / 'evidence.json').read_text(encoding='utf8'))
with (root / 'town-profiles.csv').open(encoding='utf8', newline='') as f:
    table = list(csv.DictReader(f))
assert len(table) == len(doc['profiles']) == 3
keys = set()
for row, csvrow in zip(doc['profiles'], table):
    assert all(str(row[k]) == v for k, v in csvrow.items())
    key = (row['county'], row['town'], row['election_date'], row['office'])
    assert key not in keys
    keys.add(key)
    assert row['registered_voters'] >= row['ballots_cast'] == row['valid_votes'] + row['invalid_votes']
    pct = (Decimal(100 * row['ballots_cast']) / row['registered_voters']).quantize(Decimal('.01'), rounding=ROUND_HALF_UP)
    assert pct == Decimal(row['turnout_percent_raw'])
    assert row['candidate_count'] == row['candidate_count_male'] > 1
    assert row['candidate_count_female_raw'] == '-'
if len(sys.argv) > 1:
    for source in doc['sources']:
        f = Path(sys.argv[1]) / source['filename']
        assert hashlib.sha256(f.read_bytes()).hexdigest() == source['sha256']
        if source['source_id'].startswith('beigang'):
            left, right = source['pdf_pages']
            text = subprocess.check_output(['pdftotext', '-layout', '-f', str(left), '-l', str(right), str(f), '-'], text=True)
            p1,p2,*_ = text.split(chr(12))
            assert any(all(s in line for s in ('83/1/29', '33,054')) for line in p1.splitlines())
            assert any(all(s in line for s in ('24,736','24,160','576','蘇晉卿','74.84')) for line in p2.splitlines())
    print('Three source fingerprints and both Beigang editions verified.')
print('Three unique rows; CSV, ballot identities, turnout, candidate counts all match.')
