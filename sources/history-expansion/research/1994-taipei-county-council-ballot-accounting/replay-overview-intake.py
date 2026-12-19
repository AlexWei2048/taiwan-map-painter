#!/usr/bin/env python3
"""Recheck #159 source fingerprint and propose only genuinely missing keys; no file writes."""
import argparse
import csv
from decimal import Decimal
import hashlib
import json
from pathlib import Path
import runpy
import os

ROOT = Path(__file__).resolve().parent
def require(ok, detail):
    if not ok:
        raise SystemExit(detail)
def digest(data):
    return hashlib.sha256(data).hexdigest()

p = argparse.ArgumentParser(description=__doc__)
p.add_argument('formal_root', type=Path)
p.add_argument('--scope-originals', type=Path, help='Optional directory containing the seven unmodified [article_id].pdf files')
args = p.parse_args()
require(__debug__, 'Do not run with Python -O: the existing replay uses asserts.')
proposal = json.loads((ROOT/'issued-not-cast-candidate.json').read_bytes())
sources = json.loads((ROOT/'source-manifest.json').read_bytes())['sources']
raw = (ROOT/'raw/16569.pdf').read_bytes()
require(raw.startswith(b'%PDF-') and digest(raw) == sources[0]['sha256'], 'Original overview fingerprint mismatch')
scope_checked = 0
if args.scope_originals:
    for row in sources[1:]:
        raw = (args.scope_originals/f"{row['article_id']}.pdf").read_bytes()
        require(raw.startswith(b'%PDF-') and digest(raw) == row['sha256'], f"Scope source mismatch: {row['article_id']}")
        scope_checked += 1
os.chdir(args.formal_root.resolve())
formal = json.loads(Path(proposal['target']).read_bytes())
districts = [(i, row) for i, row in enumerate(formal['districts']) if row['county']=='臺北縣']
with (ROOT/'official-overview.csv').open(encoding='utf-8',newline='') as f:
    total,*local = csv.DictReader(f)
expected = [1,16,0,4,0,3,1,3,1,2,0,0]
require([int(x['issued_not_cast']) for x in local] == expected and int(total['issued_not_cast']) == sum(expected)==31, 'District transcription differs')
require(len(districts) == len(proposal['rows']) == 12, '12 original Taipei County districts required')
missing=[]; adopted=[]
for x, pr, (i, row) in zip(local, proposal['rows'], districts, strict=True):
    sel=pr['selector']; n=int(x['district_number']); v=int(x['issued_not_cast'])
    require((row['number'],row['electorate'],sel['date'],sel['county'],sel['district'],pr['proposed']) ==
            (n,sel['electorate'],'1994-01-29','臺北縣',n,v) and
            set(row['scope'].split('、')) == set(sel['scopeAsPrinted'].split('、')),f'District mismatch: {n}')
    pointer=f"/districts/{i}/issued_not_cast"
    if 'issued_not_cast' not in row:
        missing.append({'file':proposal['target'],'pointer':pointer,'operation':'add_if_key_absent','value':v,
                        'evidenceId':'TPCEC-16569','district':n})
    else:
        got=row['issued_not_cast']
        require(type(got) is int and got == v, f'Existing value differs or is null: {n}: {got!r}')
        adopted.append(n)
runpy.run_path(str(ROOT/'verify.py'))
require((Decimal(total['registered_voters'])*100/Decimal(total['population_as_printed'])).quantize(Decimal('.01')) == Decimal('62.86')
        and total['registered_rate_pct_as_printed'] == '62.53', 'Printed percentage conflict has changed')
print(json.dumps({'missingCandidateRows':missing,'adoptedDistricts':adopted,'checkedCoreCells':48,
                  'countyAggregateNotCandidate':31,'scopeOriginalsChecked':scope_checked},ensure_ascii=False,sort_keys=True))
