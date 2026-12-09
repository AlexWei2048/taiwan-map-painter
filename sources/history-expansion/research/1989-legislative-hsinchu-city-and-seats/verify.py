"""Recheck Hsinchu local observations and legal quotas without altering staging."""
import json
import hashlib
import sys
from pathlib import Path

here=Path(__file__).resolve().parent
meta=json.loads((here/'evidence.json').read_text())
for f,m in meta['files'].items():
    assert hashlib.sha256((Path(sys.argv[1])/f).read_bytes()).hexdigest()==m['sha256'],f
a=json.loads(Path('sources/history-expansion/legislative-1989-secondary-staging.json').read_text())
contests={x['district']:x for x in a['contests']}
city=meta['hsinchuCityRegional']
d=contests[city['district']]
st={r['number']:r for r in d['candidates']}
assert len(st)==len(city['candidates'])==6
for r in city['candidates']:
    c=st[r['number']]
    assert (c['name'],c['votes'],c['elected_as_listed'])==(r['name'],r['votesStaging'],r['electedCityGazette'])
    assert c['gender'] is None
assert {r['number']:r['votesCityGazette']-r['votesStaging'] for r in city['candidates'] if r['votesCityGazette']!=r['votesStaging']}=={2:-5,4:54}
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
profiles=meta['hsinchuCityStatistics']
assert len(profiles)==len({r['labelPrinted'] for r in profiles})==9
for r in profiles:
    assert r['registered_voters']>=r['ballots_cast']==r['valid_votes']+r['invalid_votes']
assert {k:profiles[0][k] for k in fields}==d['statistics']
assert sum(c['votes'] for c in st.values())==profiles[0]['valid_votes']==117490
assert sum(r['votesCityGazette'] for r in city['candidates'])-profiles[0]['valid_votes']==49
s=meta['seats']
for fld in ('minority','occupational'):
    for k,v in s[fld].items():
        assert sum(c['elected_as_listed'] for c in contests[k]['candidates'])==v
assert sum(s['regionalProvincesAndMunicipalities'].values())==a['groups']['regional']['elected_as_listed']==79
assert sum(s['minority'].values())==4 and sum(s['occupational'].values())==18
assert 79+4+18+s['overseasStatutorySeparate']==s['naturalTotal']==130
print('6 candidates; 9 city statistics groups; two source vote differences retained.')
print('Eight nationwide minority/occupation seat allocations and four regional aggregates reconciled.')
