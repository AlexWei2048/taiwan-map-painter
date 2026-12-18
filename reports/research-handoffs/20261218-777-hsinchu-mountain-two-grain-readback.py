# Run in an empty directory. Fetch original gzips from fixed research #777 head and checkout/live JSON from the two fixed paths recorded in the receipt; use filenames shown in proof/public. The script never writes formal data.
import collections,gzip,hashlib,json,pathlib,unicodedata
base=pathlib.Path('.')
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
blob=lambda p:hashlib.sha1(f'blob {p.stat().st_size}\0'.encode()+p.read_bytes()).hexdigest()
gov='2026-council-mountain-10004'
rep='2026-council-reporting-10004-mountain-expanded'
sources=sorted(base.glob('*.json.gz'))
proof={f.name:{'sha256':sha(f),'gitBlob':blob(f)} for f in sources}
for name in (gov,rep):assert (base/f'{name}.json').read_bytes()==(base/f'{name}.live.json').read_bytes()
prod=json.load(open(gov+'.json')); units=json.load(open(rep+'.json'))['units']
m={(s['contestId'],s['station']):s for s in prod['stations']};assert len(m)==len(prod['stations'])==492
norm=lambda ss:unicodedata.normalize('NFC',ss).strip()
def key(c,t,m):return c,norm(t),tuple(sorted(norm(v) for v in m))
um=collections.defaultdict(list)
for u in units:um[key(u['contestId'],u['townOfficial'],u['originalMembers'])].append(u)
out={'baselineMain':'276c27b0626ef9f3568b77430d2347efcbbdc724','researchPR':777,'researchHead':'6afd299f2729b83686d532fa6356cc22db15bd2c','scope':'read-only overlap check; public station archive versus fixed research, and co-grain printed unit labels only','proof':proof,'public':{k:{'sha256':sha(base/f'{k}.json'),'gitBlob':blob(base/f'{k}.json')} for k in (gov,rep)},'districts':{},'closuresApproved':[],'productionNet':0}
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
allkeys=set()
for i in (13,14):
 s=json.load(gzip.open(f'{i}-station-evidence.json.gz'));t=json.load(gzip.open(f'{i}-taiwanvotes-original-village-units.json.gz'));c=s['contestId'];kk=set();checked=0;zeros=0;workzeros=0;county=[0]*4; reasons=collections.Counter(); unresolved=[0,0]; mismatches=[]; unmatched=[]
 for x in s['stations']:
  look=(c,x['station']); assert look not in kk; kk.add(look)
  y=m[look]; assert x['town']==y['townOfficial'],look
  val=[y['statistics'][k] for k in fields];assert x['statistics']==val and val[1]==val[2]+val[3] and val[0]>=val[1],look
  county=[a+b for a,b in zip(county,val)]
  pv={int(z[1]):int(z[2]) for z in y['votes']};assert len(pv)==len(y['votes'])
  if x['candidateVotes'] is None:
   assert val==[0,0,0,0] and all(v==0 for v in pv.values()),look
   zeros+=1;workzeros+=len(pv)
  else:
   ov={int(z[1]):int(z[4].replace(',','')) for z in x['candidateVotes']}
   assert len(ov)==len(x['candidateVotes']) and pv==ov and sum(ov.values())==val[2],look
   checked+=len(ov)
  if x['status']=='scope_unresolved':unresolved[0]+=1;unresolved[1]+=val[2]
 for x in t:
  scope=key(c,x['town'],x['villages']);matches=um.get(scope,[])
  if len(matches)!=1:
   reasons['no_unique_same_printed_label_group']+=1
   unmatched.append(dict(town=x['town'],originalLabel=x['originalLabel'],members=x['villages'],researchVotes=[dict(candidateId=y['candidateId'],number=y['number'],votes=y['votes']) for y in x['votes']],formalComparableCount=len(matches),doNotImport=True))
   continue
  p={z['candidateId']:z['votes'] for z in x['votes']}; r=matches[0]['candidateVotesControlOnly']
  if p==r:reasons['same_group_same_vote_controls']+=1
  else:
   reasons['same_group_different_controls_not_a_conflict_without_scope']+=1
   mismatches.append(dict(town=x['town'],label=x['originalLabel'],tvVotes=sum(p.values()),printedWorkbookVoteControl=sum(r.values()),reportingKey=matches[0]['reportingKey']))
 allkeys |= kk
 out['districts'][str(i)]={'stations':len(kk),'fourStatisticsMatched':len(kk)*4,'originalWebCandidateCellsMatched':checked,'webCandidateCellsNotCollectedBecauseZeroElectorateStations':zeros,'separateExactWorkbookPrintedZeroCellsNotCountedInWebMatch':workzeros,'countyTotals':county,'originalTaiwanVotesReportingGroups':len(t),'originalTaiwanVotesCandidateCells':sum(len(x['votes']) for x in t),'reportingComparison':dict(reasons),'scopeUnresolvedStations':unresolved[0],'scopeUnresolvedValidVotes':unresolved[1],'differentControlExamples':mismatches,'unmatchedOriginalLabels':unmatched}
assert allkeys==set(m)
assert sum(x['originalWebCandidateCellsMatched'] for x in out['districts'].values())==1679
assert sum(x['scopeUnresolvedStations'] for x in out['districts'].values())==187
assert sum(x['scopeUnresolvedValidVotes'] for x in out['districts'].values())==585
out['limits']=['TaiwanVotes data have the same central election source. Printed-group vote control comparison does not certify village boundaries or voter jurisdiction.','Precinct-level publication already complete for these rows; do not re-import.','11/19 signed attachment and legal scope not resolved. No inferred apportionment.']
print(json.dumps(out,ensure_ascii=False,indent=2))
