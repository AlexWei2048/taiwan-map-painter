from pathlib import Path
import csv,gzip,json,re,sys,hashlib
from collections import defaultdict,Counter
from html import unescape
J=lambda f:json.load(open(f,encoding='utf-8'))
def R(f):
 return csv.DictReader(gzip.open(f,'rt',encoding='utf-8-sig') if f.endswith('.gz') else open(f,encoding='utf-8-sig'))
def norm(s):return re.sub(r'\s+','',unescape(re.sub(r'<[^>]*>','',s or '')))
def num(x):return int(x.replace(',',''))
def dj(d):return f'council:{C}:{int(d.rsplit(":",1)[-1]):02}'
K='registered_voters ballots_cast valid_votes invalid_votes'.split()
def total(rows,key):
 c=Counter(dict.fromkeys(K,0) if key=='statistics' else {})
 for r in rows:c.update(r[key])
 return dict(c)
src=J('sources.json')
for f,x in src.items():assert hashlib.sha256(Path(f).read_bytes()).hexdigest()==x['sha256'],f
C=sys.argv[1]
spec={'10002':('宜蘭縣',713,720,3,436),'10014':('臺東縣',708,707,10,236),'10015':('花蓮縣',722,727,6,344)}
county,sp,vp,wanted,station_count=spec[C]
def input_file(pr):
 f,=[f for f in src if f.startswith(str(pr)+'-')];return f
S=defaultdict(dict);V=defaultdict(dict);cid_index=defaultdict(dict);ctown={}
for i,r in enumerate(R(input_file(sp)),2):
 e=r.get('ballot') or r.get('electorate')
 if e not in ('plains','mountain') or r['office']!='council':continue
 assert r['county_code']==C and r['election_date']=='2026-11-28'
 d=dj(r.get('district_id') or r['district']);s=r['station'];t=r.get('town_name') or r['town_raw']
 x={k:num(r[k]) for k in K}
 assert x[K[0]]>=x[K[1]]==x[K[2]]+x[K[3]]
 assert s not in S[d]
 S[d][s]=dict(station=s,town=t,electorate=e,statistics=x,officialStatisticsPage=r.get('source_url') or 'https://vote.cec.gov.tw/2026-local/zh-TW/'+r['source_file'],priorStatisticsCsvRow=i)
 ctown[d,t]=e
for i,r in enumerate(R(input_file(vp)),2):
 d=dj(r.get('district_id') or r['district']);s=r['station'];e=r.get('ballot') or r.get('electorate');n=r.get('candidate_number') or r['ballot_number'];c=r.get('candidate_id') or r['candidacy_id']
 assert r['county_code']==C and r['election_date']=='2026-11-28' and r['office']=='council'
 p=S[d][s];assert (e,r.get('town_name') or r['town_raw'])==(p['electorate'],p['town'])
 assert n not in V[d,s]
 V[d,s][n]=dict(id=c,votes=num(r['votes']),name=r['candidate_name_raw'],officialCandidatePage=r.get('source_url') or 'https://vote.cec.gov.tw/2026-local/zh-TW/'+('T2' if e=='plains' else 'T3')+'/'+r['source_file'],priorCandidateCsvRow=i)
 if n in cid_index[d]:assert cid_index[d][n]==(c,r['candidate_name_raw'])
 cid_index[d][n]=(c,r['candidate_name_raw'])
assert len(S)==wanted and sum(map(len,S.values()))==2*station_count==len(V)
T={d['deptCode']:d['deptName'] for d in J('deptLi.json')['depts']}
G={(d['deptName'],v['liName']):C+d['deptCode']+v['liCode'] for d in J('deptLi.json')['depts'] for v in d['lis']}
M=defaultdict(lambda:defaultdict(list))
generic={z:src['scope'+z+'.json']['sha256']==src['scope01.json']['sha256'] for z in ('02','03')}
for c,tag,e in [('03','平地','plains'),('02','山地','mountain')]:
 for d in J('scope'+c+'.json')['depts']:
  t=T[d['deptCode']]
  for v in d['lis']:
   n=v['liName'];assert (t,n) in G
   for s in v['tboxs']:
    text=norm(s['ScopeLiName']);mode='exclusion' if f'不含{tag}原住民議員' in text else 'relocation' if f'{tag}原住民議員異動至本所' in text else 'listed'
    assert mode!='listed' or text==norm(n),(C,e,s,n)
    M[e][s['tboxNo']].append(dict(town=t,village=n,scopeRaw=s['ScopeLiName'],neighborRaw=s.get('neighbor'),mode=mode))
