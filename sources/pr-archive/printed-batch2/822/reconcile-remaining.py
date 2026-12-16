"""#822 replay and separate source-only zero candidates from mismatched aggregates."""
import collections as C,gzip,hashlib,json,re,sys,zipfile
from pathlib import Path
import xlrd
root=Path(sys.argv[1] if len(sys.argv)>1 else '.')
rd=lambda f:json.loads((root/f).read_bytes())
gz=lambda f:json.loads(gzip.decompress((root/f).read_bytes()))
h=lambda f:hashlib.sha256((root/f).read_bytes()).hexdigest()
meta=rd('pr/metrics-and-source.json');assert h('all.zip')==meta['zipSha256']
for name,sha in meta['referenceSHA256'].items():assert h(name)==sha,name
with zipfile.ZipFile(root/'all.zip') as z: blob=z.read(meta['member'])
assert hashlib.sha256(blob).hexdigest()==meta['memberSha256']
book=xlrd.open_workbook(file_contents=blob)
hist=rd('m/history-2026.json')
K=['registered_voters','ballots_cast','valid_votes','invalid_votes']
nm=lambda a:tuple(sorted(re.split(r'[、，,]',''.join(a).strip('、'))))
n=lambda x:int(str(x).replace(',',''))
live={};pubkeys=set();pubgroups=set();sha={}
for b in ('plains','mountain'):
 p=f'2026-council-reporting-10004-{b}.json'
 assert h('m/'+p)==h('pages/'+p);sha[p]=h('m/'+p)
 live[b]=rd('m/'+p)['units']
 for r in live[b]:
  pubgroups.add((r['contestId'],r['townOfficial'],tuple(sorted(r['originalMembers']))))
  pubkeys.update((r['contestId'],e['station']) for e in r['stationEvidence'])
assert len(pubgroups)==340 and len(pubkeys)==888
refs={12:'776-main',13:'777-d13',14:'777-d14'}
idx={}; group=C.defaultdict(list); tvsets={};official={}
for d in (12,13,14):
 cid=f'council:10004:{d:02}';s=book.sheet_by_name(f'第{d}選舉區')
 official[cid]=next(r for r in hist['contests'] if r['contest_id']==cid)
 ids={int(r['ballot_number']):r for r in hist['candidacies'] if r['contest_id']==cid}
 hd=[(int(g[1]),j) for j,v in enumerate(s.row_values(2)) if isinstance(v,str) and (g:=re.match(r'^(\d+)\n',v))]
 assert set(ids)=={i for i,_ in hd}; pref=refs[d];arch=gz(f'ref/{pref}-station-evidence.json.gz')
 ar={r['station']:r for r in arch['stations']}
 assert {int(r['number']):r['candidateId'] for r in arch['candidates']}=={k:v['candidacy_id'] for k,v in ids.items()}
 tv=gz(f'ref/{pref}-taiwanvotes-original-village-units.json.gz')
 tvsets.update({(cid,r['town'],tuple(sorted(r['villages']))):{x['candidateId']:x['votes'] for x in r['votes']} for r in tv})
 town=None;last=None;seen=set(); totals=C.Counter()
 for i in range(4,s.nrows):
  r=s.row_values(i)
  if r[0]:town=str(r[0]);last=None
  if town and re.fullmatch(r'\d{1,4}',str(r[2])):
   sid=str(r[2]).zfill(4);assert sid not in seen;seen.add(sid);m=len(hd)
   st={k:n(r[m+j]) for k,j in zip(K,(9,5,3,4))};votes={ids[k]['candidacy_id']:n(r[j]) for k,j in hd}
   assert sum(votes.values())==st['valid_votes'] and st['valid_votes']+st['invalid_votes']==st['ballots_cast']<=st['registered_voters']
   old=ar[sid];assert (old['town'],old['statistics'])==(town,[st[k] for k in K])
   if old['candidateVotes'] is None: assert st[K[0]]==0 and all(x==0 for x in votes.values())
   else: assert {ids[n(x[1])]['candidacy_id']:n(x[4]) for x in old['candidateVotes']}==votes
   last=dict(station=sid,town=town,rows=[i+1],labels=[r[1]],sheet=s.name,statistics=st,votes=votes);idx[cid,sid]=last
   totals.update(st);totals.update(votes)
  elif r[2]:last=None
  elif last is not None and r[1]:last['rows'].append(i+1);last['labels'].append(r[1])
 assert seen==ar.keys()
 assert all(totals[k]==official[cid][k] for k in K) and all(totals[v['candidacy_id']]==v['votes'] for v in ids.values())
assert len(idx)==984
for (cid,sid),x in idx.items():group[cid,x['town'],nm(x['labels'])].append(x)
def accum(rows,k):
 c=C.Counter()
 for x in rows:c.update(x[k])
 return dict(c)
