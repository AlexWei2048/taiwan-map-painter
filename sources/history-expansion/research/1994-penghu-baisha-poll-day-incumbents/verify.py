import argparse, hashlib, json
from pathlib import Path

p=argparse.ArgumentParser()
p.add_argument('--repo',type=Path,default=Path('.'))
p.add_argument('--scans',type=Path,required=True)
a=p.parse_args()
def read(f): return json.loads(f.read_text(encoding='utf8'))
d=read(Path(__file__).with_name('evidence.json'))
for k,s in d['sources'].items():
    assert hashlib.sha256((a.scans/(k+'.jpg')).read_bytes()).hexdigest()==s['sha256'],k
base=read(a.repo/'sources/history-1994-township.json')
assert base['date']==d['election_date']
c=next(x for x in base['counties'] if x['county']==d['county'])
t=next(x for x in c['districts'] if x['town']==d['district'])
assert sum(row[4] for row in t['candidates'])==t['profile'][2]==4912
tasks={x['taskId']:x for x in read(a.repo/'reports/backfill-task-library.json')['records']}
ledger=read(a.repo/'sources/backfill-research-ledger.json')['tasks']
assert len(d['changes'])==len({x['task_id'] for x in d['changes']})==2
for x in d['changes']:
    r=tasks[x['task_id']]
    assert r['year']==1994 and r['office']=='township' and r['district']=='白沙乡'
    assert r['field']==x['field']=='incumbent_at_election' and r['auditStatus']=='missing' and x['task_id'] not in ledger
    assert x['candidate_name'] not in t['candidate_incumbency_evidence']
    assert sum(row[:2]==[x['ballot_number'],x['candidate_name']] and row[4]==x['existing_votes'] for row in t['candidates'])==1
    assert x['old_value'] is None and x['new_value'] is False and x['candidate_name']!=d['officeholder']
print('4 scan hashes and 2 distinct blank 1994 Baisha incumbency records verified; valid votes unchanged.')
