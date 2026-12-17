"""#824 supplementary original printed zeros: no legal mapping, no formal writes."""
import collections as C,gzip,hashlib,json,re,sys,zipfile
from pathlib import Path
import xlrd
p=Path(sys.argv[1] if len(sys.argv)>1 else '.')
rd=lambda x:json.loads((p/x).read_bytes())
gz=lambda x:json.loads(gzip.decompress((p/x).read_bytes()))
H=lambda x:hashlib.sha256((p/x).read_bytes()).hexdigest()
K=('registered_voters','ballots_cast','valid_votes','invalid_votes')
meta=rd('pr/metrics-and-source.json')
assert H('all.zip')==meta['zipSha256']
with zipfile.ZipFile(p/'all.zip') as z: raw=z.read(meta['member'])
assert hashlib.sha256(raw).hexdigest()==meta['memberSha256']
assert gzip.decompress((p/'pr/cec-nantou-table-3-2.xls.gz').read_bytes())==raw
for f in ('ref/768-station-returns.json.gz','ref/768-village-units.json.gz'):
 assert H(f)==meta['referenceSha256'][f]
arch={(r['contestId'],r['station']):r for r in gz('ref/768-station-returns.json.gz')}
assert len(arch)==992
oldscope={(r['contestId'],r['town'],tuple(sorted(x['village'] for x in r['villageMembers']))) for r in gz('ref/768-village-units.json.gz')}
sheets=xlrd.open_workbook(file_contents=raw); history=rd('main/history-2026.json')
idx={};count=lambda x:int(str(x).replace(',',''))
for d in (6,7,8):
 cid=f'council:10008:{d:02}';s=sheets.sheet_by_name(f'第{d}選舉區')
 head=[(int(m[1]),j) for j,v in enumerate(s.row_values(2)) if isinstance(v,str) and (m:=re.match(r'^(\d+)\n',v))]
 roster={int(v['ballot_number']):v for v in history['candidacies'] if v['contest_id']==cid}
 assert {i for i,j in head}==roster.keys()
 assert {str(i):v['candidacy_id'] for i,v in roster.items()}=={k:v['candidateId'] for k,v in meta['ballotSheets'][s.name]['candidates'].items()}
 total=C.Counter();town=None;last=None
 for i in range(4,s.nrows):
  row=s.row_values(i)
  if row[0]:town=str(row[0]);last=None
  if town and re.fullmatch(r'\d{1,4}',str(row[2])):
   sid=str(row[2]).zfill(4);key=(cid,sid);assert key not in idx;m=len(head)
   st={k:count(row[m+j]) for k,j in zip(K,(9,5,3,4))}
   votes={roster[k]['candidacy_id']:count(row[j]) for k,j in head}
   assert sum(votes.values())==st['valid_votes'] and st['valid_votes']+st['invalid_votes']==st['ballots_cast']<=st['registered_voters']
   w=arch[key]
   assert w['statistics']==st and w['town']==town
   assert w['candidateVotes']==votes or (w['candidateVotes'] is None and not any([*st.values(),*votes.values()]))
   last=dict(station=sid,town=town,sheet=s.name,rows=[i+1],labels=[row[1]],statistics=st,votes=votes)
   idx[key]=last;total.update(st);total.update(votes)
  elif row[2]:last=None
  elif row[1] and last is not None:last['rows'].append(i+1);last['labels'].append(row[1])
 off=next(x for x in history['contests'] if x['contest_id']==cid)
 assert all(total[k]==off[k] for k in K) and all(total[r['candidacy_id']]==r['votes'] for r in roster.values())
assert idx.keys()==arch.keys()
active=set();printed=set();label=set();activeLabel=set();hashes={}
for b in ('plains','mountain'):
 for f in (f'old-{b}.json',f'2026-council-reporting-10008-{b}.json'):
  assert H('main/'+f)==H('live/'+f),f; hashes[f]=H('main/'+f)
  rows=rd('main/'+f)['units'];assert len(rows)=={'old-plains.json':177,'old-mountain.json':220,'2026-council-reporting-10008-plains.json':50,'2026-council-reporting-10008-mountain.json':23}[f]
  for x in rows:
   cid=x['contestId']
   if f.startswith('old-'):
    activeLabel.add((cid,x['townOfficial'],tuple(sorted(x.get('printedVillageLabels') or [x['nameOfficial']]))))
    active.update((cid,s) for s in x.get('stationIds',[]))
    active.update((cid,e['id']) for e in x.get('stationEvidence',[]) if 'id' in e)
   else:
    label.add((cid,x['townOfficial'],tuple(sorted(x['originalMembers']))))
    printed.update((cid,e['station']) for e in x['stationEvidence'])
