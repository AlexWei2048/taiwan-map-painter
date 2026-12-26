import gzip,json,csv
from pathlib import Path
if not __debug__:raise RuntimeError('Run without -O')
for b in ('plains','mountain'):
 s=json.load(open(f'assets/village-elections/2024-legislative-{b}/10020.json'))
 def records(name):
  with gzip.open(f'sources/villages/raw/2024/{b}/{name}.csv.gz','rt',encoding='utf-8-sig') as f:
   for r in csv.reader(f):
    if r[:2]==['10','020'] and r[5]=='0000':yield ':'.join(r[:5]),r
 prof={}
 votes={}
 for k,r in records('elprof'):
  assert k not in prof
  prof[k]=list(map(int,r[6:10]))
 for k,r in records('elctks'):
  v=votes.setdefault(k,{})
  assert int(r[6]) not in v
  v[int(r[6])]=int(r[7])
 totals=[]
 for u in s['units']:
  k=u['id']
  assert prof[k]==[u['statistics'][f] for f in ('valid_votes','invalid_votes','ballots_cast','registered_voters')]
  assert votes[k]=={int(c.split(':')[-1]):v for c,v in u['votes']}
  if u['unitType']=='village':
   assert not any(prof[k]) and not any(votes[k].values())
  else:
   parent=k[:-4]+'0000'
   assert k.endswith(':0A01') and votes[k]==votes[parent] and prof[k]==prof[parent]
   totals.append(k)
 city='10:020:00:000:0000'
 assert len(totals)==2 and len(s['units'])==86
 assert prof[city]==[sum(v) for v in zip(*(prof[k] for k in totals))]
 assert votes[city]=={i:sum(votes[k][i] for k in totals) for i in votes[city]}
 print(b,prof[city])
