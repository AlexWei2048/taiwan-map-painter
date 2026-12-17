import gzip, hashlib, json, re, sys, zipfile
from pathlib import Path
import pdfplumber
import xlrd

# Usage: python verify-831-scope.py MAIN_CHECKOUT OFFICIAL_SCOPE_PDF OFFICIAL_ALL_ZIP
base, source, archive = map(Path, sys.argv[1:])
here=Path(__file__).resolve().parent
assert archive.is_file()
assert hashlib.sha256(source.read_bytes()).hexdigest()=='ba168a2d79cdb165ade49f8ce2dc153bd1209c110d64cf291674da26073b7f9b'
relation=[]
town=no=identity=None
with pdfplumber.open(source) as pdf:
 for i,page in enumerate(pdf.pages,1):
  for table in page.extract_tables():
   assert len(table[0])==8
   for row in table[1:]:
    q=lambda s:re.sub(r'\s+','',s or '')
    if q(row[0]):
     match=re.fullmatch(r'臺北市(.+區)第(\d{4})投開票所',q(row[0]))
     assert match, (i,row[0])
     town,no=match.groups()
     identity=None
    identity=q(row[5]) or identity
    village,extent=q(row[6]),q(row[7])
    if village and extent: relation.append((town,no,identity,village,extent,i))
targets=[q for q in relation if q[1]=='1331' and q[3]=='糖廍里']
assert targets==[('萬華區','1331','平地/山地原住民','糖廍里','全里',15)],targets
p=here/'scope-and-reporting-differences.json.gz'
assert hashlib.sha256(p.read_bytes()).hexdigest()=='ff303264968c912aa98daa9295f64f92d43179439c65bd548fbe84873e3b2576'
held=json.loads(gzip.decompress(p.read_bytes()))['held']
zero={}
for r in held:
 if r['statistics']['registered_voters']: continue
 b={'07':'plains','08':'mountain'}[r['contestId'].split(':')[-1]]
 key=(r['town'],r['originalMembers'][0],b)
 assert len(r['originalMembers'])==1 and key not in zero
 zero[key]=r
matches=[]
for b,s in [('plains','平地'),('mountain','山地')]:
 f=base/f'assets/village-precincts/2026-council-{b}.json'
 pinned={'plains':'6c06de84723b2dfdbe0f5cf96d6bb34008d7877783da71102759ce5091961617','mountain':'5ab47a149f6decce821b3f51e5b78c321ade79006cb49add9f72550bb80143a7'}
 assert hashlib.sha256(f.read_bytes()).hexdigest()==pinned[b]
 live={r['station']:r for r in json.loads(f.read_bytes())['stations'] if r['countyCode']=='63000'}
 for (t,v,ballot), orig in zero.items():
  if ballot!=b:continue
  for town,no,category,village,extent,page in relation:
   if (t,v)!=(town,village) or not category or s not in category: continue
   formal=live[no]
   excl={r['station'] for r in orig['originalWorksheetSources']}
   if no in excl or formal['statistics']['registered_voters']==0:continue
   assert town==formal['townOfficial']
   matches.append(dict(ballot=b,town=t,village=v,originalZeroStations=sorted(excl),positiveReportedAt=no,registeredAtStation=formal['statistics']['registered_voters'],validAtStation=formal['statistics']['valid_votes'],scopeAsPrinted=extent,attachmentPage=page,releaseDecision='not_whole_village_zero; do not allocate jointly reported station totals'))
assert len(zero)==len(matches)==37
from collections import defaultdict
groups=defaultdict(list)
for r in matches:
 groups[r['ballot'],r['town'],r['positiveReportedAt']].append(r)
ex=[]
for (b,t,no),rs in sorted(groups.items()):
 tok={'plains':'平地','mountain':'山地'}[b]
 full=[q for q in relation if q[0]==t and q[1]==no and q[2] and tok in q[2]]
 assert len({q[3] for q in full})==len(full)
 if not all(q[4]=='全里' for q in full):continue
 vot=json.loads((base/f'assets/village-precincts/2026-council-{b}.json').read_bytes())['stations']
 row,=[r for r in vot if (r['countyCode'],r['townOfficial'],r['station'])==('63000',t,no)]
 heldnames=sorted(r['village'] for r in rs)
 allnames=sorted(q[3] for q in full)
 assert set(heldnames)<=set(allnames) and len(allnames)>=2
 ex.append(dict(ballot=b,town=t,station=no,confirmedPaperMembers=allnames,heldOriginalZeros=heldnames,pages=sorted({q[5] for q in full}),printedCountLabel=row['originalVillageLabel'],sourceRow=row['sourceRow'],valid=row['statistics']['valid_votes'],candidateStatus='scope evidence; preserve station number, not independent original village report'))
assert len(groups)==len(ex)==19

assert hashlib.sha256(archive.read_bytes()).hexdigest()=='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
with zipfile.ZipFile(archive) as z:
 name,=(x for x in z.namelist() if '縣表3-2-63000' in x and x.endswith('.xls'))
 raw=z.read(name)