prev=gz('ref/811-main-reviewable-village-statistics.json.gz')
prevkeys={(r['contestId'],r['town'],tuple(sorted(r['members']))) for r in prev}
d=gz('pr/held-scope-and-group-differences.json.gz');assert list(map(len,[d['workbookOnly'],d['mismatches']]))==[28,5]
proposal=[];held=[];equations=[]
for r in d['workbookOnly']+d['mismatches']:
 cid=r['contestId'];b='plains' if cid.endswith(':12') else 'mountain';key=(cid,r['town'],tuple(sorted(r['memberLabels'])))
 g=group[key];rows=[dict(station=x['station'],sheet=x['sheet'],excelRows=x['rows'],rawLabelParts=x['labels']) for x in g]
 assert rows==r['originalWorksheetRows'] and accum(g,'votes')==r['candidateVotes'] and accum(g,'statistics')==r['statistics']
 if r in d['mismatches']:
  assert tvsets[key]==r['priorCandidateVotes']
  sub=[(q,v) for q,v in group.items() if q[:2]==key[:2] and set(q[2])<set(key[2]) and any(x['statistics']['registered_voters'] for x in v)]
  s=g+[x for q,arr in sub for x in arr];sv=accum(s,'votes')
  equations.append(dict(originalKey=key,originalStationBallots=rows,otherOriginalGroups=[dict(members=q[2],stations=[x['station'] for x in arr],votes=accum(arr,'votes')) for q,arr in sub],sourcePublishedTaiwanVotes=r['priorCandidateVotes'],arithmeticSumOnly=sv,exactNumericMatch=sv==r['priorCandidateVotes'],doNotAssertScopeOrTransferVotes=True))
  held.append(dict(**r,holdingReason='non-equivalent_reporting_scope'));continue
 assert key not in tvsets
 zero=r['statistics']['registered_voters']==0
 if not zero:
  held.append(dict(**r,holdingReason='nonzero_partition_of_disputed_cross_village_reporting'));continue
 assert all(x==0 for x in [*r['statistics'].values(),*r['candidateVotes'].values()])
 assert all(x['statistics'][K[0]]==0 for x in g)
 assert key not in pubgroups and key not in prevkeys and all((cid,x['station']) not in pubkeys for x in g)
 s=[dict(station=x['station'],sheet=x['sheet'],rows=x['rows'],originalLabelLines=x['labels'],scopeEvidenceStatus='zero_electorate') for x in g]
 rid=hashlib.sha256(json.dumps([cid,r['town'],list(key[2]),sorted(x['station'] for x in g)],ensure_ascii=False).encode()).hexdigest()[:24]
 proposal.append(dict(electionDate='2026-11-28',office='council',nature='regular',ballot=b,contestId=cid,countyCode='10004',townOfficial=r['town'],originalMembers=key[2],unitId=None,reportingKey=rid,scopeType='original_single_village_reporting_unit' if len(key[2])==1 else 'original_combined_village_reporting_unit',scopeStatus='original_printed_reporting_unit_not_legal_village_mapping',mappingNotProposed=True,boundaryNotProposed=True,candidateVotesControlOnly=r['candidateVotes'],statisticsAfter=r['statistics'],priorPartialStatistics=None,fullyMappedStatisticsBefore=None,oldPartialDifferences={},stationEvidence=s,taskId=f'village:2026-council-{b}:10004',evidenceIds=[f'cec-d{int(cid[-2:]):02}'],targetFields=K,workbookSha256=meta['memberSha256'],sourceArchiveSha256=meta['zipSha256'],originalWorkbook=meta['member'],priorCandidateSource=None,sourceCheck=dict(CEC='XLS and archived web published by same authority',TaiwanVotes='no same reporting key in frozen source',NCCU='unchecked')))
assert len(proposal)==23 and len(held)==10
assert h('related-873.json')=='280cf4b57868ca505881a70a3a1e360690cd46b592a776f1f169ba83c6824275'
comp=[r for r in rd('related-873.json')['groupControls'] if r['county']=='10004']
assert len(comp)==5
compstations={(x['contestId'],sid) for x in comp for sid in x['originalStations']}
fresh=[];overlap=[]
for r in proposal:
 same=sorted(x['station'] for x in r['stationEvidence'] if (r['contestId'],x['station']) in compstations)
 if same: overlap.append(dict(row=r,overlapping873Stations=same,reason='already_in_wider_873_research_do_not_submit_a_second_candidate'))
 else:fresh.append(r)
assert len(fresh)+len(overlap)==23
proposal=fresh
for e in equations:
 cid,town,_=e['originalKey']
 other=[x for x in comp if (x['contestId'],x['town'],x['votes'])==(cid,town,e['sourcePublishedTaiwanVotes'])]
 assert len(other)==1 and e['exactNumericMatch']
 r=other[0]
 explicit={x['station'] for x in e['originalStationBallots']}|{s for x in e['otherOriginalGroups'] for s in x['stations']}
 extra=set(r['originalStations'])-explicit
 assert len(extra)==1 and explicit<set(r['originalStations'])
 only,=sorted(extra);x=idx[cid,only]
 assert all(number==0 for number in x['statistics'].values())
 assert accum([idx[cid,s] for s in r['originalStations']],'statistics')==r['statistics']
 e['existing873WideGroup']=dict(group=r['group'],additionalZeroValidStation=only,additionalStationOriginalStatistics=x['statistics'],additionalStationLabels=x['labels'],additionalStationRows=x['rows'],notASecondCandidate=True)
print(json.dumps(dict(schemaVersion=1,status='candidate_only_original_printed_zero_not_village_or_station_import',source=dict(url=meta['workbook'],zipSha256=meta['zipSha256'],workbookSha256=meta['memberSha256']),verifiedStationBallots=len(idx),publishedReportingGroupsNotReimported=340,prior811NotReimported=len(prev),baselineReportingSha256=sha,units=proposal,held=held,overlapWith873NotSubmitted=overlap,arithmeticDiagnosticsOnly=equations),ensure_ascii=False,indent=2))
