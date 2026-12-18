# Run in an isolated folder with #786 fixed research gzips, 11/11 official PDF and four main/Pages reporting assets using the filenames in the receipt.
import json,gzip,collections,hashlib,pathlib
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
blob=lambda p:hashlib.sha1(f'blob {p.stat().st_size}\0'.encode()+p.read_bytes()).hexdigest()
names=('station-ballot-statistics','original-village-units','reconciliation')
S,U,R=[json.load(gzip.open(n+'.json.gz')) for n in names]
fn=('plains','plains-positive-expanded','mountain','mountain-positive-expanded')
for n in fn:assert pathlib.Path(n+'.json').read_bytes()==pathlib.Path(n+'.live.json').read_bytes()
assert sha(pathlib.Path('amendment.pdf'))=='ba168a2d79cdb165ade49f8ce2dc153bd1209c110d64cf291674da26073b7f9b'
key=lambda c,t,v:(c,t,tuple(sorted(v)))
p={}
for n in fn:
 for u in json.load(open(n+'.json'))['units']:
  k=key(u['contestId'],u['townOfficial'],u['originalMembers'])
  if k in p:assert p[k]['statisticsAfter']==u['statisticsAfter'] and p[k]['candidateVotesControlOnly']==u['candidateVotesControlOnly'],k
  p[k]=u
m={key(u['contestId'],u['town'],u['memberVillages']):u for u in U};assert len(m)==len(U)==893
stations={(s['contestId'],s['station']):s for s in S};assert len(stations)==len(S)==3580
fields=('registered_voters','ballots_cast','valid_votes','invalid_votes')
present={}; missing={}; zero={}; crossings={}
for x in R:
 c=x['contestId']; pairs=collections.defaultdict(dict); de={}
 for l in x['relocationEvidence']:
  k=(l['town'],l['village']);assert l['mode'] not in pairs[k]
  pairs[k][l['mode']]=l['station']
 for k,v in pairs.items():
  assert set(v)=={'relocated_here','excluded'} and v['relocated_here'] != v['excluded']
  new=stations[(c,v['relocated_here'])]; assert new['statistics']['registered_voters']>0
  match=[(q,u) for q,u in m.items() if q[0]==c and q[1]==k[0] and k[1] in q[2] and v['relocated_here'] in u['mappedStationNumbers']]
  assert len(match)==1
  group,u=match[0]
  de[k]=dict(town=k[0],village=k[1],originalStation=v['excluded'],destinationStation=v['relocated_here'],formalMatchingGroup=group in p and p[group]['statisticsAfter']==u['fullyMappedStatistics'] and p[group]['candidateVotesControlOnly']==u['candidateVotes'])
 crossings[c]=list(de.values())
for k,u in m.items():
 ss=u['fullyMappedStatistics']
 if ss is None:
  assert sum(u['candidateVotes'].values())==0
  zero[k]=u; continue
 vals=[stations[(k[0],n)]['statistics'] for n in u['mappedStationNumbers']]
 assert len(vals)>0 and all(sum(v[f] for v in vals)==ss[f] for f in fields)
 assert sum(u['candidateVotes'].values())==ss['valid_votes'] and ss['ballots_cast']==ss['valid_votes']+ss['invalid_votes']
 if k not in p:missing[k]=u
 else:
  assert ss==p[k]['statisticsAfter'] and u['candidateVotes']==p[k]['candidateVotesControlOnly'],k
  present[k]=u
assert len(present)+len(missing)==885 and len(zero)==8
out=dict(schemaVersion=1,baselineMain='8ec928ddd85682610eb7f69b2eea5afc93cb7bc9',researchPR=786,researchHead='5abf8d40f1c930caaddbe0190bfefe4bb7407aed',originalPDF={'url':'https://web.cec.gov.tw/api/file/ce11a7bc-9795-4e72-a299-5ed970f4643b.pdf','sha256':sha(pathlib.Path('amendment.pdf'))},fixedProof={n:{'sha256':sha(pathlib.Path(n+'.json.gz')),'blob':blob(pathlib.Path(n+'.json.gz'))} for n in names},formalAssets={n:{'sha256':sha(pathlib.Path(n+'.json')),'blob':blob(pathlib.Path(n+'.json'))} for n in fn},counts={'stationRecordsInResearch':len(S),'originalGroupsInResearch':len(U),'existingComparableStatisticsGroups':len(present),'candidateOnlyNotFoundInFourComparablePublishedAssets':len(missing),'zeroCandidateGroupsWithoutStats':len(zero)},crossings=crossings,eligibleForFollowup={c:sum(k[0]==c for k in missing) for c in crossings},scope='Research original printed unit controls only; absence in the four selected public reporting assets is not a final gap determination.',limits=['No inferred legal boundaries or vote allocation.','No automatic import, require current official workbook same-grain independent replay and check other published paths.'],productionNet=0,closureApproved=False)
print(json.dumps(out,ensure_ascii=False,indent=2))
hold=[]
for k,u in sorted(missing.items()):
 hold.append(dict(contestId=k[0],town=k[1],members=list(k[2]),originalLabel=u['rawVillageLabel'],statistics=u['fullyMappedStatistics'],candidateVotesControlOnly=u['candidateVotes'],stationReferences=u['mappedStationNumbers'],scope='research_only_original_reporting_unit',requiresOfficialWorkbookReadback=True))
with gzip.GzipFile(filename='held-review-candidate.json.gz',mode='wb',mtime=0) as w:
 w.write((json.dumps(hold,ensure_ascii=False,separators=(',',':'))+'\n').encode())
