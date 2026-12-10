import argparse, hashlib, json
from pathlib import Path

p=argparse.ArgumentParser()
p.add_argument('--repo', type=Path, default=Path('.'))
p.add_argument('--scans', type=Path, required=True)
p.add_argument('--evidence', type=Path, default=Path(__file__).with_name('evidence.json'))
a=p.parse_args()
read=lambda x: json.loads(x.read_text(encoding='utf-8'))
d=read(a.evidence)
for name, s in d['sources'].items():
    assert hashlib.sha256((a.scans/(name+'.jpg')).read_bytes()).hexdigest()==s['sha256'], name
raw90=read(a.repo/'sources/history-expansion/research/1990-penghu-period-election-tables/candidate-return-tables.json')
assert raw90['election_date']=='1990-01-20' and raw90['county']=='澎湖縣'
base90={(x['town'],c['ballot_number'],c['candidate_name']):c for x in raw90['districts_and_towns'] if x['office']=='township' for c in x['candidates']}
raw94=read(a.repo/'sources/history-1994-township.json')
base94={x['town']:x for x in next(x for x in raw94['counties'] if x['county']=='澎湖縣')['districts']}
tasks={x['taskId']:x for x in read(a.repo/'reports/backfill-task-library.json')['records']}
seen=set()
for x in d['changes']:
    task=tasks[x['task_id']]
    assert task['field']==x['field'] and task['year']==int(x['election_date'][:4])
    assert task['research'] is None and task['auditStatus'] in ('missing','unverified') and x['old_value'] is None
    t=x['district']; key=(x['election_date'],t,x['ballot_number'],x['field'])
    assert key not in seen and all(s in d['sources'] for s in x['source'])
    seen.add(key)
    if x['election_date']=='1990-01-20':
        c=base90[(t,x['ballot_number'],x['candidate_name'])]
        assert c[x['field']] is None
    elif x['ballot_number'] is None:
        assert base94[t]['profile'][raw94['profile_columns'].index(x['field'])] is None
    else:
        assert sum(c[:2]==[x['ballot_number'],x['candidate_name']] for c in base94[t]['candidates'])==1
        assert x['candidate_name'] not in base94[t].get('candidate_incumbency_evidence',{})
for x in d['returns_1994']:
    b=base94[x['district']]
    assert b['profile'][0]==x['registered_voters']>=x['ballots_cast']
    assert [c[4] for c in b['candidates']]==x['candidate_votes']
    assert sum(x['candidate_votes'])==x['valid_votes']==b['profile'][2]
    assert x['valid_votes']+x.get('invalid_votes',x.get('invalid_votes_derived'))==x['ballots_cast']
    if 'issued_ballots' in x:
        assert x['issued_ballots']-x['issued_not_cast']==x['ballots_cast']
assert sum(x['status']=='verified' for x in d['changes'])==9 and len(seen)==10
print('4 original scan hashes; 10 distinct missing-field proposals; both 1994 vote accounts close (9 verified, 1 derived).')
