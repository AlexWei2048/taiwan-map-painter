"""#825 isolated relief: original report-unit layer, not a village or station import."""
import collections as C,gzip,hashlib,json,re,sys,zipfile
from pathlib import Path
import xlrd
a=Path(sys.argv[1] if len(sys.argv)>1 else '.')
rd=lambda p:json.loads(p.read_bytes())
H=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def gz(p):return json.loads(gzip.decompress(p.read_bytes()))
meta=rd(a/'pr/metrics-and-source.json')
assert H(a/'all.zip')==meta['zipSha256']
with zipfile.ZipFile(a/'all.zip') as z:src=z.read(meta['member'])
assert hashlib.sha256(src).hexdigest()==meta['memberSha256']
book=xlrd.open_workbook(file_contents=src)
control=rd(a/'main/control.json')
cs={(b['contestId'],r['station']):r for b in control['contests'] if b['countyCode']=='10017' for r in b['rows']}
assert len(cs)==576
fields=('registered_voters','ballots_cast','valid_votes','invalid_votes')
live={};hashes={};published_keys=set()
for ballot in ('plains','mountain'):
 fn=f'2026-council-reporting-10017-{ballot}.json'
 assert H(a/'main'/fn)==H(a/'live'/fn)
 live[ballot]=rd(a/'main'/fn)['units'];hashes[fn]=H(a/'main'/fn)
 for r in live[ballot]:
  for x in r['stationEvidence']:published_keys.add((r['contestId'],x['station']))
assert sum(map(len,live.values()))==121
pps=gz(a/'pr/partial-unit-replacements.json.gz')
assert len(pps)==9
sheets={}; station={}
def n(x):return int(str(x).replace(',',''))
for d in (8,9):
 s=book.sheet_by_name(f'第{d}選舉區')
 h=[(int(m[1]),j) for j,v in enumerate(s.row_values(2)) if isinstance(v,str) and (m:=re.match(r'^(\d+)\n',v))]
 ids={int(k):v['candidateId'] for k,v in meta['ballotSheets'][s.name]['candidates'].items()}
 assert set(ids)=={i for i,j in h}
 m=len(h); town=None; last=None;cid=f'council:10017:{d:02}'
 for i in range(4,s.nrows):
  row=s.row_values(i)
  if row[0]:
   town=str(row[0]);last=None
  if town and re.fullmatch(r'\d{1,4}',str(row[2])):
   sid=str(row[2]).zfill(4);key=(cid,sid);assert key not in station
   st={k:n(row[m+j]) for k,j in zip(fields,(9,5,3,4))}; vv={ids[k]:n(row[j]) for k,j in h}
   assert sum(vv.values())==st['valid_votes'] and st['valid_votes']+st['invalid_votes']==st['ballots_cast']<=st['registered_voters']
   last=dict(town=town,sheet=s.name,lines=[row[1]],rows=[i+1],statistics=st,votes=vv);station[key]=last
  elif row[2]:last=None
  elif last is not None and row[1]:
   last['lines'].append(row[1]);last['rows'].append(i+1)
assert station.keys()==cs.keys()
assert all(all(a[k]==cs[x][k] for k in ('sheet','lines','rows','statistics','votes')) for x,a in station.items())
seen=set();out=[];held=[]
for r in pps:
 cid=r['contestId'];d=int(cid[-2:]);ballot='plains' if d==8 else 'mountain';st=C.Counter();v=C.Counter();proof=[];old=r['priorUnit']
 assert r['candidateVotes']==r['taiwanVotesPrior']['candidateVotes']
 keys={(cid,x['station']) for x in r['worksheetRows']};assert keys.isdisjoint(seen);seen|=keys
 old_ids=set(old['stationNumbers']);new_ids={s for _,s in keys};assert old_ids<new_ids
 old_stats=C.Counter();old_votes=C.Counter()
 for sid in old_ids:
  q=station[cid,sid];old_stats.update(q['statistics']);old_votes.update(q['votes'])
 assert old_stats==old['statistics'] and old_votes==old['candidateVotes']
 for x in r['worksheetRows']:
  y=station[cid,x['station']];assert (r['town'],x['sheet'],x['excelRows'],x['rawLabelLines'])==(y['town'],y['sheet'],y['rows'],y['lines'])
  st.update(y['statistics']);v.update(y['votes'])
  proof.append(dict(station=x['station'],sheet=x['sheet'],rows=y['rows'],originalLabelLines=y['lines'],scopeEvidenceStatus=x['priorScopeState']))
 assert st==r['statistics'] and v==r['candidateVotes']
 key=hashlib.sha256(json.dumps([cid,r['town'],r['originalMemberLabels'],sorted(new_ids)],ensure_ascii=False).encode()).hexdigest()[:24]
 obj=dict(electionDate='2026-11-28',office='council',nature='regular',ballot=ballot,contestId=cid,countyCode='10017',townOfficial=r['town'],originalMembers=r['originalMemberLabels'],unitId=None,reportingKey=key,scopeType='original_single_village_reporting_unit',scopeStatus='original_printed_reporting_unit_not_legal_village_mapping',mappingNotProposed=True,boundaryNotProposed=True,candidateVotesControlOnly=v,statisticsAfter=st,priorPartialStatistics=old['statistics'],priorPartialStationNumbers=sorted(old_ids),additionalStationNumbers=sorted(new_ids-old_ids),fullyMappedStatisticsBefore=None,oldPartialDifferences={k:st[k]-old['statistics'][k] for k in fields},targetFields=list(fields),stationEvidence=proof,taskId=f'village:2026-council-{ballot}:10017',originalWorkbook=meta['member'],workbookSha256=meta['memberSha256'],sourceArchiveSha256=meta['zipSha256'],priorCandidateSource=r['taiwanVotesPrior'],evidenceIds=[f'cec-d{d:02}'])
 overlapping=keys&published_keys
 if overlapping:
  held.append(dict(row=obj,overlapping=sorted(overlapping),reason='station_already_covered_in_published_original_reporting_layer'))
 else:out.append(obj)
excluded=gz(a/'pr/held-scope-and-group-differences.json.gz')
assert len(excluded)==32
print(json.dumps(dict(schemaVersion=1,status='candidate_only_no_partial_replacement_or_aggregation',units=out,held=held,unchangedExcluded=len(excluded),officialStationsReplayed=len(station),originalPublishedGroupsUnchanged=121,reviewedPriorSubsetStationBallots=len(seen),mainReportingAssets=hashes,controlFileSha256=H(a/'main/control.json'),source=dict(url=meta['workbook'],zipSha256=meta['zipSha256'],workbookSha256=meta['memberSha256']),noneOf=['new_candidate_votes','counted_against_town_totals','village_assignment','boundary','changes_to_prior_partial_subset']),ensure_ascii=False,indent=2))
