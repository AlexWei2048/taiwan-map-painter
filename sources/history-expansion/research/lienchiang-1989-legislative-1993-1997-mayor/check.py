"""Run from repository root: python3 sources/history-expansion/research/lienchiang-1989-legislative-1993-1997-mayor/check.py"""
import json
from pathlib import Path
from collections import Counter
def read(path):
    return json.loads(Path(path).read_text())
e = read(Path(__file__).with_name("evidence.json"))
r = e['regional_legislative_1989']
assert r['county_seats'] is None
staging=read('sources/history-expansion/legislative-1989-secondary-staging.json')
shared=next(x for x in staging['contests'] if x['district']=='福建省選舉區')
for c,whole in zip(r['candidates'],shared['candidates'],strict=True):
    assert (c['number'],c['name'])==(whole['number'],whole['name'])
    assert sum(c['town_votes'].values())==c['county_votes'] < whole['votes']
s=r['county_wide_statistics']
assert s['registered_voters'] >= s['ballots_cast'] == s['valid_votes'] + s['invalid_votes']
assert sum(c['county_votes'] for c in r['candidates'])==s['valid_votes']
assert Counter({t:sum(c['town_votes'][t] for c in r['candidates']) for t in r['town_derived_valid_votes']}) == Counter(r['town_derived_valid_votes'])
count=0
for year in (1993,1997):
    m=e[f'mayor_{year}']; asset=read(f'assets/history-local-{year}.json')
    county=next(x for x in asset['contests'] if x['county_id']=='连江县')
    fields=['valid_votes','invalid_votes','registered_voters','ballots_cast']
    for town,row in [('',m['county_row']),*m['town_rows'].items()]:
        stats=county if not town else next(x for x in asset['townProfiles'] if x['county']=='连江县' and x['town']==town and x['office']=='mayor')
        candidate=sorted((x for x in asset['rows'] if x['county']=='连江县' and x['town']==town and x['type']=='mayor'),key=lambda x:int(x['number']))
        assert [x['votes'] for x in candidate]==row[0]
        count+=len(candidate)
        assert sum(row[0])==row[1] and row[1]+row[2]==row[4]
        for value,field in zip(row[1:5],fields,strict=True):
            if (year,town,field)==(1993,'南竿乡','registered_voters'):
                assert value==1977 and stats[field]==1305+692==1327+670==1997
                assert 3515-sum(x[3] for t,x in m['town_rows'].items() if t!=town)==1997
            else:
                assert stats[field]==value
                count+=1
    keys={x['ballot_number']:x for x in asset['candidacies'] if x['contest_id']==county['contest_id']}
    for c in m['candidates']:
        x=keys[str(c['number'])]
        assert (c['name'],c['recommendation'],c['winner_reported'])==(x['candidate_name_official'],x['party_name_official'],x['elected_official'])
for town,new in r['town_derived_valid_votes'].items():
    assert new>0
assert count==54
print('1989: 16 candidate-by-town cells, 4 local valid totals, 4 county candidate totals and 4 county statistics; 1993/1997: 54 figures match, one explicitly reconciled print conflict.')
