import argparse,hashlib,json
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('--repo',type=Path,default=Path('.'))
p.add_argument('--scan',type=Path,required=True)
a=p.parse_args()
def read(f):return json.loads(f.read_text(encoding='utf8'))
d=read(Path(__file__).with_name('evidence.json'))
assert hashlib.sha256(a.scan.read_bytes()).hexdigest()==d['source']['sha256']
base=read(a.repo/'sources/history-1994-township.json')
assert base['date']==d['election_date']
c=next(x for x in base['counties'] if x['county']==d['county'])
keys={(x['town'],y[0],y[1]):y for x in c['districts'] for y in x['candidates']}
def key(x):return x['district'],x['ballot_number'],x['candidate_name']
assert len(keys)==len(d['roster'])==14 and set(keys)==set(map(key,d['roster']))
assert all(x['formal_party_recommendation'] is None and keys[key(x)][2] is None for x in d['roster'])
assert sum(x['gender_as_printed'] is None for x in d['roster'])==1
x,=d['changes']
assert keys[key(x)][3] is None and x['old_value'] is None and x['new_value']=='男'
old=next(r for r in read(a.repo/'reports/backfill-task-library.json')['records'] if r['taskId']==x['task_id'])
assert old['auditStatus']=='missing' and old['field']==x['field']=='gender' and old['district']=='白沙乡'
assert x['task_id'] not in read(a.repo/'sources/backfill-research-ledger.json')['tasks']
assert sum(keys[key(y)][3]==y['gender_as_printed']=='男' for y in d['roster'])==12
print('14/14 candidate identities; 12 sex values corroborated, 1 new directly printed, 1 not printed; no formal recommendations inferred.')
