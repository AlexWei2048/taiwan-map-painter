"""Build 2026 Keelung mayor village research from pinned, previously reviewed inputs."""
import gzip,json,sys
from collections import Counter,defaultdict
from hashlib import sha256
from pathlib import Path

REPO='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/'
K='sources/history-expansion/research/'
PINS={
 'station-returns.json.gz': ('9ce3c29de2dd5a10f2dcea126f334a0a4bd84f83/'+K+'2026-keelung-mayor-precinct-returns/station-returns.json.gz','18791e8389c101f46a6d57a4675b440c5a4eb70a170a7c4720c261f523691978'),
 'station-village-crosswalk.json': ('9e4e4ea5099ce93cc526827ba014d6db27ae1098/'+K+'2026-keelung-council-village-returns/station-village-crosswalk.json','a731d3db6ed5532c01d596c230f32ec24b01b6f8e074726269df5ff239a6c0cf'),
 'scope-check.json': ('9e4e4ea5099ce93cc526827ba014d6db27ae1098/'+K+'2026-keelung-council-village-returns/scope-check.json','0840d73c36fac13bc9e86772a7405d23f599b13997cf679f60b68dfb3989379f')
}
STATS=('registered_voters','ballots_cast','valid_votes','invalid_votes')
NAMES={'中正區':'中正区','七堵區':'七堵区','暖暖區':'暖暖区','仁愛區':'仁爱区','中山區':'中山区','安樂區':'安乐区','信義區':'信义区'}
IDS={f'mayor:10017:{i:03d}' for i in (1,2,3)}
def read(p):
 b=Path(p).read_bytes()
 if p in PINS:
  assert sha256(b).hexdigest()==PINS[p][1],p
 return json.loads(gzip.decompress(b) if p.endswith('.gz') else b)
def tally(units):
 ss=Counter()
 vv=Counter()
 for x in units:
  ss.update(x['statistics'])
  vv.update(x['candidateVotes'])
 return dict(ss),dict(vv)
def audit(stats,votes):
 assert set(stats)==set(STATS) and set(votes)==IDS
 assert all(type(n) is int and n>=0 for n in [*stats.values(),*votes.values()])
 a,b,c,d=(stats[k] for k in STATS)
 assert a>=b==c+d and c==sum(votes.values())
raw=read('station-returns.json.gz')
mapped=read('station-village-crosswalk.json')
evidence=read('scope-check.json')
main=read(sys.argv[1])
def verify_main(lev,town,stats,votes):
 if lev=='county':
  pro=[c for c in main['contests'] if c['contest_id']=='mayor:10017']
 else:
  pro=[c for c in main['townProfiles'] if c['office']=='mayor' and c['county']=='基隆市' and c['town']==town]
 assert len(pro)==1 and stats=={k:pro[0][k] for k in STATS},(lev,town,'stats')
 vals=[r for r in main['rows'] if r['type']=='mayor' and r['county']=='基隆市' and r['level']==lev and r['town']==town]
 assert len(vals)==3 and votes=={r['candidateId']:r['votes'] for r in vals},(lev,town,'votes')
out={}
ids=[row['station'] for row in raw]
assert len(ids)==len(set(ids))==len(mapped)==288
assert set(ids)==set(mapped)=={f'{i:04d}' for i in range(1,289)}
for row in sorted(raw,key=lambda r:r['station']):
 s=row['station']
 a=mapped[s]
 assert (row['election_date'],row['office'],row['county_code'],row['district_id'])==('2026-11-28','mayor','10017','mayor:10017')
 assert a['voterCode']=='01' and a['town']==row['town_raw'] and '10017'+a['townCecId']==row['town_code'],s
 key=(a['townCecId'],a['villageCecId'])
 if key not in out:
  out[key]={'electionDate':'2026-11-28','office':'mayor','electorate':'regional','contestId':'mayor:10017','countyCode':'10017','unit':'village','townCecId':key[0],'town':a['town'],'villageCecId':key[1],'village':a['village'],'stationNumbers':[],'statistics':{k:0 for k in STATS},'candidateVotes':{k:0 for k in sorted(IDS)}}
 v=out[key]
 assert v['village']==a['village']
 c=row['candidate_votes']
 p=row['statistics']
 audit(p,c)
 v['stationNumbers'].append(s)
 for k in c: v['candidateVotes'][k]+=c[k]
 for k in p: v['statistics'][k]+=p[k]
units=sorted(out.values(),key=lambda v:(v['townCecId'],v['villageCecId']))
assert len(units)==evidence['villageCount']==157
for v in units: audit(v['statistics'],v['candidateVotes'])
checks=[]
for t,t_norm in NAMES.items():
 vu=[v for v in units if v['town']==t]
 up=tally(vu)
 assert up==tally({'statistics':r['statistics'],'candidateVotes':r['candidate_votes']} for r in raw if r['town_raw']==t)
 verify_main('town',t_norm,*up)
 checks.append({'town':t,'villageCount':len(vu),'statistics':up[0],'candidateVotes':up[1],'exactProjectFields':7})
stats,votes=tally(units)
verify_main('county','',stats,votes)
Path('village-returns.json.gz').write_bytes(gzip.compress(json.dumps(units,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
Path('crosscheck.json').write_text(json.dumps({
 'taskId':'village-scope:mayor:2026:基隆市',
 'rollupFrom':'288 whole stations; no division within a station', 'villages':len(units),'candidateCells':len(units)*len(IDS),'statisticsCells':len(units)*len(STATS),
 'county':{'statistics':stats,'candidateVotes':votes,'exactProjectFields':7},'townChecks':checks,
 'derivedProjectFieldsMatched':7*(len(checks)+1),
 'underlyingElectionSource':'CEC only; arithmetic and main comparison do not constitute independent-source verification',
 'inputs':{p:{'url':REPO+v[0],'sha256':v[1]} for p,v in PINS.items()},
 'officialScopeSources':evidence['sources'],'sameVillageNeighborOverlapsRetainedInScopeEvidence':len(evidence['neighborOverlaps']),
 'boundaryStatus':'No conclusion about accurate election-date boundaries'
 },ensure_ascii=False,indent=2)+'\n')
print(len(units),stats,votes)