assert hashlib.sha256(raw).hexdigest()=='d65ca9113e6ad4af2e9ac13091ab77d6ace36f7de522c280db08483bd1345612'
wb=xlrd.open_workbook(file_contents=raw)
out=[]
for b,zone in [('plains','07'),('mountain','08')]:
 rows=json.loads((base/f'assets/village-precincts/2026-council-{b}.json').read_bytes())
 selected={r['station']:r for r in rows['stations'] if r['contestId']=='council:63000:'+zone}
 for g in [x for x in ex if x['ballot']==b]:
  r=selected[g['station']]
  sh=wb.sheet_by_name(r['sourceSheet'])
  row=sh.row_values(r['sourceRow']-1)
  assert str(row[2]).zfill(4)==g['station']
  # Original count sheets split labels across continuation rows at no additional station.
  assert g['confirmedPaperMembers']==sorted(r['originalVillageLabel'].replace('、','\n').splitlines())
  tail=dict(zip(('registered_voters','ballots_cast','valid_votes','invalid_votes'),[int(row[i]) for i in (sh.ncols-2,sh.ncols-6,sh.ncols-8,sh.ncols-7)]))
  assert tail==r['statistics']
  got=[int(v) for v in row[3:3+len(r['votes'])]]
  assert got==[v[2] for v in sorted(r['votes'],key=lambda v: int(v[1]))]
  assert sum(got)==tail['valid_votes'] and tail['valid_votes']+tail['invalid_votes']==tail['ballots_cast']<=tail['registered_voters']
  out.append({**g,'statistics':tail,'candidateVotes':{v[0]:v[2] for v in r['votes']}})
assert len(out)==19 and sum(r['valid'] for r in out)==134

single=[]
prior=json.loads(gzip.decompress(p.read_bytes()))['prevConflict']
for ballot, zone, nums in [('plains','07',[13,10,10,0]),('mountain','08',[4,1,1,0])]:
    contest = 'council:63000:'+zone
    rows=json.loads((base/f'assets/village-precincts/2026-council-{ballot}.json').read_bytes())['stations']
    rows=[q for q in rows if q['contestId']==contest and q['station'] in ('1330','1331','1332','1333')]
    assert len(rows)==4 and all(q['originalVillageLabel']=='糖\ue02d里' for q in rows)
    pos,=[q for q in rows if q['statistics']['registered_voters']]
    assert pos['station']=='1331'
    sh=wb.sheet_by_name(pos['sourceSheet'])
    rawrow=sh.row_values(pos['sourceRow']-1)
    assert rawrow[1]=='糖\ue02d里' and str(rawrow[2]).zfill(4)=='1331'
    fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
    stats=dict(zip(fields,nums))
    assert stats==pos['statistics']==dict(zip(fields,[int(rawrow[i]) for i in (sh.ncols-2,sh.ncols-6,sh.ncols-8,sh.ncols-7)]))
    rawvotes=[int(v) for v in rawrow[3:3+len(pos['votes'])]]
    assert rawvotes==[q[2] for q in sorted(pos['votes'],key=lambda q:int(q[1]))]
    votes={q[0]:q[2] for q in pos['votes']}
    old,=[q for q in prior if q['contestId']==contest and q['originalMembers']==['糖廍里']]
    assert old['previousFullyMappedStatistics']==stats and old['priorCandidateVotes']==votes
    single.append(dict(ballot=ballot,town='萬華區',printedCountLabel='糖\ue02d里',officialVillage='糖廍里',
        station='1331',attachmentPage=15,scopeAsPrinted='全里',sourceRow=pos['sourceRow'],
        statistics=stats,candidateVotes=votes,status='same ballot scope and alias verified; no geometry asserted'))
print(json.dumps(dict(schemaVersion=1,reviewedResearchHead='7efb576bfa8c17ad817a6d0dd580f172ea1a1faf',
    baselineMain='d470a000b031d65d0699d8dac3cb55e564baad46',researchPR=831,
    sources={'signedAnnouncement':{'url':'https://web.cec.gov.tw/api/file/6a2b4f0a-78c7-4694-8e21-4b93ca29d47c.pdf','sha256':'dc05f3ff6c4f37313f140184def4183d5471a3ea5c0fc7db95fd6151d7d7c3e5'},
        'scopeAttachment':{'url':'https://web.cec.gov.tw/api/file/ce11a7bc-9795-4e72-a299-5ed970f4643b.pdf','sha256':hashlib.sha256(source.read_bytes()).hexdigest()},
        'officialCountArchive':{'url':'https://vote.cec.gov.tw/home/assets/all.zip','sha256':hashlib.sha256(archive.read_bytes()).hexdigest(),'worksheetFile':name,'worksheetFileSha256':hashlib.sha256(raw).hexdigest()}},
    rejectedWholeVillageZeroCount=37,uniqueOriginalCombinedStationBallotCount=19,
    verifiedSameVillageAliasCount=2,combinedStationValidVotesAlreadyOnline=134,
    stationValuesNew=0,geometryNew=0,closureApproved=False,
    verifiedCombinedStations=out,verifiedSingleVillageScope=single),ensure_ascii=False,indent=2))
