"""Replay aggregate lines only (requires xlrd). See HANDOFF for source downloads.
python verify.py nam.pdf cec.zip directory.json directory-with-4-baseline-files
"""
import hashlib,json,sys,zipfile
from pathlib import Path
from collections import defaultdict
import xlrd
notice,archive,catalog,base=map(Path,sys.argv[1:])
def digest(s):return hashlib.sha256(s).hexdigest()
ph,zh,ch=map(lambda p:digest(p.read_bytes()),[notice,archive,catalog])
assert ph=='e7681921b514396ca78b3e9a45070f2a4f0364ba9849c323845803f6257e60d1'
assert zh=='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
relations=json.loads(Path(__file__).with_name('page-headers.json').read_text())
assert sorted(p for r in relations for p in r['pages'])==list(range(1,12))
outgoing=defaultdict(set)
for r in relations:
 outgoing[r['fromNeighbor']].add((r['toVillage'],r['toNeighbor']))
splits=sorted(n for n,v in outgoing.items() if len(v)>1)
assert splits==['003','008']
catalogue,=[d for d in json.loads(catalog.read_text())['depts'] if d['deptName']=='那瑪夏區']
idmap={r['liName']:r['liCode'] for r in catalogue['lis']}
assert catalogue['deptCode']=='380' and idmap['達卡努瓦里']=='001' and idmap['瑪星哈蘭里']=='004'
wanted={'達卡努瓦里','瑪星哈蘭里'}
assert {r['toVillage'] for r in relations}==wanted
z=zipfile.ZipFile(archive)
result=[]
for n,office,sheetname in [(1,'mayor','高雄市'),(2,'council','第1選舉區'),(3,'township','那瑪夏區')]:
 f=base/f'2026-{office}-regional.json'
 j=json.loads(f.read_text())
 m,=[x for x in z.namelist() if f'縣表3-{n}-64000' in x]
 raw=z.read(m);s=xlrd.open_workbook(file_contents=raw).sheet_by_name(sheetname)
 header,=[i for i,c in enumerate(s.row_values(1)) if '有效票數' in c]
 numbered={c['id']:str(c['number']) for c in j['candidates']}
 workbook_numbers=[c.split('\n')[0] for c in s.row_values(2)[3:header]]
 assets={u['nameOfficial']:u for u in j['units'] if u['townOfficial']=='那瑪夏區' and u['nameOfficial'] in wanted}
 assert set(assets)==wanted
 for name in sorted(wanted):
  u=assets[name]; sta,=u['stationIds']
  row,=[i for i in range(5,s.nrows) if s.cell_value(i,1)==name and str(s.cell_value(i,2)).zfill(4)==sta]
  nval=lambda i:int(s.cell_value(row,i).replace(',',''))
  stats=dict(zip(['valid_votes','invalid_votes','ballots_cast','registered_voters'],[nval(header+i) for i in [0,1,2,6]],strict=True))
  votes={k:nval(3+i) for i,k in enumerate(workbook_numbers)}
  assert stats==u['statistics'] and sum(votes.values())==stats['valid_votes']
  assert stats['valid_votes']+stats['invalid_votes']==stats['ballots_cast']<=stats['registered_voters']
  assert {numbered[k]:v for k,v in u['votes']}==votes
  assert u['cecVillageId']==idmap[name] and u['cecTownId']==catalogue['deptCode']
  result.append(dict(office=office,contestId=u['contestId'],existingUnitId=u['id'],villageOfficial=name,cecVillageId=idmap[name],existingReferenceMapId=u['referenceMapId'],station=sta,statistics=stats,workbookMember=m,workbookSha256=digest(raw),workbookSheet=sheetname,workbookRow=row+1,baselineSha256=digest(f.read_bytes())))
f=base/'2024-president-regional.json'
j=json.loads(f.read_text())
old,=[u for u in j['units'] if u['townOfficial']=='那瑪夏區' and u['nameOfficial'] in wanted]
assert old['nameOfficial']=='達卡努瓦里'
assert old['statistics']['valid_votes']==sum(v for _,v in old['votes'])
out=dict(taskId='village-geography:2026:64000:380:2026-07-01',countyCode='64000',townOfficial='那瑪夏區',effectiveDate='2026-07-01',
 sources=dict(localAuthority='https://cishan-house.kcg.gov.tw/News_Content.aspx?n=4EAE6D6C2DD314EA&s=B21346E26F606739&sms=0269B6C93E109CA8',
  neighborhoodPdf='https://orgws.kcg.gov.tw/001/KcgOrgUploadFiles/49/RelFile/9915/528842/02f116fa-1893-4c96-9fef-d63ebfc382aa.pdf',neighborhoodPdfSha256=ph,
  cecArchive='https://vote.cec.gov.tw/home/assets/all.zip',archiveSha256=zh,
  cecDirectory='https://info.cec.gov.tw/vote2026/static/json/dist/64000_deptLi.json',cecDirectorySha256=ch,
  repoBaseline='c3cf04b3cd67ba14bf21cceaafc710b6b0b611e4'),
 neighborhoodRelations=relations,oldNeighborOutgoingToMultiple=['003','008'],relationsApplyOnlyToListedAddresses=True,
 preSplitExistingUnit=dict(office='president',electionDate=j['electionDate'],id=old['id'],name=old['nameOfficial'],sourceId=old['sourceCode'],statistics=old['statistics'],baselineSha256=digest(f.read_bytes())),
 postSplitExistingUnits=result,geometryVerified=False,comparableByDirectVillageMatch=False,doNotRedistributeHistoricVotes=True)
print(json.dumps(out,ensure_ascii=False,indent=2))
