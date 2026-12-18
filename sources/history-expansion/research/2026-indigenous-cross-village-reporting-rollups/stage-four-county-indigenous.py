"""#873: no production writes, no village assignments. Requires xlrd."""
import argparse,collections,gzip,hashlib,json,re,zipfile
from pathlib import Path
import xlrd
p=argparse.ArgumentParser()
for k in ('archive','repo','research'):p.add_argument(k,type=Path)
p.add_argument('--receipt',action='store_true')
a=p.parse_args()
h=lambda b:hashlib.sha256(b).hexdigest()
read=lambda f:json.loads(f.read_text(encoding='utf-8'))
archive_sha='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
assert h(a.archive.read_bytes())==archive_sha
z=zipfile.ZipFile(a.archive)
scope={'10004':{12:'plains',14:'mountain'},'10008':{6:'plains',7:'mountain',8:'mountain'},'10010':{7:'mountain'},'10017':{8:'plains',9:'mountain'}}
pr={'10004':822,'10008':824,'10010':823,'10017':825}
proof=read(a.research/'additional-sources.json')
fields=('registered_voters','ballots_cast','valid_votes','invalid_votes')
f=a.repo/'assets/history-2026.json'; history=read(f)
assert h(f.read_bytes())=='e674ec410d4998676ae6c9d205e22f7574f49e3a5b8f0dfca38377bff5e5be92'
existing={}
for b in ('plains','mountain'):
 d=read(a.repo/f'assets/village-precincts/2026-council-{b}.json');assert d['ballot']==b
 existing[b]={(str(r['countyCode']),r['contestId'],r['station']) for r in d['stations']}
counts={};data={};index={};source={};controls={}
digits=lambda x:re.fullmatch(r'\d{1,4}',str(x)) is not None
num=lambda x:int(str(x).replace(',',''))
for county,plans in scope.items():
 f=a.research/f'metrics-{county}.json';assert h(f.read_bytes())==proof[f.name]['sha256']
 meta=read(f);member=meta['member'];original=z.read(member);assert h(original)==meta['memberSha256']
 book=xlrd.open_workbook(file_contents=original)
 source[county]=dict(previousResearchPR=pr[county],member=member,memberSha256=meta['memberSha256'])
 for number,b in plans.items():
  cid=f'council:{county}:{number:02}';s=book.sheet_by_name(f'第{number}選舉區')
  head=[(int(re.match(r'^(\d+)\n',v)[1]),j) for j,v in enumerate(s.row_values(2)) if isinstance(v,str) and re.match(r'^(\d+)\n',v)]
  n=len(head);assert n and head==[(i,i+2) for i in range(1,n+1)]
  ids={int(v['ballot_number']):(v['candidacy_id'],v['votes']) for v in history['candidacies'] if v['contest_id']==cid}
  assert set(ids)=={i for i,_ in head}
  official=next(x for x in history['contests'] if x['contest_id']==cid);assert official['electorate']==b
  def parse(row):
   st={k:num(row[n+j]) for k,j in [('valid_votes',3),('invalid_votes',4),('ballots_cast',5),('registered_voters',9)]}
   vv={str(i):num(row[j]) for i,j in head}
   assert min([*st.values(),*vv.values()])>=0
   assert sum(vv.values())==st['valid_votes'] and st['valid_votes']+st['invalid_votes']==st['ballots_cast']<=st['registered_voters']
   return st,vv
  town=None;last=None;out=[];towns={};sums=collections.defaultdict(collections.Counter);district=collections.Counter()
  for i in range(4,s.nrows):
   row=s.row_values(i)
   if row[0]:
    town=str(row[0]);assert town not in towns and not row[1] and not row[2]
    st,vv=parse(row);towns[town]={**st,**vv};last=None
   if not town:continue
   if digits(row[2]):
    sid=str(row[2]).zfill(4)
    assert (county,cid,sid) not in existing[b],('already published',county,cid,sid)
    st,vv=parse(row)
    last=dict(countyCode=county,contestId=cid,station=sid,townOfficial=town,unitId=None,originalLabels=[row[1]],sourceRows=[i+1],statistics=st,votesByNumber=vv)
    assert (county,cid,sid) not in index;index[county,cid,sid]=last;out.append(last)
    sums[town].update(st);sums[town].update(vv);district.update(st);district.update(vv)
   elif row[2]:last=None
   elif row[1] and last is not None:last['originalLabels'].append(row[1]);last['sourceRows'].append(i+1)
  assert {t:dict(x) for t,x in sums.items()}==towns,(county,cid)
  assert all(district[str(i)]==ids[i][1] for i,_ in head)
  assert all(district[k]==official[k] for k in fields)
  for item in out:
   label=''.join(item['originalLabels'])
   item['originalVillageLabel']=label
   item['scopeStatus']='source_multi_village_unsplit' if re.search(r'[、，,]',label) else 'source_scope_only_no_village_assignment'
   item['votes']=[[ids[i][0],i,item['votesByNumber'][str(i)],xlrd.colname(j)] for i,j in head]
   item['workbookMember']=member;item['sourceSheet']=s.name
  key=f'{county}:{number:02}';data[key]=out
  counts[key]=dict(ballot=b,stations=len(out),candidateCells=len(out)*n,statisticsFields=len(out)*4,
   printedZeroElectorate=sum(x['statistics']['registered_voters']==0 for x in out),
   preservedCompositeRows=sum(x['scopeStatus']=='source_multi_village_unsplit' for x in out),townControls=len(towns),countyCode=county)
  controls[key]=dict(stats={k:district[k] for k in fields},candidateVotes={ids[i][0]:district[str(i)] for i,_ in head})
with gzip.open(a.research/'remaining-reporting-layer-receipt.json.gz','rt',encoding='utf-8') as f:
 expected=[g for g in json.load(f)['groups'] if g['county'] in scope]
assert len(expected)==22
files={k:[json.loads(x) for x in (a.research/k).read_text().splitlines()] for k in ['additional-counties.ndjson','final-counties.ndjson']}
receipt=[];unique=set()
for g in expected:
 county,cid=g['county'],g['contest'];fn,n=g['group'];old=files[fn][n-1]
 assert old['countyCode']==county and old['town']==g['town']
 st=collections.Counter();vv=collections.Counter()
 for x in old['originalStations']:
  y=index[county,cid,x['station']];unique.add((county,cid,x['station']))
  assert (y['townOfficial'],y['originalLabels'],y['sourceRows'],y['statistics'],y['votesByNumber'])==(old['town'],x['originalLabels'],x['rows'],x['statistics'],x['votes'])
  st.update(y['statistics']);vv.update({c:v for c,_,v,_ in y['votes']})
 assert st==g['originalStatistics'] and vv==g['originalCandidateControl']
 receipt.append(dict(group=g['group'],county=county,contestId=cid,town=g['town'],originalStations=g['originalStations'],statistics=dict(st),votes=dict(vv),mayAllocate=False))
result=dict(schemaVersion=1,status='candidate_not_production',baselineMain='e5075ea29c4636b4f74dba2bddf9b41c517a038c',date='2026-11-28',office='council',
 source=dict(url=proof['returns.zip']['url'],sha256=archive_sha,workbooks=source),counts=counts,districtControls=controls,
 groupReviewCount=len(receipt),groupDistinctStationBallots=len(unique),groupControls=receipt,
 newVillageVoteCells=0,newVillageMappings=0,newExactBoundaries=0,existingUpperLevelsNotReimported=True)
if not a.receipt:result['stationsByDistrict']=data
print(json.dumps(result,ensure_ascii=False,indent=2 if a.receipt else None,separators=None if a.receipt else (',',':')))
