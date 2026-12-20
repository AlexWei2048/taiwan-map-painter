from pathlib import Path
from zipfile import ZipFile
from collections import defaultdict
import sys,json,hashlib,subprocess
import xlrd
root=Path(sys.argv[1])
repo=Path(sys.argv[2])
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
zip_meta=('https://web.cec.gov.tw/api/file/85077165-534d-4997-afcd-860017aee63b.zip','d9e6067434013c192633fa660df1e76aed830e6763a3a172918160950fe96300')
zipped=root/'chiayi-2006.zip'
assert digest(zipped)==zip_meta[1]
with ZipFile(zipped) as z:
 assert len(z.namelist())==1
 data=z.read(z.namelist()[0])
 assert hashlib.sha256(data).hexdigest()=='aa25f6af3e82d42aac8d37cbbec6b035bd45ae9034dda7607b493b14f28c7430'
sheet=xlrd.open_workbook(file_contents=data).sheet_by_name('得票統計')
assert sheet.nrows==195 and sheet.ncols==13 and sheet.cell_value(0,11)=='投票日期：95年3月11日'
sources=[('200603','f9af5800-d44f-4670-92fe-91e97e2c0636','3c24806a5bd0a078a98db49f8e75a1908ec0a7a00d79953d142724dad19d7889'),('200606','90b79029-c4de-4eba-9949-1ae8ef7c560c','a24a22638525e1bdb9e142fffb39b81c78e6e728b518b6735490386d3efc7274')]
def roster(version,fingerprint):
 p=root/(version+'-euc.zip')
 assert digest(p)==fingerprint
 with ZipFile(p) as z: blob=z.read(z.namelist()[0])
 found={}
 for i,line in enumerate(blob.splitlines(),1):
  if not line.startswith((b'10020010',b'10020020')):continue
  code,raw=line.split(b',',1)
  township='東區' if code.startswith(b'10020010') else '西區'
  if code==b'10020020018':
   assert raw.hex()=='8ea1f1d48eafd0e78ea1cbde8ea1a1a1'
   name='磚磘里' # Exact stable code is corroborated by the official named district roster; preserve original character bytes.
  else:
   name=subprocess.check_output(['iconv','-f','EUC-TW','-t','UTF-8'],input=raw).decode().strip()
  assert name.endswith('里') and (township,name) not in found
  found[(township,name)]=(code.decode(),i)
 return found
r0,r1=[roster(v,h) for v,g,h in sources]
assert {k:v[0] for k,v in r0.items()}=={k:v[0] for k,v in r1.items()}
archive_path='assets/historical-by-election-returns/2006-chiayi-city-legislative.json'
archive=json.loads((repo/archive_path).read_text())
contest=next(c for c in json.loads((repo/'assets/history-by-elections.json').read_text())['contests'] if c['id']==archive['contestId'])
groups={}
stat=['electorate','ballots','valid','invalid']
for i,a in enumerate(archive['rows'],6):
 r=sheet.row_values(i)
 assert tuple(int(r[k]) for k in [0,3,4,5,6,7,11])==tuple(a[k] for k in ['station','votes1','votes2','valid','invalid','ballots','electorate'])
 raw=r[2]
 assert r[1]==a['districtAsPrinted'] and (raw==a['villageLabelAsPrinted'] or (126<=r[0]<=128 and raw=='磚\ue19d' and a['villageLabelAsPrinted']=='磚'))
 town=r[1];name='磚磘里' if raw=='磚\ue19d' else raw+'里'
 assert (town,name) in r0
 code,before=r0[(town,name)]
 g=groups.setdefault((town,name),{'townNameAsPrinted':town,'villageName':name,'rawWorkbookVillageLabel':raw,'villageOfficialCode':code,'ballotVotes':[0,0],'turnout':dict.fromkeys(stat,0),'originalRowReferences':[],'codebookLines':[before,r1[town,name][1]]})
 g['ballotVotes']=[x+y for x,y in zip(g['ballotVotes'],[a['votes1'],a['votes2']])]
 for k in stat:g['turnout'][k]+=a[k]
 g['originalRowReferences'].append({'station':a['station'],'workbookRow':i+1,'pdfPage':a['pdfPage']})
rows=list(groups.values())
assert set(groups)==set(r0) and len(rows)==108
for parent in [contest,*contest['town_results']]:
 relevant=rows if 'name' not in parent else [x for x in rows if x['townNameAsPrinted']==parent['name']]
 assert all(sum(x['turnout'][k] for x in relevant)==parent['turnout'][k] for k in stat),parent['turnout']
 assert all(sum(x['ballotVotes'][i] for x in relevant)==y['votes'] for i,y in enumerate(parent['candidates']))
counts={k:sum(u['townNameAsPrinted']==k for u in rows) for k in ['東區','西區']}
result={'schemaVersion':1,'candidateStatus':'pending-same-head-formal-review','sourcePR':338,'contestId':contest['id'],'date':contest['date'],'mapRenderable':False,'originalStationCount':len(archive['rows']),'districtCounts':counts,'dataCounts':{'villageUnits':108,'voteCells':216,'statisticsFields':432},'sources':{'archivePath':archive_path,'cecWorkbookZip':{'url':zip_meta[0],'sha256':zip_meta[1],'memberSha256':hashlib.sha256(data).hexdigest()},'risOfficialCodebooks':[{'version':v,'url':'https://www.ris.gov.tw/documents/data/5/1/'+k+'.zip','sha256':h} for v,k,h in sources],'officialDistrictName':{'originalEucTW':'8eafd0e7','villageCode':'10020020018','district':'西區','normalizedName':'磚磘里','source':'https://build.fhir.org/ig/fhir-nidrs/nidrs/CodeSystem-cdc-village-code.html'},'administrativeChangeNotice':'https://www.dgbas.gov.tw/public/data/dgbas03/bs1/%E8%A1%8C%E6%94%BF%E5%8D%80%E5%9F%9F%E5%8F%8A%E6%9D%91%E9%87%8C%E4%BB%A3%E7%A2%BC/66301462271.pdf#page=7'},'unresolved':['未验当届边界；未从地址或距离认定辖区；西区造字保留原字符及原源值。'],'units':rows}
if (root/'dgbas-2006.pdf').is_file():result['sources']['administrativeChangeNoticeSha256']=digest(root/'dgbas-2006.pdf')
(root/'chiayi-reviewed-candidate.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
print('Exact workbook rows:',len(archive['rows']),'counts:',counts,'upper: 2 districts + city; 216 votes, 432 statistics')
