"""Compare the 1998 CEC statutory notice with the actual versioned archive."""
import argparse
from collections import Counter, defaultdict
import hashlib
import json
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('--notice-pdf', type=Path)
parser.add_argument('--minutes-pdf', type=Path)
args = parser.parse_args()
folder = Path(__file__).resolve().parent
root = folder.parents[3]
source = json.loads((folder / 'statutory-notice.json').read_text())
for path, expected in [(args.notice_pdf, source['notice']['sha256']),
                       (args.minutes_pdf, source['corroboration']['sha256'])]:
    if path:
        assert hashlib.sha256(path.read_bytes()).hexdigest() == expected, path

official = json.loads((root / 'assets/history-legislative-1998.json').read_text())
regional = {r['district_key']: r for r in source['regional_contests']}
direct = {r['district_name']: r for r in official['contests'] if r['electorate'] == 'regional'}
assert set(regional) == set(direct) and len(regional) == 29
assert {k: r['seats'] for k, r in regional.items()} == {k: r['seats'] for k, r in direct.items()}
assert sum(r['seats'] for r in regional.values()) == 168

towns = defaultdict(set)
for row in official['rows']:
    if row['electorate'] == 'regional' and row['level'] == 'town':
        towns[row['district']].add(row['town'])
enumerated = [r for r in regional.values() if r['scope_kind'] == 'enumerated_towns']
assert len(enumerated) == 7
for row in enumerated:
    assert towns[row['district_key']] == set(row['scope_names']), (row['district_key'], towns[row['district_key']] ^ set(row['scope_names']))
assert sum(len(r['scope_names']) for r in enumerated) == 52
assert sum(len(r['scope_names']) for r in enumerated if r['prior_scope_evidence_pr'] is None) == 41

quotas = source['regional_quota_groups']
assert len(quotas) == 25
assert Counter(d for g in quotas for d in g['district_keys']) == Counter(regional.keys())
for quota in quotas:
    n = sum(regional[k]['seats'] for k in quota['district_keys'])
    assert n == quota['group_seats']
    assert quota['women_reserved_seats_printed'] == (None if n < 5 else max(1, n // 10))
assert {r['group_key']: r['women_reserved_seats_printed'] for r in quotas if r['group_is_shared']} == {'台北市':2, '高雄市':1, '台北县':2}
counted = [r['women_reserved_seats_printed'] for r in quotas if r['women_reserved_seats_printed'] is not None]
assert (len(counted), sum(counted)) == (12, 14)

extra = {r['electorate']: r['seats'] for r in source['nonregional']}
assert extra == {'plains':4, 'mountain':4, 'overseas':8, 'national':41}
assert sum(extra.values()) + 168 == 225
for c in official['contests']:
    if c['electorate'] in ('plains', 'mountain'):
        assert c['seats'] == extra[c['electorate']]
print('29 regional contests / 168 seats; 52 scope links (41 beyond PR #208); 12 printed regional women quotas totaling 14; 225 seats across all legal categories.')
