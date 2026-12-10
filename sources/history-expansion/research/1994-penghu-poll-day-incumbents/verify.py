import argparse, hashlib, json
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('--repo',type=Path,default=Path('.'))
p.add_argument('--scans',type=Path,required=True)
a=p.parse_args()
def read(path): return json.loads(path.read_text(encoding='utf8'))
d=read(Path(__file__).with_name('evidence.json'))
for key,s in d['sources'].items():
    assert hashlib.sha256((a.scans/(key+'.jpg')).read_bytes()).hexdigest()==s['sha256'],key
r=read(a.repo/'sources/history-1994-township.json')
assert r['date']==d['election_date']
towns={x['town']:x for x in next(c for c in r['counties'] if c['county']==d['county'])['districts']}
tasks={x['taskId']:x for x in read(a.repo/'reports/backfill-task-library.json')['records']}
ledger=read(a.repo/'sources/backfill-research-ledger.json')['tasks']
assert len(d['changes'])==len({x['task_id'] for x in d['changes']})==5
for x in d['changes']:
    t=towns[x['district']]
    assert sum(c[:2]==[x['ballot_number'],x['candidate_name']] and c[5] is False for c in t['candidates'])==1
    assert x['candidate_name'] not in t.get('candidate_incumbency_evidence',{})
    task=tasks[x['task_id']]
    assert x['task_id'] not in ledger and task['year']==1994 and task['office']=='township'
    assert task['field']==x['field'] and task['auditStatus']=='missing'
    assert x['old_value'] is None and x['new_value']==(x['candidate_name']==x['officeholder_on_poll_day'])
    assert x['sources'] and all(k in d['sources'] for k in x['sources'])
assert sum(x['new_value'] for x in d['changes'])==1
print('4 scan hashes, 5 distinct 1994 missing candidate fields: 1 incumbent, 4 not incumbent')
