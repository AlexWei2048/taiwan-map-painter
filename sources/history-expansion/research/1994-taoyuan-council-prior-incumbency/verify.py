import hashlib
import json
import re
import sys
from pathlib import Path

d = json.loads(Path(__file__).with_name('evidence.json').read_text())
assets = json.loads(Path('assets/history-local-1994-council.json').read_text())
tasks = json.loads(Path('reports/backfill-task-library.json').read_text())['records']
gaps = {t['taskId']:t for t in tasks if t['auditStatus']=='missing'}
districts = {x['number']:x for x in assets['districts'] if x['county']=='桃園縣'}
assert len(d['recommendations']) == 9 and len({x['taskId'] for x in d['recommendations']}) == 9
assert len(d['pages'])==3 and len(d['unresolved'])==1
assert d['pages'][0]['date'] < d['pages'][1]['date'] < d['polling_date'] < d['next_term_inauguration']['date'] < d['pages'][2]['date']
for r in d['recommendations']:
    t = gaps[r['taskId']]
    x = districts[r['district']]
    candidate, = [c for c in x['candidates'] if c[0] == r['ballot']]
    assert t['field']=='incumbent_at_election' and t['recordId']==r['recordId']
    assert str(r['ballot']) not in (x.get('incumbent_sources') or {})
    assert candidate[1:3]==[r['original_name'],r['votes']] and candidate[5] is True
    assert r['before'] is None and r['recommended'] is True
    for p in d['pages']:
        assert r['original_name'] in p['overlap']
    assert r['original_name'] not in d['unresolved'][0]['transcriptions']
for n in {r['district'] for r in d['recommendations']}:
    x=districts[n]
    assert sum(c[2] for c in x['candidates']) == x['valid_votes']
    assert sum(c[5] is True for c in x['candidates']) == x['seats']
for p in d['pages']:
    assert re.fullmatch('[0-9a-f]{64}',p['sha256'])
    if len(sys.argv)>1:
        assert hashlib.sha256((Path(sys.argv[1])/p['relative_file']).read_bytes()).hexdigest()==p['sha256']
print('9 open incumbency gaps; 3 primary pages and 5 districts checked')
