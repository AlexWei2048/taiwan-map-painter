"""Validate from repo root against the existing secondary staging, without mutating it."""
import json
from pathlib import Path

def read(path):
    return json.loads(Path(path).read_text())

e = read(Path(__file__).with_name('evidence.json'))
s = read('sources/history-expansion/legislative-1989-secondary-staging.json')
d = {x['district']: x for x in s['contests']}
a = e['statutory_seats']
regions = a['regional_province_and_city_groups']
regional = [x for x in d.values() if x['electorate'] == 'regional']
for region, seats in regions.items():
    assert sum(x['sourceSeats'] for x in regional if x['district'].startswith(region)) == seats
for district, seats in (a['direct_minority'] | a['occupational_not_geographic']).items():
    assert d[district]['sourceSeats'] == seats
assert sum(regions.values()) == 79
assert sum(a['occupational_not_geographic'].values()) == 18
assert sum(regions.values()) + sum(a['direct_minority'].values()) + sum(a['occupational_not_geographic'].values()) == a['direct_ballot_seats'] == 101
assert a['direct_ballot_seats'] + a['overseas_separate_selection'] == a['this_cycle_total'] == 130
def art10(n):
    return 0 if n < 5 else max(1, n//10)
q = e['women_reserved_quota']
assert {k: art10(v) for k, v in regions.items()} == q['law_province_city_group_totals']
assert sum(q['contemporary_transcription_application'].values()) == q['transcription_total'] == 9
seen = set()
for t in e['taipei_historical_scope_and_winners']:
    c = d[t['district']]
    assert c['sourceSeats'] == t['seats'] == len(t['winners_as_listed'])
    assert set(t['winners_as_listed']) == {x['name'] for x in c['candidates'] if x['elected_as_listed']}
    assert not seen.intersection(t['historic_admin_districts'])
    seen.update(t['historic_admin_districts'])
assert len(seen) == 16
f = e['fujian_regional_single_shared_constituency']
c = d[f['district']]
assert c['sourceSeats'] == f['seats'] == 1
assert c['county'].split('、') == f['legal_scope_historical_counties']
assert [(x['name'], x['votes'], x['incumbent']) for x in c['candidates'] if x['elected_as_listed']] == [(f['winner'], f['whole_constituency_votes'], None)]
assert f['incumbent_at_election'] is True
print('PASS: 12 statutory seat rows compared, 2 Taipei scopes/12 winners, 1 shared Fujian district, and quota arithmetic')
