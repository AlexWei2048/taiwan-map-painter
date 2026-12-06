"""Run at repository root: python path/to/verify.py [official PDF] [PR 229 candidate evidence JSON]."""
import csv
import hashlib
import json
import sys
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

FIELDS = {'valid':'valid_votes','invalid':'invalid_votes','cast':'ballots_cast','registered':'registered_voters'}
COLUMNS = ('valid','invalid','cast','unreturned','issued','unused','registered')
DISTRICTS = {n: ('regional', size, count) for n,(size,count) in enumerate([(7,9),(9,5),(9,6),(13,2),(10,4),(6,3),(14,1),(8,3),(18,1),(15,2),(13,2)],1)}
if len(sys.argv) > 1:
    assert hashlib.file_digest(open(sys.argv[1],'rb'),'sha256').hexdigest() == '9bffd6dd71153678bb9667466f1b4ba92375ffa7888de666e29195c92057e928'

def index(path):
    return {x['contest_id']:x for x in json.loads(Path(path).read_text())['contests']}

def key_index(rows, key):
    out = {key(x):x for x in rows}
    assert len(out) == len(rows)
    return out

profiles = index('sources/history-council-town-profiles-2010.json')
votes = index('assets/history-council-town-2010.json')
groups = defaultdict(list)
for r in csv.DictReader(Path(__file__).with_name('official.tsv').open(),delimiter='\t'):
    n = int(r['district'])
    assert 905 <= int(r["page"]) <= 951
    assert len(v := list(map(int,r['votes'].split(',')))) == DISTRICTS[n][1]
    stats = [int(r[k]) for k in COLUMNS]
    valid, invalid, cast, unreturned, issued, unused, registered = stats
    assert min(v+stats) >= 0
    assert sum(v) == valid and valid + invalid == cast and cast + unreturned == issued and issued + unused == registered, r
    assert (Decimal(100*cast)/registered).quantize(Decimal('.01'),rounding=ROUND_HALF_UP) == Decimal(r['turnout_pct']), r
    groups[n].append((r['town_official'],v+stats))
assert set(groups) == set(DISTRICTS)
for n,(kind,size,count) in DISTRICTS.items():
    key = f'2010-council:高雄市:{kind}:第{n}选举区'
    rows = dict(groups[n])
    assert len(rows) == len(groups[n]) == count
    p = key_index(profiles[key]['town_profiles'],lambda r:r['official_town'])
    vv = key_index(votes[key]['rows'],lambda r:(r['town_official'],int(r['ballot_number'])))
    assert set(rows) == set(p), (n, set(rows)^set(p))
    for town, values in rows.items():
        for (k, field) in FIELDS.items():
            assert values[size+COLUMNS.index(k)] == p[town][field], (town,k,p[town],values)
        for number, v in enumerate(values[:size],1):
            hit = vv.pop((town,number))
            assert (v == hit['votes']), (n,town,number,v,hit)
    assert not vv, (n,vv)
    print(f'D{n}: {count} town profiles; {size*count} candidate cells')

# Independently printed candidate district totals, optional until PR #229 is merged.
source229 = Path('sources/history-expansion/research/2010-kaohsiung-council-candidate-returns/evidence.json')
if len(sys.argv) > 2:
    source229 = Path(sys.argv[2])
if source229.is_file():
    expected = {}
    for r in json.loads(source229.read_text())['candidates']:
        if r['district'] in DISTRICTS:
            k = (r['district'],r['ballot_number'])
            assert k not in expected
            expected[k] = r['votes']
    observed = {(n,i):sum(col) for n,rs in groups.items() for i,col in enumerate(zip(*(x[1] for x in rs)),1) if i<=DISTRICTS[n][1]}
    assert observed == expected, {k:(v,expected.get(k)) for k,v in observed.items() if v!=expected.get(k)}
    print(f'{len(observed)} district candidate totals match the separately printed district tables')
all_rows = [r for rs in groups.values() for _,r in rs]
sums = [sum(r[-len(COLUMNS)+i] for r in all_rows) for i in range(len(COLUMNS))]
assert sums[2] == 1553509 and sums[6] == 2138910  # Workbook PDF page 42, regional ballot only.
print(dict(zip(COLUMNS,sums)))
