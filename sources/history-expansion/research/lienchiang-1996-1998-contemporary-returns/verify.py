"""Reconcile independent period returns with existing contest and candidate values."""
import argparse, hashlib, json
from collections import defaultdict
from pathlib import Path
here=Path(__file__).resolve().parent
repo=here.parents[3]
p=argparse.ArgumentParser()
p.add_argument('--original-dir',type=Path)
a=p.parse_args()
e=json.loads((here/'evidence.json').read_text())
if a.original_dir:
    for s in e['sources'].values():
        if 'file' in s:
            assert hashlib.sha256((a.original_dir/s['file']).read_bytes()).hexdigest()==s['sha256']
loc=json.loads((repo/'assets/history-local-1998.json').read_text())
local=e['local1998']
current={x['contest_id']:x for x in loc['contests'] if x['county_name']=='连江县'}
assert set(current)=={c['id'] for c in local['contests']}
stat=e['statisticsOrder']
roll=defaultdict(lambda:[0]*4)
data={}
for c in local['contests']:
    k=c['id']; ds=c['statistics']; candidates=c['candidates']; cc=current[k]
    assert ds==[cc[f] for f in stat]
    assert ds[1]==ds[2]+ds[3] and ds[2]==sum(x['votes'] for x in candidates)
    assert sum(x['elected'] for x in candidates)==cc['seats']
    rows={int(x['ballot_number']):x for x in loc['candidacies'] if x['contest_id']==k}
    for x in candidates:
        q=rows[x['number']]
        assert (x['votes'],x['elected'])==(q['votes'],q['elected_official'])
        party={'中國國民黨':'中国国民党','新黨':'新党'}.get(x['partyPrinted'])
        if party is not None: assert party==q['party_name']
        data[k,x['number']]=q
    for i,v in enumerate(ds): roll[c['office']][i]+=v
assert dict(roll)==local['countyTotals'] and len(data)==24
for x in local['incumbency']:
    assert x['start'] <= local['date'] < x['end']
    assert x['incumbent']==(x['officeHolder']==x['name'])
    assert (x['contestId'],x['number']) in data
w=local['womenReservation']
assert w['confirmedMinimum']==w['actualApplied']==1
rank=sorted((v['votes'],i,v['elected_official']) for (c,i),v in data.items() if c==w['contestId'])[::-1]
assert (278,5,False) in rank[:5] and (242,2,True) in rank[5:]
assembly=e['assembly1996']
raw=json.loads((repo/'sources/history-expansion/national-assembly-1996-regional-raw-reconciled.json').read_text())
district=next(x for x in raw['districts'] if x['code']==assembly['contestCode'])
assert assembly['countyStatistics']==[district[k] for k in stat]
assert assembly['countyCandidateVotes']==[x['votes'] for x in district['candidates']]
b=defaultdict(lambda:[0]*8)
for r in assembly['rows']:
    d=r['statistics']; assert sum(r['votes'])==d[2] and d[1]==d[2]+d[3]
    for i,v in enumerate(r['votes']+d): b[r['town']][i]+=v
assert len(assembly['rows'])==7 and len(b)==4
assert sum(r['plainsNo1Printed'] or 0 for r in assembly['rows'])==1
for t in district['towns']:
    assert [x['votes'] for x in t['votes']]+[t[k] for k in stat]==b[t['town']]
misc=json.loads((repo/'sources/history-expansion/national-assembly-1996-minority-raw-reconciled.json').read_text())
one=next(x for x in misc['ballots'] if x['ballot']=='plains')['candidates'][0]
assert (one['number'],one['name'])==(assembly['plainsLocalObservation']['number'],assembly['plainsLocalObservation']['candidate'])
print('1998: 8 contests, 24 candidates, 32 statistics and independent incumbency; 1996: 7 station rows, 32 town figures and one reported plains vote.')
