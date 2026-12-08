"""python verify.py PATH_TO_DOWNLOADED_ORIGINALS ; requires xlrd 2.x."""
import csv, hashlib, json, sys, xlrd
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
p=Path(__file__).parent
d=json.loads((p/'evidence.json').read_text())
for year,s in d['sources'].items():
    f=Path(sys.argv[1])/s['filename']
    assert hashlib.sha256(f.read_bytes()).hexdigest()==s['sha256']
    w=xlrd.open_workbook(f).sheet_by_name(s['table'])
    for r in s['rows']:
        assert w.row_values(r-1)==d['raw_rows'][year][str(r)]
src=d['raw_rows']['114']
raw=src['18']
(x,)=d['profiles']
with (p/'1990-profile.csv').open(newline='') as f:
    assert list(csv.DictReader(f))==[{k:str(v) for k,v in x.items()}]
assert [x[k] for k in ('registered_voters','candidate_count','male_candidates','female_candidates','ballots_cast','valid_votes','invalid_votes')]==raw[2:9]
assert x['ballots_cast']==x['valid_votes']+x['invalid_votes']
def pct(a,b): return (Decimal(int(a)*100)/int(b)).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)
assert pct(raw[6],raw[2])==Decimal(x['turnout_printed'])
assert src['19'][6:9]==src['20'][6:9] and src['19'][12]==src['20'][12]
assert pct(src['19'][6],src['19'][2])==Decimal('59.96')
assert pct(src['20'][6],src['20'][2])==Decimal('59.23')
assert all(d['partial_1994'][f] is None for f in ('ballots_cast','valid_votes','invalid_votes'))
assert src['24'][6]-sum(src['24'][7:9])==11
print('Both XLS fingerprints and rows verified; 1990 reconciles; 1994 duplicated ballots withheld; 2011 discrepancy isolated.')
