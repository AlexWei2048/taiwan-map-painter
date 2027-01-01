import csv,gzip,json,tarfile,hashlib,glob,pathlib,os,sys,re,html,xlrd,collections,copy,importlib.util
D=pathlib.Path(__file__).resolve().parent;R=D.parents[3];os.chdir(R)
def js(x):return (json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n').encode()
def sha(x):return hashlib.sha256(x).hexdigest()
def git(x):return hashlib.sha1(b'blob '+str(len(x)).encode()+b'\0'+x).hexdigest()
def pin(p):
 b=pathlib.Path(p).read_bytes();return dict(git=git(b),sha256=sha(b))
P=str(D.relative_to(R))+'/evidence.json';identity=dict(kind='official_ris_cec_election_period',proofFile=P,risMonths=['11509','11510','11511'],electionDate='2026-11-28')
a='sources/history-expansion/research/2026-chiayi-county-mountain-council-village-returns/'
risPath='sources/history-expansion/research/2026-ris-cec-official-village-code-467/raw/';ris=os.environ.get('RIS_ARCHIVES',risPath).rstrip('/')+'/'
workbook=pathlib.Path(sys.argv[1]);bulletin=pathlib.Path(sys.argv[2]);create='--create' in sys.argv
assert sha(workbook.read_bytes())=='525171f4c6636334051b5067abd8770bae77013e3e5e77b83a74dcb1dfdd7a8a'
assert sha(bulletin.read_bytes())=='87925670e1e0a9a71b74b03be36e556a51ec680e949592f7124b6ba4aaab2aac'
paper=json.load(gzip.open(a+'bulletin-station-scope-page2.json.gz','rt'))
spec=importlib.util.spec_from_file_location('paperreader',a+'read_bulletin.py');reader=importlib.util.module_from_spec(spec);spec.loader.exec_module(reader);assert reader.read(str(bulletin))==paper
rawPath='assets/village-precincts/2026-council-mountain-10010.json';raw={x['station']:x for x in json.load(open(rawPath))['stations']};assert len(raw)==540
station={x['station']:x for x in json.load(gzip.open(a+'station-returns.json.gz','rt'))};assert len(station)==540
tv=collections.defaultdict(list)
for x in json.load(gzip.open(a+'public-original-units.json.gz','rt')):tv[(x['town'],x['originalScopeLabel'])].append(x)
tvRaw=collections.defaultdict(list)
for r in csv.DictReader(open(a+'taiwanvotes-candidate.csv',encoding='utf-8-sig')):
 assert r['縣市']=='嘉義縣' and r['選區']=='嘉義縣第07選舉區' and r['號次']=='1' and r['候選人']=='武清山'
 tvRaw[r['鄉鎮市區'],r['村里']].append(int(r['得票數']))
with tarfile.open(a+'scope-02-originals.tgz') as t:
 b=t.extractfile('scope/0210010.json').read();assert sha(b)=='07bcbc20676613dd1f8f14b951a27aae078b4cd2f82d6fe86e0b8ea7d3b18759';j=json.loads(b)
latePath='reports/research-handoffs/20261223-chiayi-823-direct/scope.json'
late=json.load(open(latePath))
def scopes(j):
 st=collections.defaultdict(set);bv=collections.defaultdict(set)
 for d in j['depts']:
  for l in d['lis']:
   for r in l['tboxs']:
    lab=html.unescape(re.sub('<[^>]*>','',r['ScopeLiName']))
    if '不含' in lab:continue
    k=(d['deptCode'],l['liCode'],l['liName']);st[r['tboxNo']].add(k);bv[k].add(r['tboxNo'])
 return st,bv
st,bv=scopes(j);st2,bv2=scopes(late);assert st==st2 and bv==bv2
maps={m:{} for m in ['11509','11510','11511']};site={m:{} for m in ['11510','11511']}
for c,t,n in csv.reader(gzip.open(ris+'11509.gz','rt')):
 if c.startswith('10010'):maps['11509'][t,n]=c
for m in ['11510','11511']:
 for f in glob.glob(ris+m+'-*.gz'):
  for r in json.load(gzip.open(f,'rt'))['responseData']:
   c=r['district_code']
   if c.startswith('10010'):maps[m][c[:8],r['village']]=c;site[m][r['site_id'][3:],r['village']]=c
assert maps['11509']==maps['11510']==maps['11511'] and site['11510']==site['11511'] and len(maps['11509'])==358
sPath='assets/village-elections/2026-council-mountain/10010.json';current=json.load(open(sPath));old=copy.deepcopy(current)
if not create:
 for u in old['units']:
  if u['sourceCode'] is not None:
   assert u['sourceCodeEvidence']==identity;u['sourceCode']=None;u['sourceCodeStatus']='not_in_source_pending';del u['sourceCodeEvidence']
assert git(js(old))=='b57a433c35543d208cf89e3c90469ff10eb39565'
w=xlrd.open_workbook(str(workbook)).sheet_by_name('第7選舉區');F=['registered_voters','ballots_cast','valid_votes','invalid_votes'];proof=dict(schemaVersion=1,countyCode='10010',electionDate='2026-11-28',ballot='mountain',scope='Existing positive formal whole villages only; exact 31 dual source + 1 paper absent direct; hold contradiction and nine zero units. No station, vote, map or legal boundary changes.',oldBlob=git(js(old)),oldSHA256=sha(js(old)),path=sPath,sourceResearchHead='837dec817c4afcef8958ad6adcda6f5097ac3f2b',sourcePins={a+f:pin(a+f) for f in ['scope-02-originals.tgz','station-returns.json.gz','public-original-units.json.gz','taiwanvotes-candidate.csv','bulletin-station-scope-page2.json.gz','read_bulletin.py']},formalPins={f:pin(f) for f in [rawPath,latePath,'reports/research-handoffs/20261223-chiayi-823-direct/proof.json','sources/villages/chiayi-county-2026-mountain/chiayi-772-replay.json']},workbook=dict(url='https://vote.cec.gov.tw/home/assets/all.zip',zipSHA256='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d',sha256=sha(workbook.read_bytes())),paper=dict(url='https://web.cec.gov.tw/api/file/1b089ce2-9bb9-4887-a2e1-6eaa7c23dcab.pdf',sha256=sha(bulletin.read_bytes()),page=2,semanticRows=540),risArchives={risPath+pathlib.Path(f).name:pin(f) for f in sorted(glob.glob(ris+'115*.gz'))},risExactCountyVillages=358,accepted=[],held=[])
new=copy.deepcopy(old);extraZero=set()
for u in new['units']:
 id=u['id'];k=(u['townOfficial'],u['nameOfficial'])
 if u['statistics']['registered_voters']==0:proof['held'].append(dict(id=id,reason='original zero whole unit unchanged'));continue
 code=site['11510'][k];assert site['11511'][k]==code and maps['11509'][code[:8],k[1]]==code and old['scopedReference']['unitCodes'][id][0]==code
 rec=(u['cecTownId'],code[-3:],k[1]);own=set(u['stationIds']);pos={z for z in own if raw[z]['statistics']['registered_voters']}
 # Any opposing active paper entry is a real contradiction, not an absent paper record.
 opposing=[dict(station=z,paper=q,raw=raw[z]) for z,q in paper.items() if z not in own and raw[z]['townOfficial']==k[0] and raw[z]['statistics']['registered_voters']>0 and any(x['villageRaw']==k[1] and '山地原住民' in x['electorateRaw'] for x in q['rows'])]
 if opposing:
  assert k==('阿里山鄉','中山村') and [x['station'] for x in opposing]==['0531']
  proof['held'].append(dict(id=id,reason='opposing active mountain paper 0531 with different original whole return; no adjudication',opposing=opposing));continue
 assert pos and pos.issubset(bv[rec]) and pos.issubset(bv2[rec]) and all(st[z]==st2[z]=={rec} for z in pos)
 rr=[];extra=[];mode='dual_exact'
 for z in sorted(bv[rec]-own):
  r=raw[z];assert r['townOfficial']==k[0] and r['originalLabels']==[k[1]] and all(v==0 for v in r['statistics'].values()) and r['votes'][0][2]==0 and station[z]['scopeState']=='zero_registered_observed';extraZero.add(z);extra.append(r)
  assert st[z]==st2[z]=={rec}
 for z in u['stationIds']:
  r=raw[z];assert r['townOfficial']==k[0] and r['originalLabels']==[k[1]] and r['statistics']==station[z]['statistics']
  q=paper[z];mountain=[x for x in q['rows'] if '山地原住民' in x['electorateRaw']]
  if r['statistics']['registered_voters']>0:
   if station[z]['scopeState']=='official_sources_agree':assert {x['villageRaw'] for x in mountain}=={k[1]}
   else:
    assert k==('中埔鄉','中崙村') and z=='0464' and station[z]['scopeState']=='online_scope_bulletin_lacks_mountain_entry' and not mountain
    assert not any(x['villageRaw']==k[1] and '山地原住民' in x['electorateRaw'] for i,q in paper.items() if raw[i]['townOfficial']==k[0] for x in q['rows'])
    mode='paper_absent_not_conflict_exact_dual_online_and_original'
  rr.append(r)
 for r in rr+extra:
  row=w.row_values(r['sourceLocator']['row']-1);assert str(row[2]).zfill(4)==r['station'] and row[1]==k[1] and {f:int(row[c]) for f,c in zip(F,[10,6,4,5])}==r['statistics'] and int(row[3])==r['votes'][0][2]
 assert {f:sum(r['statistics'][f] for r in rr) for f in F}==u['statistics'] and sum(r['votes'][0][2] for r in rr)==u['votes'][0][1]
 assert len(tv[k])==1 and tv[k][0]['candidateVotes']==dict(u['votes']) and tvRaw[k]==[u['votes'][0][1]]
 proof['accepted'].append(dict(id=id,code=code,town=k[0],village=k[1],mode=mode,stationIds=u['stationIds'],stationRows=[dict(station=r['station'],row=r['sourceLocator']['row'],statistics=r['statistics'],vote=r['votes'][0][2],paper=paper[r['station']],online=[list(x) for x in sorted(st[r['station']])]) for r in rr],additionalExplicitZeroStations=extra,tv=tv[k][0]))
 u['sourceCode']=code;u['sourceCodeStatus']='official_ris_election_period_corroborated';u['sourceCodeEvidence']=identity
assert len(proof['accepted'])==32 and len(proof['held'])==10 and len(extraZero)==7 and len({x['code'] for x in proof['accepted']})==32
proof['counts']=dict(accepted=32,dual=31,paperAbsent=1,heldZero=9,heldContradiction=1,additionalExplicitZeroStations=7);proof['newBlob']=git(js(new));proof['newSHA256']=sha(js(new))
if create:(D/'evidence.json').write_bytes(js(proof));pathlib.Path(sPath).write_bytes(js(new))
else:assert proof==json.loads((D/'evidence.json').read_bytes()) and js(new)==pathlib.Path(sPath).read_bytes()
print('PASS 32 exact positive old Chiayi codes; 31 dual + one paper-absent, opposing 0531 held, nine true zero units untouched, seven extra zero raw stations retained')