actual={s for x in S.values() for s in x}
assert len(actual)==station_count and all(set(m)<=actual for m in M.values())
tv=defaultdict(dict);where=defaultdict(dict);diffs={};group_conflicts=[]
for e,tag in [('plains','平地'),('mountain','山地')]:
 f=tag+'.csv'
 for i,r in enumerate(R(f),2):
  d=dj(re.search(r'第(\d+)選舉區',r['選區'])[1]);t=r['鄉鎮市區'];s=r['村里'];n=r['號次'];g=(t,s)
  assert r['屆期']=='2026' and r['縣市']==county and ctown[d,t]==e
  cand,raw=cid_index[d][n]
  if norm(raw)!=norm(r['候選人']):diffs[d,n]=dict(contestId=d,number=n,officialRawName=raw,taiwanVotesRawName=r['候選人'],scope='retain aliases; do not change names')
  v=tv[d].setdefault(g,{})
  assert n not in v
  v[n]=dict(candidateId=cand,votes=num(r['得票數']),line=i,file=f,nameRaw=r['候選人'],partyRaw=r['政黨'])
for d,units in tv.items():
 for g,rs in units.items():
  assert rs.keys()==cid_index[d].keys()
  for n in g[1].split('、'):
   assert (g[0],n) in G
   assert (g[0],n) not in where[d]
   where[d][g[0],n]=g
amend={r['station']:r for r in J(input_file(721))['records']} if C=='10002' else {}
notes=J(input_file(693)) if C=='10015' else {}
paper={r['station']:r for r in notes.get('precincts',[])}
taitung={r['station']:r for r in R(input_file(702)) if r['mountain_note_raw']} if C=='10014' else {}
ledger=[];derived=[];agg_report=[]
m=J('history-2026.json');byid={r['contest_id']:r for r in m['contests']}
for d,ss in sorted(S.items()):
 e=next(iter(ss.values()))['electorate'];z='03' if e=='plains' else '02'
 stats=total(ss.values(),'statistics');assert stats=={k:byid[d][k] for k in K},(C,d,stats)
 gslots=defaultdict(list);unknown=defaultdict(list);allrows=[];gdata=[]
 for s,r in sorted(ss.items()):
  t=r['town'];v=V[d,s];assert v.keys()==cid_index[d].keys()
  vts={x['id']:x['votes'] for x in v.values()}
  assert sum(vts.values())==r['statistics']['valid_votes'],(C,d,s,vts,r)
  p=M[e].get(s,[]);assert all(x['town']==t for x in p),(d,s,p,t)
  members=sorted({x['village'] for x in p if x['mode']!='exclusion'})
  evidenceMode='ballot_specific_cec_profile'
  if not members and s in paper and not p:
   pr=paper[s]
   n=norm(pr['indigenousVillagePrinted'])
   # The county's explicit indigenous column is not the general-voter label.
   # Only a single named village, with no special relocation note, can
   # supplement a row absent entirely from the separate online profile.
   if not norm(pr['notePrinted']) and (t,n) in G:
    members=[n]
    evidenceMode='county_paper_explicit_indigenous_column'
  gw={where[d].get((t,n)) for n in members}
  g=next(iter(gw)) if len(gw)==1 and None not in gw else None
  reason=None
  if not r['statistics'][K[0]]:reason='zero_electorate'
  elif generic[z]:reason='official_ballot_scope_identical_byte_for_byte_to_general'
  elif s in amend:reason='signed_scope_amendment_requires_confirmation'
  elif s in notes.get('indigenousNoteStations',[]) and e=='mountain':
   pr=paper[s]
   pset={norm(x) for x in pr['indigenousVillagePrinted'].split('\n') if x.strip()}
   if pset!=set(map(norm,members)):reason='paper_indigenous_note_disagrees'
  if not reason and not g:reason='missing_scope_or_crosses_original_csv_units'
  chosen=(g[1] if not reason else None)
  ev={}
  if s in amend:ev={'novemberAmendment':amend[s]}
  if s in paper:ev={'countyPaperPrecinctPage':paper[s]['page'],'countyPaperIndigenousVillage':paper[s]['indigenousVillagePrinted'],'countyPaperSpecialNote':paper[s]['notePrinted']}
  if s in taitung:ev={'countyPaperSpecialNote':{k:taitung[s][k] for k in ['physical_pdf_page','mountain_note_raw','mountain_village_raw','mountain_neighborhood_raw']}}
  st=dict(**r,electionDate='2026-11-28',countyCode=C,office='council',contestId=d,unit='precinct',candidateVotes=vts,ballotScopeSource='scope'+z+'.json',scopeRecords=p,scopeMembers=members,scopeEvidenceMode=(None if reason else evidenceMode),originalUnitCandidate=chosen,holdReason=reason,priorCandidateCsvRows={x['id']:x['priorCandidateCsvRow'] for x in v.values()},officialCandidatePage=next(iter(v.values()))['officialCandidatePage'],**ev)
  allrows.append(st)
  if chosen:gslots[t,chosen].append(st)
  if reason and reason!='zero_electorate':unknown[t].append(st)
 for g,vr in sorted(tv[d].items()):
  t,raw=g;names=raw.split('、');ssub=gslots[g]; vts={r['candidateId']:r['votes'] for r in vr.values()}; match=bool(ssub) and total(ssub,'candidateVotes')==vts
  if match and not unknown[t]:state='candidate_by_candidate_and_statistics_reconciled'
  elif match:state='candidate_match_but_other_stations_unresolved_in_town'
  elif ssub:state='candidate_tally_disagrees_with_scope_aggregation'
  elif any(vts.values()):state='village_source_only_unassigned_station_statistics'
  else:state='original_candidate_zero_without_mapped_station_statistics'
  if ssub and not match:
   group_conflicts.append(dict(contestId=d,town=t,originalUnit=raw,taiwanVotes=vts,officialPrecinctDerived=total(ssub,'candidateVotes'),stations=[r['station'] for r in ssub]))
  subs=total(ssub,'statistics') if ssub else None
  gdata.append(dict(electionDate='2026-11-28',countyCode=C,office='council',contestId=d,electorate=e,town=t,rawVillageLabel=raw,memberVillages=names,officialVillageCodes=[G[t,n] for n in names],unit='combined_villages' if len(names)>1 else 'village',candidateVotes=vts,originalCsvRows={r['candidateId']:r['line'] for r in vr.values()},originalCsvFile=next(iter(vr.values()))['file'],evidenceMappedStations=[r['station'] for r in ssub],unverifiedScopeMatchedStatistics=subs,statistics=subs if state=='candidate_by_candidate_and_statistics_reconciled' else None,mappingStatus=state))
 for t in sorted({r['town'] for r in ss.values()}):
  a=total((r for r in allrows if r['town']==t),'candidateVotes')
  b=total((r for r in gdata if r['town']==t),'candidateVotes')
  assert a==b,(C,d,t,a,b)
 assert total(gdata,'candidateVotes')==total(allrows,'candidateVotes')
 distr={r['candidateId']:r['votes'] for r in m['rows'] if r['candidateId'].startswith(d+':') and r['level']=='district'}
 assert distr==total(allrows,'candidateVotes'),(d,distr,total(allrows,'candidateVotes'))
 counts=Counter(r['mappingStatus'] for r in gdata)
 hold=total((r for r in allrows if r['holdReason'] not in (None,'zero_electorate')),'statistics')
 ok=total((r for r in gdata if r['statistics']),'statistics')
 agg_report.append(dict(contestId=d,electorate=e,statistics=stats,stationBallotRows=len(allrows),rawVillageUnits=len(gdata),combinedUnits=sum(r['unit']=='combined_villages' for r in gdata),candidateCells=sum(len(r['candidateVotes']) for r in gdata),unresolvedStationRows=sum(map(len,unknown.values())),unresolvedStationStatistics=hold,reconciledVillageUnitStatistics=ok,villageStatuses=dict(counts),genericScopeProfile=generic[z]))
 ledger+=allrows;derived+=gdata
