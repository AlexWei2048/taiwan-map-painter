import csv, hashlib, json, re, sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
e=json.loads((HERE/'evidence.json').read_text())
status={r['taskId']:r for r in json.loads(Path('reports/backfill-task-library.json').read_text())['records']}
a=json.loads(Path('assets/history-local-1994-council.json').read_text())
districts={d['number']:d for d in a['districts'] if d['county']=='雲林縣'}
prior={r['name'] for r in csv.DictReader(Path(e['prior_roster']).open())}
assert len(e['rows'])==14 and len({x['taskId'] for x in e['rows']})==14
assert e['pages'][0]['date'] < e['pages'][1]['date'] < e['polling_date'] < e['pages'][2]['date']
assert {r['district'] for r in e['rows']}=={1,3,4,5,6}
for r in e['rows']:
 d=districts[r['district']]
 c,=[c for c in d['candidates'] if c[0]==r['ballot']]
 t=status[r['taskId']]
 assert t['recordId']==r['recordId'] and t['field']=='incumbent_at_election' and t['auditStatus']=='missing'
 assert (c[1],c[2],c[5])==(r['original_name'],r['votes'],True)
 assert str(r['ballot']) not in (d.get('incumbent_sources') or {})
 assert r['recommended'] is True and r['before'] is None and r['original_name'] in prior
 assert all(r['original_name'] in p['matched_names'] for p in e['pages'])
for n in {r['district'] for r in e['rows']}:
 d=districts[n]
 assert d['valid_votes']==sum(c[2] for c in d['candidates'])
 assert d['seats']==sum(c[5] is True for c in d['candidates'])
for p in e['pages']:
 assert re.fullmatch('[a-f0-9]{64}',p['sha256'])
 if len(sys.argv)>1:
  assert hashlib.sha256((Path(sys.argv[1])/p['local_relpath']).read_bytes()).hexdigest()==p['sha256']
print('14 missing fields checked against prior roster, three dated pages, five districts and original hashes')
