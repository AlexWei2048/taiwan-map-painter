import json,gzip,collections,glob,csv,tarfile,re,html,xlrd,hashlib,pathlib,os,sys,copy,importlib.util,subprocess
D=pathlib.Path(__file__).resolve().parent;R=D.parents[3];os.chdir(R)
create='--create' in sys.argv;workbook=pathlib.Path(sys.argv[1]);bulletin=pathlib.Path(sys.argv[2])
def js(j):return (json.dumps(j,ensure_ascii=False,separators=(',',':'))+'\n').encode()
def sha(b):return hashlib.sha256(b).hexdigest()
def git(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def pin(p):
 b=pathlib.Path(p).read_bytes();return dict(git=git(b),sha256=sha(b))
assert sha(workbook.read_bytes())=='525171f4c6636334051b5067abd8770bae77013e3e5e77b83a74dcb1dfdd7a8a'
assert sha(bulletin.read_bytes())=='87925670e1e0a9a71b74b03be36e556a51ec680e949592f7124b6ba4aaab2aac'
proofPath=str(D.relative_to(R))+'/proof.json'
identity=dict(kind='official_ris_cec_election_period',proofFile=proofPath,risMonths=['11509','11510','11511'],electionDate='2026-11-28')
extension='chiayi64Extension';sourceId='20270101-chiayi-772-64-exact'
a='sources/history-expansion/research/2026-chiayi-county-mountain-council-village-returns/'
risPath='sources/history-expansion/research/2026-ris-cec-official-village-code-467/raw/';ris=os.environ.get('RIS_ARCHIVES',risPath).rstrip('/')+'/'
shard='assets/village-elections/2026-council-mountain/10010.json';current=json.load(open(shard));s=copy.deepcopy(current)
if extension in s:
 ids={u['id'] for u in s['units'] if u.get('sourceId')==sourceId}
 s['units']=[u for u in s['units'] if u.get('sourceId')!=sourceId]
 for id in ids:del s['councilWorkbook2026']['rows'][id]
 del s[extension]
assert git(js(s))=='b57a433c35543d208cf89e3c90469ff10eb39565'
raw=json.load(open('assets/village-precincts/2026-council-mountain-10010.json'))['stations'];old=set((u['townOfficial'],u['nameOfficial']) for u in s['units']); oldstations=set(x for u in s['units'] for x in u['stationIds'])
ss={x['station']:x for x in json.load(gzip.open(a+'station-returns.json.gz','rt'))};paper=json.load(gzip.open(a+'bulletin-station-scope-page2.json.gz','rt'));spec=importlib.util.spec_from_file_location('paperreader',a+'read_bulletin.py');reader=importlib.util.module_from_spec(spec);spec.loader.exec_module(reader);assert paper==reader.read(str(bulletin))

tv=collections.defaultdict(list)
for x in json.load(gzip.open(a+'public-original-units.json.gz','rt')):tv[(x['town'],x['originalScopeLabel'])].append(x)
with tarfile.open(a+'scope-02-originals.tgz') as t:
 j=json.load(t.extractfile('scope/0210010.json'))
 online=collections.defaultdict(list);byVillage=collections.defaultdict(set)
 for d in j['depts']:
  for l in d['lis']:
   for st in l['tboxs']:
    lab=html.unescape(re.sub('<[^>]*>','',st['ScopeLiName']))
    if '不含' in lab:continue
    rec=(d['deptCode'],l['liCode'],l['liName']);online[st['tboxNo']].append(rec);byVillage[rec].add(st['tboxNo'])
maps={m:{} for m in ['11509','11510','11511']};site={m:{} for m in ['11510','11511']}
for c,t,n in csv.reader(gzip.open(ris+'11509.gz','rt')):
 if c.startswith('10010'):maps['11509'][t,n]=c
for m in ['11510','11511']:
 for f in glob.glob(ris+m+'-*.gz'):
  for r in json.load(gzip.open(f,'rt'))['responseData']:
   c=r['district_code']
   if c.startswith('10010'):maps[m][c[:8],r['village']]=c;site[m][r['site_id'][3:],r['village']]=c
assert maps['11509']==maps['11510']==maps['11511'] and site['11510']==site['11511'];print('RIS',len(maps['11509']))
shapePath='assets/map-villages-current-2.json';geo=[f for f in json.load(open(shapePath)) if f['county']=='嘉义县'];shape={f['id']:f for f in geo};assert len(shape)==len(geo)
mayor={(u['townOfficial'],u['nameOfficial']):u for u in json.load(open('assets/village-elections/2026-mayor-regional/10010.json'))['units']}
single=collections.defaultdict(list);compound=[];bad=set();paperByVillage=collections.defaultdict(set)
for r in raw:
 names=[x.strip().strip('、') for x in r['originalLabels']]
 if len(names)==1:single[(r['townOfficial'],names[0])].append(r)
 else:compound.append((r,names))
 h=ss[r['station']]
 for x in paper[r['station']]['rows']:
  if '山地原住民' in x['electorateRaw']:paperByVillage[(r['townOfficial'],x['villageRaw'])].add(r['station'])
 if h['statistics']['registered_voters']>0 and h['scopeState']!='official_sources_agree':
  bad.update((r['townOfficial'],x['village']) for x in h['source']['onlineScopeRows'] if x['state'].startswith('included'))
  bad.update((r['townOfficial'],x['villageRaw']) for x in paper[r['station']]['rows'] if '山地原住民' in x['electorateRaw'])
badall=set((r['townOfficial'],x) for r,nn in compound for x in nn)
fresh=[];held=collections.defaultdict(list);F=['registered_voters','ballots_cast','valid_votes','invalid_votes']
book=xlrd.open_workbook(str(workbook)).sheet_by_name('第7選舉區');archs={}
for key,p in [('823','assets/village-precincts/2026-council-reporting-10010-mountain.json'),('772-original','assets/village-precincts/2026-council-reporting-10010-mountain-762-772-original.json')]:
 archs[key]=json.load(open(p))['units']
for k,rr in single.items():
 if k in old or k in badall or sum(r['statistics']['registered_voters'] for r in rr)<=0:continue
 why=None
 if k in bad:why='other conflicting or lacks online positive'
 elif any(r['station'] in oldstations for r in rr):why='station used'
 elif any(r['statistics']['registered_voters']>0 and (ss[r['station']]['scopeState']!='official_sources_agree' or [x['village'] for x in ss[r['station']]['scopeMembers']]!=[k[1]]) for r in rr):why='station scope'
 elif len(tv[k])!=1 or tv[k][0]['candidateVotes'].get('council:10010:07:001')!=sum(r['statistics']['valid_votes'] for r in rr):why='TV'
 elif k not in mayor:why='official mayor roster exact name missing'
 else:
  m=mayor[k];ct=m['cecTownId'];cv=m['cecVillageId'];code=site['11510'].get(k);rid=m['referenceMapId'];pos={r['station'] for r in rr if r['statistics']['registered_voters']>0};allids={r['station'] for r in rr}
  if not code or site['11511'].get(k)!=code or maps['11509'].get((code[:8],k[1]))!=code:why='RIS exact'
  elif rid!=code or rid not in shape or shape[rid]['name']!=m['name'] or shape[rid]['town']!=m['town']:why='map reference exact'
  elif any(set(online[r])!={(ct,cv,k[1])} for r in pos):why='raw CEC online active mismatch'
  elif not pos.issubset(byVillage[ct,cv,k[1]]) or not byVillage[ct,cv,k[1]].issubset(allids):why='raw CEC scope station completeness'
  elif not pos.issubset(paperByVillage[k]) or not paperByVillage[k].issubset(allids):why='direct bulletin scope station completeness'
  elif any({x['villageRaw'] for x in paper[r]['rows'] if '山地原住民' in x['electorateRaw']}!={k[1]} for r in pos):why='direct bulletin scope exact'
  else:
   for r in rr:
    rr0=book.row_values(r['sourceLocator']['row']-1);stats={f:int(rr0[c]) for f,c in zip(F,[10,6,4,5])}
    assert str(rr0[2]).zfill(4)==r['station'] and rr0[1]==k[1] and stats==r['statistics']==ss[r['station']]['statistics'] and int(rr0[3])==r['votes'][0][2]
   overlaps=[]
   for key,rows in archs.items():
    for x in rows:
     ast={e['station'] for e in x['stationEvidence']}
     if not ast.intersection(allids):continue
     if x['townOfficial']!=k[0] or x['originalMembers']!=[k[1]] or ast!=allids or x['statisticsAfter']!={f:sum(r['statistics'][f] for r in rr) for f in F}:
      why='archive nonidentical overlap';break
     overlaps.append((key,x['reportingKey']))
   if not why:fresh.append((k,rr,code,overlaps))
 if why:held[why].append(k)
print('fresh',len(fresh),'stations',sum(len(rr) for k,rr,code,o in fresh),'stats',{f:sum(r['statistics'][f] for k,rr,c,o in fresh for r in rr) for f in F})
print('holds',{k:len(v) for k,v in held.items()});print({k:v[:10] for k,v in held.items() if k!='other conflicting or lacks online positive'})
print('archive overlap',collections.Counter(k for t,rr,c,oo in fresh for k,_ in oo));print('Alishan',[(k,c,o) for k,rr,c,o in fresh if k[0]=='阿里山鄉'])

assert len(fresh)==64 and sum(len(rr) for k,rr,code,o in fresh)==95
assert collections.Counter(key for k,rr,c,o in fresh for key,_ in o)=={'772-original':46}
assert len(maps['11509'])==358
report=dict(schemaVersion=1,scope='64 positive whole original Chiayi mountain villages; exact CEC dual scope and raw original, no allocation or legal boundary claim',countyCode='10010',ballot='mountain',electionDate='2026-11-28',oldShardSHA256=sha(js(s)),oldShardGit=git(js(s)),workbook=dict(url='https://vote.cec.gov.tw/home/assets/all.zip',zipSHA256='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d',memberSHA256=sha(workbook.read_bytes())),signedBulletin=dict(url='https://web.cec.gov.tw/api/file/1b089ce2-9bb9-4887-a2e1-6eaa7c23dcab.pdf',sha256=sha(bulletin.read_bytes()),page=2,semanticStationRows=540),fixedResearchHead='837dec817c4afcef8958ad6adcda6f5097ac3f2b',researchSources={a+f:pin(a+f) for f in ['station-returns.json.gz','public-original-units.json.gz','bulletin-station-scope-page2.json.gz','scope-02-originals.tgz','read_bulletin.py','taiwanvotes-candidate.csv']},risArchives={risPath+pathlib.Path(f).name:pin(f) for f in sorted(glob.glob(ris+'115*.gz'))},risExactCountyVillages=358,formalInputs={p:pin(p) for p in ['assets/village-precincts/2026-council-reporting-10010-mountain.json','assets/village-precincts/2026-council-reporting-10010-mountain-762-772-original.json','assets/village-precincts/2026-council-mountain-10010.json']},geometry=dict(file=shapePath,countyFeatureCount=len(geo),parsedCountySHA256=sha(subprocess.check_output(['node','-e',"process.stdout.write(JSON.stringify(JSON.parse(require('fs').readFileSync(process.argv[1])).filter(x=>x.county==='嘉义县'))+'\\n')",shapePath])),date='2026-11-26',electionDayLegalBoundary=False),held=held,accepted=[])
new=copy.deepcopy(s);unitCodes={}
for k,rr,code,oo in fresh:
 m=mayor[k];id='2026-11-28:council:10010:07:'+k[0]+':'+k[1];stats={f:sum(r['statistics'][f] for r in rr) for f in F};votes=[['council:10010:07:001',stats['valid_votes']]]
 u=dict(id=id,county='嘉义县',countyOfficial='嘉義縣',countyCode='10010',town=m['town'],townOfficial=k[0],townCode=m['townCode'],townCodeStatus=m['townCodeStatus'],name=m['name'],nameOfficial=k[1],sourceCode=code,sourceCodeStatus='official_ris_election_period_corroborated',sourceCodeEvidence=identity,cecTownId=m['cecTownId'],cecVillageId=m['cecVillageId'],referenceMapId=code,districtCode='07',contestId='council:10010:07',unitType='village',statistics=stats,votes=votes,stationIds=[r['station'] for r in rr],sourceRows=[r['sourceLocator']['row'] for r in rr],printedVillageLabels=[k[1]],stationEvidence=[dict(id=r['station'],sourcePR=772,originalWorkbookSha256=report['workbook']['memberSHA256'],worksheet='第7選舉區',workbookRows=[r['sourceLocator']['row']],scopeStatus='official_sources_agree' if r['statistics']['registered_voters'] else 'zero_registered_original_station') for r in rr],sourceId=sourceId,sourceGrain='explicit_station_village_mapping',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
 assert id not in new['councilWorkbook2026']['rows'];new['councilWorkbook2026']['rows'][id]=u['sourceRows'];new['units'].append(u);unitCodes[id]=[code,shape[code]['name']]
 report['accepted'].append(dict(id=id,unit=u,archiveExactKeys=oo,stationProof=[dict(station=r['station'],original=r,online=[list(t) for t in online[r['station']]],paper=paper[r['station']],priorScopeStatus=ss[r['station']]['scopeState']) for r in rr],tv=tv[k][0]))
# Only exact previously archived fields or raw station values are formally promoted; old data remain intact.
report['totals']={f:sum(q['unit']['statistics'][f] for q in report['accepted']) for f in F}
report['counts']=dict(units=64,voteCells=64,statisticsFields=256,stations=95,exactOfficialCodes=64,mapAssociations=64,supplementalArchiveOverlap=46,rawStationOnly=18)
proofBytes=js(report)
new[extension]=dict(kind='cy772-64-positive-whole-original-villages',proofFile=proofPath,proofSHA256=sha(proofBytes),version='nlsc-2026-11-26',date='2026-11-26',electionDayLegalBoundary=False,unitCodes=unitCodes)
if create:(D/'proof.json').write_bytes(proofBytes);pathlib.Path(shard).write_bytes(js(new))
else:assert proofBytes==(D/'proof.json').read_bytes() and js(new)==pathlib.Path(shard).read_bytes()
print('PASS 64 exact whole villages, 95 original stations, 64 official codes and 64 reference links; 46 archive overlaps, 18 raw-only, no parent movement')
