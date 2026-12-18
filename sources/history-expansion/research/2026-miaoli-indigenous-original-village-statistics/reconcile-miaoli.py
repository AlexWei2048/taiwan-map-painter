from pathlib import Path
from hashlib import sha256
from collections import Counter,defaultdict
import csv,gzip,json,re
K='registered_voters ballots_cast valid_votes invalid_votes'.split()
R=lambda p:json.loads(gzip.decompress(Path(p).read_bytes()))
result=Path('results-miaoli');result.mkdir(exist_ok=True)
def W(n,x):
 p=result/n; b=(json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()
 p.write_bytes(gzip.compress(b,mtime=0) if p.suffix=='.gz' else b)
def norm(s):
 a=re.split('[、，,]',s.strip('、'));assert all(a) and len(set(a))==len(a),s
 return tuple(sorted(a))
b=json.loads(Path('out-council/10005-reconciliation.json').read_bytes())
D={d:{num:r['candidateId'] for num,r in b['ballotSheets'][f'第{d}選舉區']['candidates'].items()} for d in (7,8)}
tv={};fns=sorted(Path('ref').glob('*苗栗縣.csv'));assert len(fns)==2
for f in fns:
 with f.open(encoding='utf-8-sig',newline='') as h:
  for line,r in enumerate(csv.DictReader(h),2):
   assert r['縣市']=='苗栗縣' and r['屆期']=='2026'
   d=int(re.fullmatch(r'苗栗縣第(\d+)選舉區',r['選區'])[1]);id=D[d][r['號次']]
   key=(f'council:10005:{d:02}',r['鄉鎮市區'],norm(r['村里']))
   cell=tv.setdefault(key,dict(file=f.name,label=r['村里'],candidateVotes={},csvRows={}))
   assert id not in cell['candidateVotes'] and cell['file']==f.name and cell['label']==r['村里']
   cell['candidateVotes'][id]=int(r['得票數'].replace(',',''));cell['csvRows'][id]=line
statPrior=Path('ref/731-station-voting-statistics.csv.gz');votePrior=Path('ref/738-station-candidate-votes.csv.gz')
with gzip.open(statPrior,'rt',newline='') as h:
 ss={ (r['district_id'],r['station']):r for r in csv.DictReader(h) if r['office']=='council' and r['ballot'] in ('plains','mountain') }
assert len(ss)==1016
vv=defaultdict(dict)
with gzip.open(votePrior,'rt',newline='') as h:
 for r in csv.DictReader(h):
  k=r['district_id'],r['station'];assert r['candidate_id'] not in vv[k]
  vv[k][r['candidate_id']]=int(r['votes'].replace(',',''))
nCandidate=len(vv);missingZero=0
V=defaultdict(Counter);T=defaultdict(Counter);G=defaultdict(list)
for d in (7,8):
 rows=R(f'out-council/10005-{d:02}-precinct.json.gz')
 assert len(rows)==508
 for a in rows:
  k=(a['contestId'],a['station']); prior=ss.pop(k)
  assert prior['town_name']==a['townOriginal'] and all(a['statistics'][i]==int(prior[i]) for i in K),(k,prior,a)
  pv=vv.pop(k,None)
  if pv is None:
   assert not a['statistics']['registered_voters'] and not any(a['candidateVotes'].values()),k
   missingZero+=1
  else:assert pv==a['candidateVotes'],(k,pv,a['candidateVotes'])
  key=(a['contestId'],a['townOriginal'],norm(''.join(a['villageOriginalLines'])))
  V[key].update(a['candidateVotes']);T[key].update({k:a['statistics'][k] for k in K})
  G[key].append(dict(station=a['station'],sheet=a['originalSheet'],excelRows=a['originalExcelRows'],rawLabelLines=a['villageOriginalLines']))
assert not ss and not vv and nCandidate+missingZero==1016
new=[];held=[]
for key in sorted(set(G)|set(tv)):
 v=V.get(key);t=T.get(key);old=tv.get(key)
 item=dict(electionDate='2026-11-28',countyCode='10005',office='council',contestId=key[0],town=key[1],electorate='plains' if key[0].endswith(':07') else 'mountain',unit='village' if len(key[2])==1 else 'composite_villages',originalReportMemberLabels=key[2],candidateVotes=v,statistics=t,priorTaiwanVotes=old,originalWorksheetRows=G.get(key,[]),verifiedExactElectionDayNeighborhoodOrBoundary=False)
 if v is not None and old and old['candidateVotes']==v:
  new.append(dict(status='exact_original_reporting_unit_candidate_reconciliation',**item))
 else:held.append(dict(status='source_values_or_original_group_do_not_match_not_for_import',**item))
W('new-report-unit-statistics.json.gz',new);W('held-report-differences.json.gz',held)
metric=dict(newUnits=len(new),newFields=4*len(new),effective=sum(x['statistics']['valid_votes'] for x in new),newZeroElectorate=sum(not x['statistics']['registered_voters'] for x in new),newComposite=sum(x['unit']!='village' for x in new),held=len(held),heldWithOfficialElectorate=sum((x['statistics'] or {}).get('registered_voters',0)>0 for x in held),observedPrecinctBallotRows=sum(map(len,G.values())),existingStationCandidateRowsMatched=nCandidate,originalZeroElectorateStationWithoutPriorCandidateRows=missingZero,workbook=b['workbook'],zipSha256=b['zipSha256'],member=b['member'],memberSha256=b['memberSha256'],ballotHeaders={k:b['ballotSheets'][k] for k in ('第7選舉區','第8選舉區')},referenceSha256={str(f):sha256(f.read_bytes()).hexdigest() for f in [*fns,statPrior,votePrior]})
W('metrics-and-sources.json',metric)
print({k:v for k,v in metric.items() if k not in ('ballotHeaders','referenceSha256')})
