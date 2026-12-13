import gzip,json,re
from collections import defaultdict,Counter
from pathlib import Path
from hashlib import sha256
R=lambda f:json.loads(gzip.decompress(Path(f).read_bytes()))
K='registered_voters ballots_cast valid_votes invalid_votes'.split()
def W(n,d):
 Path('results').mkdir(exist_ok=True)
 p=Path('results')/n
 b=(json.dumps(d,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()
 p.write_bytes(gzip.compress(b,mtime=0) if p.suffix=='.gz' else b)
def norm(s):
 a=re.split(r'[、，,]',s.strip('、'))
 assert all(a) and len(a)==len(set(a)),a
 return tuple(sorted(a))
prev={ (r['contestId'],r['town'],tuple(sorted(r['members']))):r for r in R('ref/811-main-reviewable-village-statistics.json.gz') }
results=[];held=[];retained=[];priorCompared=[];originalCounts={}
for d,p in [(12,'776-main'),(13,'777-d13'),(14,'777-d14')]:
 station=R(f'ref/{p}-station-evidence.json.gz')
 originals=R(f'ref/{p}-taiwanvotes-original-village-units.json.gz')
 sh=R(f'out-council/10004-{d:02}-precinct.json.gz'); cid=station['contestId'];refs={x['station']:x for x in station['stations']}
 assert len(refs)==len(sh)=={12:492,13:349,14:143}[d]
 g=defaultdict(Counter);s=defaultdict(Counter);proof=defaultdict(list);skip=0
 for r in sh:
  b=refs.pop(r['station'])
  assert b['town']==r['townOriginal']
  assert b['statistics']==[r['statistics'][k] for k in K],(cid,r,b)
  bv=b['candidateVotes']; nv=r['candidateVotes']
  if bv is None:
   assert not b['statistics'][0] and not any(nv.values())
   skip+=1
  else:
   assert nv=={next(c['candidateId'] for c in station['candidates'] if c['number']==x[1]):int(x[4].replace(',','')) for x in bv},(cid,r,b)
  k=(cid,r['townOriginal'],norm(''.join(r['villageOriginalLines'])))
  g[k].update(nv);s[k].update({key:r['statistics'][key] for key in K});proof[k].append(dict(station=r['station'],sheet=r['originalSheet'],excelRows=r['originalExcelRows'],rawLabelParts=r['villageOriginalLines']))
 assert not refs
 originalCounts[d]=dict(worksheetPhysicalStations=len(sh),comparedExistingCandidateRows=len(sh)-skip,genuineZeroRegisteredRows=skip,taiwanVotesUnits=len(originals),worksheetUnits=len(g))
 old={}
 for b in originals:
  y=(cid,b['town'],tuple(sorted(b['villages'])))
  assert y not in old and b['villages'];old[y]=b
 for y,b in sorted(old.items()):
  oldv={x['candidateId']:x['votes'] for x in b['votes']}
  row=dict(electionDate='2026-11-28',countyCode='10004',office='council',electorate=station['electorate'],contestId=cid,town=b['town'],townCode=b['townCode'],originalLabel=b['originalLabel'],memberLabels=list(y[2]),unit='village' if len(y[2])==1 else 'composite_villages',candidateVotes=g.get(y),statistics=s.get(y),priorCandidateVotes=oldv,originalWorksheetRows=proof.get(y,[]),priorReferenceMapIds=b['referenceMapIds'],exactLegalNeighborhoodOrBoundaryVerified=False)
  if y in prev:
   x=prev.pop(y);priorCompared.append(dict(**row,priorStatistics=x['statistics'],priorMatch=s.get(y)==x['statistics'] and g.get(y)==x['candidateVotes']))
   continue
  if y in g and g[y]==oldv:
   row['status']='exact_original_reporting_unit_candidate_reconciliation'
   results.append(row)
  else:held.append(dict(**row,status='source_group_or_votes_mismatch_do_not_import'))
 for y in sorted(set(g)-set(old)):
  retained.append(dict(contestId=cid,town=y[1],memberLabels=y[2],candidateVotes=g[y],statistics=s[y],originalWorksheetRows=proof[y],status='workbook_only_no_comparable_taiwanvotes_unit'))
assert not prev
W('new-reporting-unit-statistics.json.gz',results)
W('prior-811-recheck.json.gz',priorCompared)
W('held-scope-and-group-differences.json.gz',{'mismatches':held,'workbookOnly':retained})
src=json.loads(Path('out-council/10004-reconciliation.json').read_bytes())
source={f:sha256(Path(f).read_bytes()).hexdigest() for f in map(str,sorted(Path('ref').glob('*.gz')))}
summary=dict(workbookCandidatesIdentified=src['ballotSheets'],comparison=originalCounts,newUnits=len(results),newFields=4*len(results),effective=sum(x['statistics']['valid_votes'] for x in results),newCompositeUnits=sum(x['unit']!='village' for x in results),genuineZeroUnits=sum(not x['statistics']['registered_voters'] for x in results),prior811Rechecked=len(priorCompared),prior811Mismatches=sum(not x['priorMatch'] for x in priorCompared),heldDifferences=len(held),workbookOnly=len(retained),workbook=src['workbook'],zipSha256=src['zipSha256'],member=src['member'],memberSha256=src['memberSha256'],referenceSHA256=source)
W('metrics-and-source.json',summary)
print({k:v for k,v in summary.items() if k not in ['workbookCandidatesIdentified','referenceSHA256']})
print('held',[(r['contestId'],r['town'],r['originalLabel'],r['statistics']) for r in held][:20])
print('prior',[(r['contestId'],r['town'],r['originalLabel']) for r in priorCompared if not r['priorMatch']])
