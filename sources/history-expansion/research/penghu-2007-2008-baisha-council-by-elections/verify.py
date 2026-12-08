"""Small standalone election arithmetic, source hash and de-duplication checks."""
import csv
from decimal import Decimal, ROUND_HALF_UP
from hashlib import sha256
import json
from pathlib import Path
import sys

root = Path(__file__).parent
evidence = json.loads((root/'evidence.json').read_text(encoding='utf-8'))
early, late = evidence['contests']
assert [c['date'] for c in (early,late)] == ['2007-01-27','2008-04-12']
for c in (early, late):
    assert len(c['candidates']) == 2 and sum(r['elected'] for r in c['candidates']) == c['seats'] == 1
    assert [r['number'] for r in c['candidates']] == [1, 2]
    assert all(set(x) <= set(evidence['sources']) for x in c['fieldEvidence'].values())
    assert all(r['party'] is None and r['incumbent'] is None for r in c['candidates'])
def rate(ballots,electorate):
    return (Decimal(ballots)*100/Decimal(electorate)).quantize(Decimal('.01'),rounding=ROUND_HALF_UP)
assert [r['votes'] for r in early['candidates']] == [1817,595]
assert early['turnout']['valid'] is None and early['turnout']['invalid'] is None
assert rate(2467,7271) == Decimal('33.93') and 2467-1817-595 == 55
with (root/'baisha-2008-stations.csv').open(encoding='utf-8',newline='') as f:
    rows = list(csv.DictReader(f))
assert [int(r['station']) for r in rows] == list(range(1,16))
for r in rows:
    v = {k:int(x) for k,x in r.items() if k not in ('village_label','turnout_pct')}
    assert v['votes_1']+v['votes_2'] == v['valid']
    assert v['valid']+v['invalid'] == v['ballots']
    assert v['ballots']+v['received_not_cast'] == v['issued']
    assert v['issued']+v['unused'] == v['electorate']
    assert rate(v['ballots'],v['electorate']) == Decimal(r['turnout_pct'])
assert [sum(int(r[k]) for r in rows) for k in ('votes_1','votes_2','valid','invalid','ballots','electorate')] == [1555,2006,3561,55,3616,7308]
assert [r['votes'] for r in late['candidates']] == [1555,2006]
assert late['turnout'] == dict(electorate=7308,ballots=3616,valid=3561,invalid=55)
assert rate(3616,7308) == Decimal('49.48')
if len(sys.argv)>1:
    production=json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
    assert not any(r['county'].replace('縣','县')=='澎湖县' and r['office']=='council' and r['date'] in {early['date'],late['date']} for r in production['contests'])
if len(sys.argv)>2:
    for s in evidence['sources'].values():
        assert sha256((Path(sys.argv[2])/s['file']).read_bytes()).hexdigest()==s['sha256']
print('PASS: 2 candidate contests, 4 candidate rows, 15 stations, 2008 all vote balances and rates')
