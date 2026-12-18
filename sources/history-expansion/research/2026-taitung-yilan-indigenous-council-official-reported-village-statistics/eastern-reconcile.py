"""Reconcile only the original reporting geography; never estimate village assignment."""
import json,gzip,re
from collections import Counter,defaultdict
from pathlib import Path
from hashlib import sha256
R=lambda p:json.loads(gzip.decompress(Path(p).read_bytes()))
K='registered_voters ballots_cast valid_votes invalid_votes'.split()
o=Path('out-eastern');o.mkdir(exist_ok=True)
def write(n,a):
 b=(json.dumps(a,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()
 (o/n).write_bytes(gzip.compress(b,mtime=0) if n.endswith('.gz') else b)
for c,n in [('10014',806),('10002',807)]:
 oldinputs=[f'council-ref/{n}-{f}.json.gz' for f in ['station-scope-evidence','village-original-votes-and-evidence']]
 st,vl=map(R,oldinputs)
 d={ (r['contestId'],r['station']):r for r in st }
 g=defaultdict(Counter);ss=defaultdict(Counter);rows=defaultdict(list)
 def norm(s):
  arr=re.split('、|，|,',s.strip('、')); assert all(arr) and len(arr)==len(set(arr)),s
  return tuple(sorted(arr))
 for p in sorted(Path('out-council').glob(f'{c}-*-precinct.json.gz')):
  for a in R(p):
   if a['electorate']=='regional':continue
   k=(a['contestId'],a['station']);b=d.pop(k)
   assert b['town']==a['townOriginal'] and b['candidateVotes']==a['candidateVotes'],(k,a,b)
   assert b['statistics']=={f:a['statistics'][f] for f in K}, (k,a,b)
   key=(a['contestId'],a['townOriginal'],norm(''.join(a['villageOriginalLines'])))
   g[key].update(a['candidateVotes']); ss[key].update({f:a['statistics'][f] for f in K})
   rows[key].append(dict(station=a['station'],originalSheet=a['originalSheet'],originalExcelRows=a['originalExcelRows'],villageOriginalLines=a['villageOriginalLines']))
 assert not d
 old={}
 for r in vl:
  k=(r['contestId'],r['town'],tuple(sorted(r['memberVillages'])))
  assert k not in old
  old[k]=r
 added=[];diff=[];confirmed=0
 for k,b in sorted(old.items()):
  cecr=dict(contestId=k[0],town=k[1],originalReportedMemberLabels=k[2],unit='village' if len(k[2])==1 else 'composite_villages',candidateVotes=g.get(k),villageCandidatePrior=b['candidateVotes'],statistics=ss.get(k),officialVillageCodesPrior=b.get('officialVillageCodes'),priorResearchPR=n,priorStatistics=b['statistics'],electionDate='2026-11-28',countyCode=c,office='council',electorate=b['electorate'],originalTable='縣表3-2',originalStationRows=rows.get(k,[]),exactBoundaryOrNeighborhoodScopeVerified=False)
  if k in g and g[k]==b['candidateVotes']:
   if b['statistics'] is None:
    cecr['sourceUnitStatus']='exact_candidate_reconciliation_reported_unit_only'
    added.append(cecr)
   elif ss[k]==b['statistics']:confirmed+=1
   else:diff.append(dict(type='prior_four_statistics_difference',**cecr))
  else:
   diff.append(dict(type='candidate_values_differ_or_original_label_missing',**cecr))
 only=[dict(contestId=k[0],town=k[1],originalReportedMemberLabels=k[2],candidateVotes=g[k],statistics=ss[k],originalStationRows=rows[k]) for k in sorted(set(g)-set(old))]
 assert len(old)==len(added)+len(diff)+confirmed
 assert sum(vals['valid_votes'] for vals in ss.values())==sum(r['statistics']['valid_votes'] for r in st)
 assert [len(added),confirmed,len(diff),len(only)] == ([278,0,0,0] if c=='10014' else [255,193,3,32])
 write(c+'-new-report-unit-statistics.json.gz',added)
 write(c+'-retain-coverage-differences.json.gz',dict(discrepancies=diff,cecWorkbookOnly=only))
 hashes={f:sha256(Path(f).read_bytes()).hexdigest() for f in oldinputs}
 src=json.loads(Path(f'out-council/{c}-reconciliation.json').read_bytes())
 write(c+'-metrics-and-sources.json',dict(newReportingUnits=len(added),newFourFields=4*len(added),newEffective=sum(v['statistics']['valid_votes'] for v in added),oldUnitsConfirmed=confirmed,discrepancies=len(diff),workbookOnlyUnits=len(only),stationsByBallotCompared=len(st),referenceHashes=hashes,workbook=src['workbook'],zipSha256=src['zipSha256'],member=src['member'],memberSha256=src['memberSha256']))
