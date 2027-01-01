"""Replay fixed CEC ballots, nine RIS original rosters, later RIS archive and existing 2011 geometry for 71 old Kaohsiung township village references."""
import json,hashlib,zipfile,tarfile,io,gzip,pathlib,subprocess,collections,sys
P=pathlib.Path
D='sources/history-expansion/research/2005-kaohsiung-township-sameday71/'
Q='reports/research-handoffs/20261231-2005-kaohsiung-township-sameday71/'
priorRoot='assets/village-history/2011-01-01/'
build='--build' in sys.argv
def data(p):return P(p).read_bytes()
def read(p):return json.loads(data(p))
def sha(b):return hashlib.sha256(b).hexdigest()
def compact(x):return (json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n').encode()
def git(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def pin(p):b=data(p);return {'path':p,'sha256':sha(b),'blob':git(b),'bytes':len(b)}
archivePath=D+'originals.tar.gz'
if build:
 names=sorted([x.name for x in P('raw').iterdir() if x.name.startswith(('township-','mayor-','council-tickets-','council-profiles-','ris')) or x.name in ('atlas.json','crosswalk.pdf')])
 f=io.BytesIO()
 with tarfile.open(fileobj=f,mode='w') as t:
  for n in names:
   b=data('raw/'+n);info=tarfile.TarInfo(n);info.size=len(b);info.mtime=0;info.mode=0o644;t.addfile(info,io.BytesIO(b))
 P(archivePath).write_bytes(gzip.compress(f.getvalue(),mtime=0))
with tarfile.open(archivePath) as t:
 original={n:t.extractfile(n).read() for n in t.getnames()}
def raw(n):return json.loads(original[n])
def roster(b):
 with zipfile.ZipFile(io.BytesIO(b)) as z:r=z.read(z.namelist()[0]).decode('big5','replace')
 rows=[x.split(',') for x in r.splitlines() if ',' in x]
 return {a[0]:a[1].strip() if len(a)==2 or not a[2] else a[2].strip() for a in rows}
r9=[roster(original[f'ris{i}.zip']) for i in range(9)]
arch='sources/history-expansion/research/2009-taoyuan-roster-reference/official-ris-rosters.tar.gz'
assert sha(data(arch))=='29f31e460292daacea2ca76b9e12820644aa6f69fed5c47c76237f0d52c0d215'
with tarfile.open(arch) as t:late={n:roster(t.extractfile(n).read()) for n in t.getnames() if n.endswith('.zip')}
assert len(late)==8
oldRef=priorRoot+'10012-2008-reference.json';fengRef=priorRoot+'10012-2005-township-fengshan74-reference.json';parentRef=priorRoot+'10012-2008-office-split-reference.json';modernRef=priorRoot+'64000-2012-reference.json'
proofPrior='reports/research-handoffs/20261226-2008-kaohsiung-household-office-reference/proof.json'
parentProof=read(proofPrior)['counties']['10012']['geometry']
assert sha(data(parentRef))==parentProof['newSHA256']=='d38c2272f45fc4eb7895aa9fd3161f501a904d49ef83e30ddf4c968b7dfadaf2'
assert sha(original['atlas.json'])==parentProof['sourceSHA256']=='d2870865b34a18cf0a5108c95ace73ca72c27b381c532b79035156c69e4c6595'
assert parentProof['verifiedCoordinateSets']==431 and parentProof['materialOverlapPairs']==[]
assert sha(data(modernRef))==parentProof['prior'][0][1]
assert sha(original['crosswalk.pdf'])=='369907fe5c5c7b0c7a6163907b30173ee267749497f1ec9f7cf97b954af888c5'
parent=read(parentRef);mod={x['geoOriginalId']:x for x in read(modernRef)}
rawAtlas={x['properties']['id']:x['properties'] for x in raw('atlas.json')['objects']['64000']['geometries']}
oldGeo=read(oldRef)+read(fengRef);pmap={x['id']:x for x in parent};assert len(parent)==431 and len(oldGeo)==388 and len({x['id'] for x in oldGeo})==388 and all(x==pmap[x['id']] for x in oldGeo)
oldIds={x['id'] for x in oldGeo}
crosswalk=subprocess.run(['pdftotext','-layout','-','-'],input=original['crosswalk.pdf'],stdout=subprocess.PIPE,check=True).stdout.decode().splitlines()
towns={'10012030':'大寮鄉','10012080':'岡山鎮','10012190':'旗山鎮'};excluded={'大寮鄉':{'復興村','光武村'},'岡山鎮':{'臺上里','復興里','仁愛里','四維里','信義里','忠孝里'},'旗山鎮':{'鼓山里','和平里','新山里','糖廠里','湄洲里','竹峰里','東昌里'}}
oldShards={o:'assets/village-elections/2005-'+o+'-regional/10012.json' for o in ['township','mayor','council']}
oldNodes={o:read(f) for o,f in oldShards.items()}
# This later same-day executive/council supplement is separately proven. Reverse
# its exact marker before replaying the fixed prior ballot byte commitments.
if not build:
 previous=read(Q+'proof.json')['originalSameDayReplay']
 for office,pinned in [('mayor','9fb9676ab70bbafdc46dd210b9f3bea59e1db5fcaadacf35cab1e988b6a7d384'),('council','f5d08381ee33bb4a9e718d9e307234b8416db0ed24913cd8a10f387d6b615e6a')]:
  x=oldNodes[office]
  if 'kaohsiung2005ExecutiveCouncil71Reference' in x:
   m=x.pop('kaohsiung2005ExecutiveCouncil71Reference');b=data('reports/research-handoffs/20261231-2005-kaohsiung-executive-council-sameday142/proof.json');assert sha(b)=='b076686535784fd1fb077dd9b5fe74c4e3d91d5a6ccb9c8ef2139f8904d5f95d'
   q=json.loads(b);e=q['offices'][office];assert q['exactElectionDayBoundary'] is False and e['formalDataUnchanged'] is True and m==e['pin'] and sha(compact(x))==m['oldShardSHA256'] and len(e['rows'])==71 and len(e['held'])==15
   units={u['id']:u for u in x['units']}
   for r in e['rows']:
    u=units[r['id']];assert m['unitCodes'][u['id']]==r['mapId'] and u['nameOfficial']==r['name'] and u['townCode']==r['townCode'] and u['originalReportingCode']==r['originalReportingCode'] and u['originalReportingKey']==r['originalReportingKey'] and u['votes']==r['votes'] and u['statistics']==r['statistics']
  if 'fengshan2005ExecutiveCouncil74Reference' in x:
   marker=x.pop('fengshan2005ExecutiveCouncil74Reference');proofPath='reports/research-handoffs/20261231-2005-kaohsiung-fengshan-'+office+'74/proof.json'
   b=data(proofPath);assert sha(b)==pinned==marker['proofSHA256'] and marker['proofFile']==proofPath
   proof0=json.loads(b);assert proof0['sourceFile']==oldShards[office] and proof0['office']==office and proof0['exactElectionDayBoundary'] is False and proof0['formalDataUnchanged'] is True and proof0['all77OriginalVotesAndStatsExact'] is True and proof0['unitCodes']==marker['unitCodes']
   assert sha(compact(x))==proof0['oldShardSHA256']==marker['oldShardSHA256'] and git(compact(x))==previous[office]['oldBlob']

s=oldNodes['township'];old={**s};old.pop('kaohsiung2005Township71Reference',None)
assert sha(compact(old))=='c6700257d2bbbec9370235122d42967b8f7ae5263536bb97cde592c9452ccf79'
def rows(j):return [r for a in j.values() for r in a]
def rowkey(x):return ':'.join(x[k] for k in ['prv_code','city_code','area_code','dept_code','li_code'])
statsKeys=['registered_voters','ballots_cast','valid_votes','invalid_votes'];sourceKeys=['votable_population','vote_ticket','valid_ticket','invalid_ticket']
srcReplay={}
for office,x in oldNodes.items():
 units=[u for u in x['units'] if u['townCode'] in towns]
 assert len(units)==86
 cs={u['id']:u for u in x['candidates']};rr=collections.defaultdict(list);pp=collections.defaultdict(list)
 for r in rows(raw(office+'-tickets-L.json')):rr[rowkey(r)].append(r)
 for r in rows(raw(office+'-profiles-L.json')):pp[rowkey(r)].append(r)
 for u in units:
  a,b=rr[u['id']],pp[u['id']];assert len(b)==1 and len(a)==len(u['votes'])
  assert {str(z['cand_no']):z['ticket_num'] for z in a}=={cs[k]['number']:v for k,v in u['votes']}
  assert all(b[0][f]==u['statistics'][k] for f,k in zip(sourceKeys,statsKeys))
  assert all(r['area_name']==u['nameOfficial'] and r['li_code']==u['originalReportingCode'] for r in a+b)
 parents=[]
 for tc,tn in towns.items():
  uu=[u for u in units if u['townCode']==tc];a=[r for r in rows(raw(office+'-tickets-D.json')) if r['area_name']==tn];b=[r for r in rows(raw(office+'-profiles-D.json')) if r['area_name']==tn]
  assert len(b)==1 and len(a)>0
  pv={str(z['cand_no']):z['ticket_num'] for z in a}
  assert pv=={cs[k]['number']:sum(dict(u['votes'])[k] for u in uu) for k,v in uu[0]['votes']}
  ps={k:sum(u['statistics'][k] for u in uu) for k in statsKeys};assert all(b[0][f]==ps[k] for f,k in zip(sourceKeys,statsKeys))
  parents.append({'town':tn,'units':len(uu),'votes':pv,'stats':ps})
 srcReplay[office]={'file':oldShards[office],'oldBlob':git(compact(old) if office=='township' else compact(x)),'units':len(units),'voteCells':sum(len(u['votes']) for u in units),'statCells':4*len(units),'parents':parents}
rowsOut=[];hold=[];selected=[]
for tc,tn in towns.items():
 us=[u for u in s['units'] if u['townCode']==tc];g=[g for g in parent if g['townId']==tc]
 for u in us:
  name=u['nameOfficial'];fs=[f for f in g if f['nameOfficial']==name]
  if name in excluded[tn]:
   hold.append([u['id'],tn,name,'merger/split recipient or unresolved map/name']);continue
  assert len(fs)==1
  f=fs[0];oc,nc=f['id'],f['geoOriginalId']
  assert all(r.get(oc)==name for r in r9)
  assert all(r.get(oc)==name for k,r in late.items() if k not in ('99-11.zip','101-12.zip'))
  assert all(late[k].get(nc)==f['geoNameOfficial'] for k in ('99-11.zip','101-12.zip'))
  rawG=rawAtlas[nc];assert rawG=={'id':nc,'name':f['geoNameOfficial'],'town':nc[:8],'county':'64000'}
  oldPart=' '.join([oc[:8],oc[8:],'高雄縣'+tn,name]);newPart=' '.join([nc[:8],nc[8:],'高雄市'+{'大寮鄉':'大寮區','岡山鎮':'岡山區','旗山鎮':'旗山區'}[tn],f['geoNameOfficial']])
  lines=[l for l in crosswalk if oldPart in ' '.join(l.split()) and newPart in ' '.join(l.split())];assert len(lines)==1,(name,oldPart,newPart)
  assert all(f[k]==mod[nc][k] for k in ['d','box','center','labelAnchor']) and f['mappingEvidence']=='64000-merger-crosswalk.txt'
  others={}
  for o,x in oldNodes.items():
   c=[v for v in x['units'] if v['townOfficial']==tn and v['nameOfficial']==name]
   assert len(c)==1 and c[0]['originalReportingCode']==u['originalReportingCode']
   others[o]=c[0]['id']
  assert u['sourceCode'] is None and u['boundaryStatus']=='missing' and u['comparability']=='unverified' and u['unitType']=='village' and u['id'] not in old['historicalReferenceScope']['unitCodes'] and u['id'] not in old['fengshan2005Township74Reference']['unitCodes']
  rowsOut.append({'id':u['id'],'town':tn,'townCode':tc,'name':name,'mapId':oc,'geoOriginalId':nc,'oldOfficialRIS':oc,'newOfficialRIS':nc,'crosswalkLine':lines[0].strip(),'sourceReportingKey':u['originalReportingKey'],'votes':u['votes'],'statistics':u['statistics'],'sameDayUnitIds':others})
  selected.append(f)
assert collections.Counter(x['town'] for x in rowsOut)=={'大寮鄉':24,'岡山鎮':29,'旗山鎮':18} and len(hold)==15
extra=[f for f in parent if f['id'] in {x['mapId'] for x in rowsOut} and f['id'] not in oldIds]
extraPath=priorRoot+'10012-2005-township-gangshan29-reference.json';assert len(extra)==29 and all(f['townId']=='10012080' for f in extra)
if build:P(extraPath).write_bytes(compact(extra))
else:assert data(extraPath)==compact(extra)
F=oldGeo+extra;targetIds={x['mapId'] for x in rowsOut};assert len(targetIds)==71 and len(F)==417
selectedFeatures=[x for x in F if x['id'] in targetIds];assert sorted(x['id'] for x in selectedFeatures)==sorted(targetIds)
pinData={'oldShardSHA256':sha(compact(old)),'oldMatched':334,'oldGeometryCount':388,'oldGeometrySHA256':sha(compact(oldGeo)),'geometryCount':417,'geometrySHA256':sha(compact(F)),'newGeometryFile':extraPath,'newGeometrySHA256':sha(compact(extra)),'files':[oldRef,fengRef,extraPath],'unitCodes':{x['id']:x['mapId'] for x in rowsOut},'selectedGeometrySHA256':sha(compact(selectedFeatures))}
if build: s['kaohsiung2005Township71Reference']=pinData;P(oldShards['township']).write_bytes(compact(s))
else:assert s['kaohsiung2005Township71Reference']==pinData
# Fixed original source rows are retained in a byte-exact deterministic archive.
sourceURLs={}
for o,code,el,county in [('township','D2/00','01d4e5b37a39e04e65f1f7ab79cc5be4','01'),('mayor','C2/00','0da76d11a1f55dded2bbc358b26cd293','10'),('council','T2/T1','b7242ac7d8f160998b8e2d07293c9785','01')]:
 for typ in ['tickets','profiles']:
  for lev in ['L','D']+(['A'] if o=='council' else []):
   n=f'{o}-{typ}-{lev}.json';sourceURLs[n]=f'https://db.cec.gov.tw/static/elections/data/{typ}/ELC/{code}/{el}/{lev}/{county}_012_00_000_0000.json'
ris=['9e7fbeeb-a18d-4d55-9598-4ac862651166','953174f6-d700-4715-83e8-67df451f2399','3c2a418f-d610-45b0-85b8-501b99abee27','193fb02d-7098-4474-87d0-7d57e09f1f43','d58b446e-3fc5-4e96-91f5-c3e87636f253','f25d172e-b5f0-4d63-be45-3d5e4ecbd72b','941f1517-b45d-4813-bbe4-204db3112cc2','b6f8c366-003e-4e2e-b168-b0cfeb11b482','ec0f6883-c6a0-4777-a092-88c0af672537']
sourceURLs.update({f'ris{i}.zip':'https://www.ris.gov.tw/documents/data/5/1/'+k+'.zip' for i,k in enumerate(ris)})
sourceURLs.update({'atlas.json':parentProof['sourceURL'],'crosswalk.pdf':'https://www.ris.gov.tw/documents/data/8/4/8968abc9-5dd0-4ed8-95e3-870b5acfd281.pdf'})
assert set(sourceURLs)==set(original)
orig={k:{'url':sourceURLs[k],'sha256':sha(v),'bytes':len(v)} for k,v in sorted(original.items())}
lineage={'official95':{'url':'https://www.dgbas.gov.tw/public/data/dgbas03/bs1/行政區域及村里代碼/66301462271.pdf#page=4','freshHTTP':403,'indexedOfficialRows':['95.2.1 旗山鼓山併湄洲、和平併竹峰、新山併湄洲及竹峰、糖廠併東昌','95.2.1 大寮復興併光武','95.1.1前 岡山仁義從忠孝分割；原94.9/94.12 RIS已列仁義但是當屆CEC三票種未列']},'official96':{'url':'https://www.dgbas.gov.tw/public/data/dgbas03/bs1/行政區域及村里代碼/7861046671.pdf#page=1','freshHTTP':403,'indexedOfficialRows':['96.9.1 岡山仁愛與四維併信義']},'freshLocal':[{'url':'https://tcmb.culture.tw/zh-tw/detail?id=259699&indexCode=Culture_Object','sha256':'8b56e6500bd653dfa47df806ea708fafcb26f33900e1c2a2bcb1b413fb2acbcb','bytes':370460,'http':200,'verified':'95.2.1復興併光武'},{'url':'https://urban-web.kcg.gov.tw/KDA/web_upload/KDA05/KDA0501/20181126164451-7.pdf#page=26','sha256':'240aeccaf45503774747d73595eb2d511a4b2e32153a9ee92ec1979f048f4a2a','bytes':24770949,'http':200,'verified':'96年裁撤仁愛與四維，新增仁義；與RIS先列仁義時間差不裁定，保留忠孝/仁義'}]}
proof={'schemaVersion':1,'scope':'2005-12-03 old Kaohsiung County township chiefs in Daliao, Gangshan, Qishan only; nonlegal 2011 reference','pin':pinData,'referenceGeometryMatches':71,'rows':rowsOut,'hold':hold,'sources':orig,'archive':pin(archivePath),'laterRIS':pin(arch),'geometrySource':{'parent':pin(parentRef),'modern':pin(modernRef),'priorProof':pin(proofPrior),'priorRawGeometryValid':parentProof['verifiedCoordinateSets'],'priorMaterialOverlapPairs':[]},'lineage':lineage,'originalSameDayReplay':srcReplay,'strictLimits':'Only three original township ballots geographic references (24/29/18). 86 actual units each of township mayor council source independently replayed incl three parents each. Original 15 excluded rows and unprinted Renyi no mapping; do not allocate merged/split units, preserve all election-day legal boundary, original code, roster and cross-year gaps. Existing 334 strict maps and other counties/elections remain unchanged. Prior topology verified 431 exact source projected paths; selected 71 objects copied byte-equivalent, 42 already present and 29 new existing source features.'}
if build:P(Q+'proof.json').write_bytes(compact(proof))
else:assert data(Q+'proof.json')==compact(proof)
print('PASS',len(rowsOut),len(hold),[v['voteCells'] for v in srcReplay.values()],git(compact(s)),sha(compact(proof)))
