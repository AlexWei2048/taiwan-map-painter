import argparse,hashlib,json
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('--repo',type=Path,default=Path('.'))
p.add_argument('--scan',type=Path,required=True)
a=p.parse_args()
def j(path):return json.loads(path.read_text(encoding='utf8'))
d=j(Path(__file__).with_name('evidence.json'))
assert hashlib.sha256(a.scan.read_bytes()).hexdigest()==d['source']['sha256']
base={x['number']:x for x in j(a.repo/'assets/history-local-1994-council.json')['districts'] if x['county']==d['county']}
tasks=j(a.repo/'reports/backfill-task-library.json')['records']
ids={x['taskId']:x for x in tasks}
ledger=j(a.repo/'sources/backfill-research-ledger.json')['tasks']
seen=set()
for x in d['changes']:
    z=base[x['district']]
    assert z['scope']==x['scope']
    assert sum(c[:3]==[x['ballot_number'],x['candidate_name'],x['existing_votes']] and c[5] is False for c in z['candidates'])==1
    assert str(x['ballot_number']) not in z['incumbent_sources']
    assert x['task_id'] in ids and x['task_id'] not in ledger and x['task_id'] not in seen
    t=ids[x['task_id']]
    assert t['year']==1994 and t['office']=='council' and t['county']=='澎湖县'
    assert t['field']==x['field']=='incumbent_at_election' and t['auditStatus']=='missing'
    assert t['recordId'].endswith(f":第{x['district']}选举区:{x['ballot_number']}")
    assert x['old_value'] is None and x['new_value'] is False
    if x['district']==5: assert z['seats']==1
    seen.add(x['task_id'])
assert len(seen)==9
print('Original scan hash, 9 distinct missing candidate keys and 5 districts checked; no changes to votes.')
