"""Run with the folder containing the downloaded source PDFs, optionally."""
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
import csv
import hashlib
import json
import sys

root = Path(__file__).parent
doc = json.loads((root / 'evidence.json').read_text(encoding='utf8'))
with (root / 'profiles.csv').open(encoding='utf8', newline='') as f:
    export = list(csv.DictReader(f))
assert len(doc['profiles']) == len(export) == 2
sources = {s['id']: s for s in doc['sources']}
keys = set()
for row, csvrow in zip(doc['profiles'], export):
    assert csvrow == {k: str(v) for k, v in row.items()}
    assert row['source_id'] in sources
    key = row['county'], row['town'], row['date']
    assert key not in keys
    keys.add(key)
    assert row['registered_voters'] >= row['ballots_cast'] == row['valid_votes'] + row['invalid_votes']
    rate = Decimal(row['ballots_cast'] * 100) / row['registered_voters']
    assert rate.quantize(Decimal('.01'), rounding=ROUND_HALF_UP) == Decimal(row['turnout_percent_printed'])
    assert row['candidate_count'] == row['candidate_count_male'] == 3
for row in doc['winner_evidence_only_1990']:
    assert row['winner'] and row['source_id'] in sources
    assert all(row[f] is None for f in ('registered_voters','ballots_cast','valid_votes','invalid_votes'))
if len(sys.argv) > 1:
    for sid,s in sources.items():
        f = Path(sys.argv[1]) / (sid + '.pdf')
        assert hashlib.sha256(f.read_bytes()).hexdigest() == s['sha256']
    print('Both PDF fingerprints verified.')
print('Two ballot profiles reconcile, two 1990 winner-only rows preserve all null statistics.')
