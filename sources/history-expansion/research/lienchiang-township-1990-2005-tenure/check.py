"""Check exact poll, district, candidates, and old values from repository root."""
import json
from pathlib import Path
def read(p):
    return json.loads(Path(p).read_text())
e=read(Path(__file__).with_name('evidence.json'))
corrections=[]
count=0
for c in e['checks']:
    if c['date'][:4]=='1990':
        assert [f[2:] for f in c['flags']]==[[None,False],[None,True]]
        continue
    y=c['date'][:4]
    asset=read(f'assets/history-local-{y}.json')
    assert any(x['county_id']=='连江县' and x['district_name']==c['district'] and x['election_id']==f'{y}-township' and x['election_date']==c['date'] for x in asset['contests'])
    rows={r['name']:r for r in asset['rows'] if r['county']=='连江县' and r['type']=='township' and r['town']==c['district'] and r['level']=='town'}
    assert len(rows)==len(c['flags'])
    for original,name,old,new in c['flags']:
        assert rows[name]['incumbent'] is old
        assert new==(original==c['office_holder'])
        count+=1
        if old!=new: corrections.append((y,name))
assert count==10 and corrections==[('1998','王大捷'),('2002','王朝生')]
catalog=read('assets/history-by-elections.json')['contests']
assert not any(p['county']=='连江县' and p['office']=='township' and p['date'] in {x['date'] for x in e['acting_transitions_not_independent_by_elections']} for p in catalog)
print('PASS: 2 unstaged 1990 incumbent fields, 10 asset comparisons/2 corrections, 3 documented acting transitions')
