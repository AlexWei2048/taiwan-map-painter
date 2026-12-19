"""Verify extract counts and arithmetic; source identity with --scan-dir is optional."""
import argparse
import csv
import hashlib
import json
from pathlib import Path

here = Path(__file__).resolve().parent
root = next(p for p in here.parents if (p / 'docs/election-data-standard.md').exists())
parser = argparse.ArgumentParser()
parser.add_argument('--scan-dir', type=Path)
args = parser.parse_args()
meta = json.loads((here / 'evidence.json').read_text())
base = {o: json.loads((root / p).read_text()) for o, p in meta['baseline_paths'].items()}
cols = ('mayor_1', 'legislative_1', 'legislative_2', 'provincial_1', 'provincial_2')
mayor = next(x for x in base['mayor']['elections'] if x['date'] == '1989-12-02')
with (here / 'precinct-evidence.csv').open(encoding='utf-8', newline='') as f:
    rows = list(csv.DictReader(f))
assert [int(x['printed_precinct_number']) for x in rows] == list(range(79, 106))
with (here / 'town-aggregates.csv').open(encoding='utf-8', newline='') as f:
    tab = list(csv.DictReader(f))
for record, s in zip(meta['town_aggregates'], tab, strict=True):
    sub = [r for r in rows if r['town'] == s['town'] == record['town']]
    assert len(sub) == record['precincts'] == int(s['precincts'])
    assert [int(x['printed_precinct_number']) for x in sub] == list(range(int(s['first_precinct']), int(s['last_precinct']) + 1))
    assert all(r[c].isdigit() for r in sub for c in cols)
    for c in cols:
        assert sum(int(r[c]) for r in sub) == int(s[c]) == record['candidates'][c]
    nominee = next(t for t in mayor['towns'] if t['name'] == record['town'])
    assert record['candidates']['mayor_1'] == nominee['stats_as_printed']['valid_votes']
assert len(tab) == 3 and meta['counts']['new_candidate_precinct_cells'] == 4 * len(rows)
for record in meta['county_comparison']:
    office = record['office']
    if office == 'mayor':
        c = next(x for x in mayor['candidates'] if x['number'] == record['number'])
        assert (c['name'], c['county_votes']) == (record['name'], record['baseline_county_votes'])
    else:
        d = next(x for x in base[office]['contests'] if x['county'] == meta['county'] and x['electorate'] == 'regional')
        c = next(x for x in d['candidates'] if x['number'] == record['number'])
        assert (c['name'], c['votes']) == (record['name'], record['baseline_county_votes'])
prov = [c for c in meta['county_comparison'] if c['office'] == 'provincial-council']
assert sum(r['baseline_county_votes'] for r in prov) == 39005
assert sum(r['reported_county_votes'] for r in prov) == 38995
if args.scan_dir:
    for k, f in dict(results_magazine='20.jpg', results_press='pb07.jpg', results_press_news='pb02.jpg',
                     provincial_profiles='b12.jpg', mayor_profile='b13.jpg', provincial_candidate_roster='b11.jpg',
                     editorial_gender='b15.jpg', winner_profile_conflict='15.jpg').items():
        assert hashlib.sha256((args.scan_dir / f).read_bytes()).hexdigest() == meta['sources'][k]['sha256']
print('27 precincts, 108 research cells, 12 town results; 3 mayor cross-checks and county vote discrepancy preserved')
