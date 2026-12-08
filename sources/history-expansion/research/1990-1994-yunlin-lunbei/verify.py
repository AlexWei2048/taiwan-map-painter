"""Verify the transcription accounting, optionally against original PDF fingerprints."""
from pathlib import Path
from decimal import Decimal, ROUND_HALF_UP
import hashlib, csv, json, sys
root = Path(__file__).parent
doc = json.loads((root / 'evidence.json').read_text(encoding='utf8'))
(p,) = doc['profiles']
with (root / 'profile.csv').open(encoding='utf8', newline='') as f:
    assert list(csv.DictReader(f)) == [{k: str(v) for k,v in p.items()}]
assert p['registered_voters'] >= p['ballots_cast'] == p['valid_votes'] + p['invalid_votes']
pct = (Decimal(100 * p['ballots_cast']) / p['registered_voters']).quantize(Decimal('.01'), rounding=ROUND_HALF_UP)
assert pct == Decimal(p['turnout_printed'])
assert p['candidates'] == p['male_candidates'] == 3
(old,) = doc['other_evidence']
assert all(old[k] is None for k in ('registered_voters','ballots_cast','valid_votes','invalid_votes'))
if len(sys.argv) > 1:
    for src in doc['sources']:
        f = Path(sys.argv[1]) / src['file']
        assert hashlib.sha256(f.read_bytes()).hexdigest() == src['sha256']
    print('Original PDF checksums match both editions.')
print('CSV matches JSON; 1994 turnout and ballot identities pass; 1990 unknown totals remain null.')