out=Path('out');out.mkdir(exist_ok=True)
def w(name,x):
 b=(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n').encode()
 (out/name).write_bytes(gzip.compress(b,mtime=0) if name.endswith('.gz') else b)
metric=dict(county=C,physicalPrecincts=station_count,contests=wanted,stationBallotRows=len(ledger),rawVillageUnits=len(derived),combinedVillageUnits=sum(r['unit']=='combined_villages' for r in derived),candidateCells=sum(len(r['candidateVotes']) for r in derived),reconciledVillageUnits=sum(r['statistics'] is not None for r in derived),unresolvedStationRows=sum(x['unresolvedStationRows'] for x in agg_report),unresolvedStationValidVotes=sum(x['unresolvedStationStatistics']['valid_votes'] for x in agg_report),candidateGroupConflicts=len(group_conflicts),candidateRawNameDifferences=len(diffs),genericDigitalProfiles=generic,paperIndigenousColumnMappings=sum(r['scopeEvidenceMode']=='county_paper_explicit_indigenous_column' for r in ledger),exactElectionDayGeometryVerified=False,countySubtotals=agg_report)
w('metrics.json',metric);w('station-scope-evidence.json.gz',ledger);w('village-original-votes-and-evidence.json.gz',derived);w('differences.json.gz',dict(rawNames=list(diffs.values()),candidateGroupConflicts=group_conflicts))
print(json.dumps({k:v for k,v in metric.items() if k!='countySubtotals'},ensure_ascii=False))
