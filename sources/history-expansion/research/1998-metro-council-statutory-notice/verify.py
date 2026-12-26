"""Validate historical council district crosswalks and statutory quota evidence without editing assets."""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('--source-dir', type=Path)
args = parser.parse_args()
here = Path(__file__).resolve().parent
root = here.parents[3]
read = lambda path: json.loads(path.read_text())
e = read(here / 'evidence.json')
if args.source_dir:
    for src in e['sources']:
        assert hashlib.sha256((args.source_dir / src['file']).read_bytes()).hexdigest() == src['sha256'], src['file']

c98 = {r['contest_id']:r for r in read(root / 'assets/history-local-1998.json')['contests']}
c94 = {r['contest_id']:r for r in read(root / 'assets/history-local-1994.json')['contests']}
council = {r['contestId']:r for r in e['council']}
assert len(council)==13
assert Counter(r['city'] for r in council.values()) == {'台北市':7, '高雄市':6}
for key, r in council.items():
    actual = c98[key]
    assert r['seats']==actual['seats'] and actual['election_date']==e['pollDate'],key
    quota = r['womenReservedSeatsPrinted']
    if r['electorate']=='regional':
        rule = e['councilRules'][r['city']]
        assert set(r['scopeNames'])==set(actual['scope_names']), key
        assert r['seats']>=rule['minSeats']
        expected = max(1, r['seats']//7) if r['city']=='高雄市' else 1
        assert quota==expected
        assert actual['reserved_seats'] in (None, quota),key
    else:
        assert r['seats']==1 and quota is None and r['womenQuotaApplicability']=='not_applicable_below_five_seats'
        all_scopes = {n for c in council.values() if c['city']==r['city'] and c['electorate']=='regional' for n in c['scopeNames']}
        assert all_scopes==set(actual['scope_names'])
for r in e['mayors']:
    c=c98[r['contestId']]
    assert r['seats']==c['seats']==1 and c['election_date']==e['pollDate']
    assert r['scopeKind']=='whole_historical_city' and c['county_name']==r['city']
assert sum(r['seats'] for r in council.values()) == 96
assert sum(r['womenReservedSeatsPrinted'] or 0 for r in council.values())==11
scopes=[(r['city'],n) for r in council.values() for n in r.get('scopeNames',[])]
assert len(scopes)==len(set(scopes))==23
for r in e['crosswalk']:
    prefix=f"council:{r['city']}:regional:第"
    new=set(c98[f"1998-{prefix}{r['to1998District']}选举区"]['scope_names'])
    previous={n for i in r['from1994Districts'] for n in c94[f'1994-{prefix}{i}选举区']['scope_names']}
    assert previous==new,r
assert [(r['from1994Districts'],r['to1998District']) for r in e['crosswalk'] if len(r['from1994Districts'])>1]==[([4,5],4)]
print('13 council contests / 96 seats, 23 territory-to-contest relations, 11 explicit quotas, two mayoral contests, 1994–1998 scope crosswalk validated.')
