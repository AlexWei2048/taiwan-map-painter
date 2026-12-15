from pathlib import Path
from collections import Counter,defaultdict
from hashlib import sha256
import json,gzip
P=Path('out-council')
def read(p):return json.loads(gzip.decompress(p.read_bytes()) if p.suffix=='.gz' else p.read_bytes())
def write(f,obj):
 data=(json.dumps(obj,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()
 p=P/f
 p.write_bytes(gzip.compress(data,mtime=0) if p.suffix=='.gz' else data)
numbers={63000:(785,786),68000:(788,790),66000:(793,796),67000:(799,798),64000:(804,803)}
K='registered_voters ballots_cast valid_votes invalid_votes'.split()
for c,(reg,spec) in numbers.items():
 paths=[Path(f'council-ref/{reg}-station-statistics.json.gz'),Path(f'council-ref/{spec}-station-ballot-statistics.json.gz'),Path(f'council-ref/{reg}-village-returns.json.gz')]
 st={}
 for p in paths[:2]:
  for a in read(p):
   k=(a['contestId'],a['station'])
   assert k not in st,k
   st[k]=a
 allrows=[r for p in sorted(P.glob(f'{c}-*-precinct.json.gz')) for r in read(p)]
 assert len(st)==len(allrows)==len({(r['contestId'],r['station']) for r in allrows})
 var={};statdiff={};pos=[];nv=Counter();nr=Counter();rv=defaultdict(Counter);rs=defaultdict(Counter);groups=0;n=0;chg=[]
 for r in allrows:
  k=r['contestId'],r['station']
  a=st[k]
  assert a['town']==r['townOriginal'] and a['electorate']==r['electorate'],(r,a)
  d={f:[a['statistics'][f],r['statistics'][f]] for f in K if a['statistics'][f]!=r['statistics'][f]}
  if d:statdiff['/'.join(k)]=d
  else:n+=1
  if r['electorate']=='regional':
   key=r['contestId'],a['town'],a['village']
   rv[key].update(r['candidateVotes']);rs[key].update({f:r['statistics'][f] for f in K})
   if ''.join(r['villageOriginalLines'])!=a['village']:
    var['/'.join(k)]=dict(town=a['town'],priorVillage=a['village'],excelLines=r['villageOriginalLines'],sheet=r['originalSheet'],rows=r['originalExcelRows'])
  else:
   if not r['statistics']['registered_voters']:continue
   raw=''.join(r['villageOriginalLines'])
   if '、' in raw:groups+=1
   if a.get('scopeStatus','').startswith('explicit_scope_matches') or a.get('originalUnitLabel'):
    if raw != a.get('originalUnitLabel'):chg.append(dict(contestId=k[0],station=k[1],town=a['town'],excelLines=r['villageOriginalLines'],priorScope=a.get('originalUnitLabel'),priorStatus=a.get('scopeStatus'),effective=r['statistics']['valid_votes'],sheet=r['originalSheet'],rows=r['originalExcelRows']))
   else:
    pos.append(dict(contestId=k[0],station=k[1],town=a['town'],excelLines=r['villageOriginalLines'],priorStatus=a.get('scopeStatus'),effective=r['statistics']['valid_votes'],sheet=r['originalSheet'],rows=r['originalExcelRows']))
 villageDiff=[]
 for b in read(paths[2]):
  k=b['contestId'],b['town'],b['village']
  if rv[k]!=b['candidateVotes'] or rs[k]!=b['statistics']:
   villageDiff.append(dict(contestId=k[0],town=k[1],village=k[2],priorVotes=b['candidateVotes'],officialPrecinctRollup=rv[k],priorStats=b['statistics'],officialStats=rs[k]))
 assert len(rv)==len(read(paths[2]))
 write(f'{c}-prior-research-check.json.gz',dict(regionalSourcePR=reg,specialSourcePR=spec,priorReferenceSHA256={p.name:sha256(p.read_bytes()).hexdigest() for p in paths},stationFourStatisticsMatches=n,stationStatisticsDifferences=statdiff,regionalVillageComparisons=len(rv),regionalVillageDifferences=villageDiff,regionalPrintedLabelsDiffer=var,originalPositiveSpecialRowsWithCompositeLabel=groups,originalPositiveSpecialRowsWithPriorScopeDifference=chg,originalPositiveSpecialRowsWithScopeUnresolvedInPriorResearch=pos,scopeDisposition='Original per-ballot exact labels retained; no change to prior village mapping without official selection-scope adjudication.'))
 print(c,n,len(statdiff),len(rv),len(villageDiff),len(var),groups,len(chg),len(pos))
