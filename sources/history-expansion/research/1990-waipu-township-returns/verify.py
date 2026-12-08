#!/usr/bin/env python3
"""Check the scoped transcription and arithmetic."""
import csv
import hashlib
import json
from pathlib import Path
from decimal import Decimal

here = Path(__file__).resolve().parent
evidence = json.loads((here / 'evidence.json').read_text(encoding='utf-8'))
raw = (here / 'rows.csv').read_bytes()
assert hashlib.sha256(raw).hexdigest() == evidence['source']['transcriptionSha256']
with (here / 'rows.csv').open(encoding='utf-8', newline='') as f:
    rows = list(csv.DictReader(f))
assert len(rows) == 1
a = rows[0]
assert (a['election_date'], a['office'], a['county_official'], a['town_official'], a['term']) == ('1990-01-20', 'township', '臺中縣', '外埔鄉', '11')
n, cast, valid, invalid, count, votes = [int(a[k]) for k in ('registered_voters', 'ballots_cast', 'valid_votes', 'invalid_votes', 'candidate_count', 'elected_votes')]
assert 0 < votes <= valid <= cast <= n and cast == valid + invalid
assert count == 2 and votes * 2 > valid and a['elected_name_official'] == '姚應龍'
calculated = (Decimal(cast) * 100 / n).quantize(Decimal('.01'))
assert calculated == Decimal(a['turnout_calculated_pct']) and calculated != Decimal(a['turnout_reported_pct'])
assert evidence['source']['pdfSha256'] is None
print(f'1 town, 4 ballot accounting values, 1 winner vote total: {calculated}% calculated; source prints {a["turnout_reported_pct"]}%.')
