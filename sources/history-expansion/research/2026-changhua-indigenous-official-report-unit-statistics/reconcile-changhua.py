"""Cross-reconcile official XLS reporting units; never infer legal scope."""
from pathlib import Path
from hashlib import sha256
from collections import Counter,defaultdict
import gzip,json,re,sys
R=lambda p:json.loads(gzip.decompress(Path(p).read_bytes()))
K='registered_voters ballots_cast valid_votes invalid_votes'.split()
code=sys.argv[1] if len(sys.argv)>1 else '10007'
city,n,nstations={'10007':('彰化縣',783,1087),'64000':('高雄市',803,2089),'67000':('臺南市',798,1563),'66000':('臺中市',796,1980),'63000':('臺北市',786,1790),'68000':('桃園市',790,1479)}[code]
o=Path('results-'+code);o.mkdir(exist_ok=True)
def W(n,x):
 p=o/n; b=(json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()
 p.write_bytes(gzip.compress(b,mtime=0) if p.suffix=='.gz' else b)
def norm(s):
 a=re.split('[、，,]',s.strip('、'))
 assert all(a) and len(set(a))==len(a),s
 return tuple(sorted(a))
inputs=[f'ref/{n}-station-ballot-statistics.json.gz',f'ref/{n}-original-village-units.json.gz']
oldSt,oldUnits=map(R,inputs)
S={(r['contestId'],r['station']):r for r in oldSt};assert len(S)==nstations*2
U={(r['contestId'],r['town'],tuple(sorted(r['memberVillages']))):r for r in oldUnits};assert len(U)==len(oldUnits)
V=defaultdict(Counter);T=defaultdict(Counter);G=defaultdict(list);cityStats=Counter()
for p in sorted(Path('out-council').glob(f'{code}-*-precinct.json.gz')):
 for a in R(p):
  if a['electorate']=='regional':continue
  key=a['contestId'],a['station'];b=S.pop(key)
  assert b['town']==a['townOriginal'] and b['electorate']==a['electorate'],(code,key)
  stat={f:a['statistics'][f] for f in K}
  assert stat==b['statistics'],(code,key,stat,b['statistics'])
  cityStats.update(stat)
  k=(key[0],b['town'],norm(''.join(a['villageOriginalLines'])))
  V[k].update(a['candidateVotes']);T[k].update(stat)
  G[k].append(dict(station=key[1],worksheet=a['originalSheet'],excelRows=a['originalExcelRows'],originalLabelLines=a['villageOriginalLines'],priorScopeStatus=b.get('scopeStatus')))
assert not S
new=[];held=[];confirmed=[];prevConflict=[]
for k in sorted(set(G)|set(U)):
 u=U.get(k); v=V.get(k); st=T.get(k)
 prevStats=u.get('fullyMappedStatistics') if u else None
 row=dict(electionDate='2026-11-28',countyCode=code,office='council',electorate=(u['electorate'] if u else None),contestId=k[0],town=k[1],unit='village' if len(k[2])==1 else 'composite_villages',originalMembers=k[2],candidateVotes=v,statistics=st,priorCandidateVotes=u.get('candidateVotes') if u else None,priorCandidateSource=u.get('candidateSource') if u else None,priorIdentifiedMapRefs=u.get('referenceMapIds') if u else None,priorMappingStatus=u.get('mappingStatus') if u else None,previousPartiallyMappedStatistics=u.get('mappedPrecinctStatistics') if u else None,previousFullyMappedStatistics=prevStats,originalWorksheetSources=G.get(k,[]),verifiedExactElectionDayLegalNeighborhoodOrBoundary=False)
 exactCandidate=u is not None and k in G and v==u['candidateVotes']
 if prevStats is None and exactCandidate:
  new.append(dict(status='exact_original_reporting_unit_candidate_reconciliation_review_for_import',**row))
 elif exactCandidate and st==prevStats:
  confirmed.append(k)
 elif prevStats is not None:
  prevConflict.append(dict(status='preserve_previous_review_new_report_conflict_do_not_replace',**row))
 else:held.append(dict(status='source_values_or_original_group_do_not_match_not_for_import',**row))
base=json.loads(Path(f'out-council/{code}-reconciliation.json').read_bytes())
summary=dict(city=city,newUnits=len(new),newFields=len(new)*4,newCompositeUnits=sum(u['unit']!='village' for u in new),newExplicitZeroElectorate=sum(not u['statistics']['registered_voters'] for u in new),newEffective=sum(u['statistics']['valid_votes'] for u in new),confirmedOldUnits=len(confirmed),oldConflictsNotOverwritten=len(prevConflict),otherHeld=len(held),positiveElectorateHeld=sum((r['statistics'] or {}).get('registered_voters',0)>0 for r in held+prevConflict),stationStatsCompared=len(oldSt),priorOriginalUnitRecords=len(oldUnits),ballotSheets={k:v for k,v in base['ballotSheets'].items() if any(x['contestId'].endswith(':'+re.search('[0-9]+',k).group().zfill(2)) for x in oldSt)},workbook=base['workbook'],zipSha256=base['zipSha256'],member=base['member'],memberSha256=base['memberSha256'],referenceSHA256={f:sha256(Path(f).read_bytes()).hexdigest() for f in inputs})
W('new-original-report-unit-statistics.json.gz',new); W('scope-and-reporting-differences.json.gz',dict(held=held,prevConflict=prevConflict)); W('metrics-and-sources.json',summary)
print({k:v for k,v in summary.items() if k not in {'ballotSheets','referenceSHA256'}})