assert H('related-873.json')=='280cf4b57868ca505881a70a3a1e360690cd46b592a776f1f169ba83c6824275'
wide={(x['contestId'],s) for x in rd('related-873.json')['groupControls'] if x['county']=='10008' for s in x['originalStations']}
plan=[];holds=[];ex=[];seen=set()
remaining=gz('pr/held-scope-and-group-differences.json.gz');assert len(remaining)==96
for x in remaining:
 cid=x['contestId']; d=int(cid[-2:]);b='plains' if d==6 else 'mountain';st=x['statistics'];cv=x['candidateVotes']
 key=(cid,x['town'],tuple(sorted(x['originalMemberLabels'])))
 keys={(cid,w['station']) for w in x['worksheetRows']}
 if keys:
  assert keys.isdisjoint(seen);seen|=keys
  a=C.Counter();v=C.Counter()
  for w in x['worksheetRows']:
   u=idx[cid,w['station']];assert (u['town'],u['sheet'],u['rows'],u['labels'])==(x['town'],w['sheet'],w['excelRows'],w['rawLabelLines'])
   a.update(u['statistics']);v.update(u['votes'])
  assert a==st and v==cv
 if not st or st[K[0]]!=0:
  holds.append(dict(row=x,reason='nonzero_or_no_same_CEC_row'));continue
 assert keys and not any([*st.values(),*cv.values()])
 reasons=[]
 if key in oldscope or key in activeLabel or x['priorUnit'] is not None:reasons.append('prior_scope_or_live_label')
 if key in label:reasons.append('live_reporting_label')
 for y,t in [('live_existing_station',active),('live_printed_station',printed),('873_wide_station',wide)]:
  if keys&t:reasons.append(y)
 if reasons:
  ex.append(dict(row=x,reasons=reasons,matchingStations=sorted(k[1] for k in keys&(active|printed|wide))));continue
 assert x['taiwanVotesPrior'] is None and all(not any(idx[k]['statistics'].values()) for k in keys)
 ev=[dict(station=w['station'],sheet=w['sheet'],rows=w['excelRows'],originalLabelLines=w['rawLabelLines'],scopeEvidenceStatus=w['priorScopeState']) for w in x['worksheetRows']]
 rid=hashlib.sha256(json.dumps([cid,x['town'],list(key[2]),sorted(s for _,s in keys)],ensure_ascii=False).encode()).hexdigest()[:24]
 plan.append(dict(electionDate='2026-11-28',office='council',nature='regular',ballot=b,contestId=cid,countyCode='10008',townOfficial=x['town'],originalMembers=key[2],unitId=None,reportingKey=rid,scopeType='original_single_village_reporting_unit',scopeStatus='original_printed_reporting_unit_not_legal_village_mapping',mappingNotProposed=True,boundaryNotProposed=True,candidateVotesControlOnly=cv,statisticsAfter=st,priorPartialStatistics=None,fullyMappedStatisticsBefore=None,oldPartialDifferences={},stationEvidence=ev,taskId=f'village:2026-council-{b}:10008:source:2026-mayor:10008:{x["town"]}',evidenceIds=[f'cec-d{d:02}'],targetFields=K,workbookSha256=meta['memberSha256'],sourceArchiveSha256=meta['zipSha256'],originalWorkbook=meta['member'],priorCandidateSource=None,sourceCheck=dict(CEC='XLS and archived web are same authority',TaiwanVotes='no comparable report unit recorded in earlier research',NCCU='unchecked')))
assert len(holds)==14 and len(plan)+len(ex)==82
queue=rd('main/village-backfill-queue.json')
q={x['id'] for x in queue['tasks']+queue.get('discovery',[])}
assert all(r['taskId'] in q for r in plan)
print(json.dumps(dict(schemaVersion=1,status='candidate_only_original_source_zeros_no_scope_inference',source=dict(url=meta['workbook'],zipSha256=meta['zipSha256'],workbookSha256=meta['memberSha256']),checkedStationBallots=len(idx),publishedReportingGroupsUnchanged=73,oldFormalUnitsUnchanged=397,publishedSha256=hashes,units=plan,excludedDuplicates=ex,unresolved=holds,oldTwoPartialReplacementsNotResubmitted=True),indent=2,ensure_ascii=False))
