"""Check that the proposed correction alone reconciles both district counts."""
import json
from collections import Counter
from pathlib import Path

root = Path('sources/history-expansion')
e = json.loads(Path(__file__).with_name('evidence.json').read_text())
baseline = json.loads((root/'research/1990-penghu-period-election-tables/candidate-return-tables.json').read_text())
d = next(r for r in baseline['districts_and_towns'] if r['office']=='council' and r['town']=='馬公市')
assert baseline['election_date'] == e['event']['date']
rows = d['candidates']
assert len(rows) == 15 and len({c['ballot_number'] for c in rows}) == 15
who = next(c for c in rows if c['ballot_number']==e['event']['ballot_number'])
assert who['candidate_name'] == e['event']['name'] and who['votes'] == 1860
assert who['period_result_elected_mark'] and who['gender'] is None
assert who['gender_registration_as_printed'] == e['original_values']['registration_reprint']
assert who['gender_winner_profile_as_printed'] == e['original_values']['contemporary_elected_profile']
reg = Counter(c['gender_registration_as_printed'] for c in rows)
elected = Counter(c['gender_registration_as_printed'] for c in rows if c['period_result_elected_mark'])
assert reg == {'男':13,'女':2} and elected == {'男':9,'女':1}
for counter, field in ((reg,'candidates'),(elected,'elected')):
    counter[who['gender_registration_as_printed']] -= 1
    counter[e['proposed_value']] += 1
    assert counter == e['sources']['county_chronicle'][field]
later = json.loads(Path('assets/history-local-2005.json').read_text())
hit = [r for r in later['candidacies'] if r['contest_id']=='2005-council:澎湖县:regional:第1选举区' and r['candidate_name_official']==who['candidate_name']]
assert len(hit) == 1 and (int(hit[0]['ballot_number']),hit[0]['gender'],hit[0]['votes'],hit[0]['elected_official'])==(14,'女',1109,True)
assert e['sources']['later_official_bulletin']['prior_elected_office']=='澎湖縣議會第十二屆議員'
assert e['sources']['later_official_bulletin']['printed_age']-e['sources']['contemporary_elected_profile']['printed_age']==15
print('1990 Penghu D1: 15 candidates and 10 elected reconcile by sex; 2005 remains separate')
