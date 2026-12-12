"""Derive general-elector villages from explicit current election CEC scope."""
import gzip,json,re
from hashlib import sha256
from collections import defaultdict
from pathlib import Path
from roster import towns,roster
from sys import argv
files={'voter.json':'tbox/voter.json','0110017.json':'tbox/10017/0110017.json','0110017_deptLiNeighbor.json':'tbox/10017/0110017_deptLiNeighbor.json','10017_deptLi.json':'dist/10017_deptLi.json'}
root='https://info.cec.gov.tw/vote2026/static/json/'
scopedir=Path('voter-scope')
j=lambda f:json.loads((scopedir/f).read_text())
assert [r['voterName'] for r in j('voter.json')['voters'] if r['voterCode']=='01']==['一般選舉人']
district={f'{c*10:03d}':t for t,(c,*_) in towns.items()}
li_roster={(d['deptCode'],v['liCode']):v['liName'] for d in j('10017_deptLi.json')['depts'] for v in d['lis']}
nb_roster={(d['deptCode'],v['liCode']):(v['liName'],v['neighbors']) for d in j('0110017_deptLiNeighbor.json')['depts'] for v in d['lis']}
smap={}
roster_map=roster()
overlaps=[]
for d in j('0110017.json')['depts']:
 for v in d['lis']:
  key=d['deptCode'],v['liCode']
  assert li_roster[key]==v['liName']
  assert nb_roster[key]==(v['liName'],[s['neighbor'] for s in v['tboxs']])
  explicit=defaultdict(list)
  for s in v['tboxs']:
   sid=s['tboxNo']
   assert sid not in smap and s['ScopeLiName']==v['liName']
   assert roster_map[sid]==district[d['deptCode']]
   smap[sid]={'town':district[d['deptCode']],'townCecId':d['deptCode'],'village':v['liName'],'villageCecId':v['liCode'],'neighborRaw':s['neighbor'],'scopeSource':'0110017.json','voterCode':'01'}
   for token in s['neighbor'].split(','):
    m=re.fullmatch(r'(\d+)(?:-(\d+))?',token.strip())
    if m:
     lo,hi=m.groups()
     for n in range(int(lo),int(hi or lo)+1): explicit[n].append(sid)
  for n,ids in explicit.items():
   if len(ids)>1: overlaps.append({'town':district[key[0]],'village':v['liName'],'neighbor':n,'stations':ids})
assert len(smap)==288 and len(li_roster)==len(nb_roster)==157
rows=json.load(gzip.open('station-returns.json.gz','rt'))
r=[]
for x in rows:
 if x['electorate']!='regional': continue
 a=smap[x['station']]
 assert a['town']==x['town'] and a['townCecId']==x['townCecId']
 r.append((x['contestId'],x['station'],x['statistics'],{z['candidateId']:z['votes'] for z in x['candidates']}))
assert len(r)==288
out={}
for contest,s,stats,candidates in r:
 a=smap[s]
 key=contest,a['townCecId'],a['villageCecId']
 if key not in out:
  out[key]={'electionDate':'2026-11-28','office':'council','electorate':'regional','contestId':contest,'countyCode':'10017','unit':'village','town':a['town'],'townCecId':a['townCecId'],'village':a['village'],'villageCecId':a['villageCecId'],'stationNumbers':[],'statistics':{k:0 for k in stats},'candidateVotes':{k:0 for k in candidates},'method':'sum whole CEC stations by explicit in-election general elector village; no neighbor allocation'}
 y=out[key]
 assert set(y['candidateVotes'])==set(candidates)
 y['stationNumbers'].append(s)
 for f,v in stats.items(): y['statistics'][f]+=v
 for f,v in candidates.items(): y['candidateVotes'][f]+=v
assert len(out)==157
for contest in {x[0] for x in r}:
 units=[y for y in out.values() if y['contestId']==contest]
 r1=[x for x in r if x[0]==contest]
 assert sorted(s for y in units for s in y['stationNumbers'])==sorted(x[1] for x in r1)
 for group,offset in [('statistics',2),('candidateVotes',3)]:
  for k in units[0][group]:
   assert sum(y[group][k] for y in units)==sum(x[offset][k] for x in r1)
def emit(path,value):
 Path(path).write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n')
emit('scope-check.json',{'sources':{name:{'url':root+p,'sha256':sha256((scopedir/name).read_bytes()).hexdigest()} for name,p in files.items()},'stationCount':len(smap),'villageCount':len(out),'neighborOverlaps':overlaps,'villageCandidateCells':sum(len(y['candidateVotes']) for y in out.values()),'villageStatisticsCells':4*len(out),'caveat':'Overlapping neighbor ranges inside a single village do not change whole-station village sums; do not use them to assign individual residents or distribute votes below village. No Indigenous ballots join this output; no polygon asserted.'})
emit('station-village-crosswalk.json',smap)
Path('village-returns.json.gz').write_bytes(gzip.compress(json.dumps(sorted(out.values(),key=lambda y:(y['contestId'],y['villageCecId'])),ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
