import csv,gzip,json,tarfile,hashlib,glob,pathlib,os,sys,xlrd,collections,copy,importlib.util,io
D=pathlib.Path(__file__).resolve().parent;R=D.parents[3];os.chdir(R)
def js(x):return (json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n').encode()
def sha(x):return hashlib.sha256(x).hexdigest()
def git(x):return hashlib.sha1(b'blob '+str(len(x)).encode()+b'\0'+x).hexdigest()
def pin(p):
 b=pathlib.Path(p).read_bytes();return dict(git=git(b),sha256=sha(b))
P=str(D.relative_to(R))+'/evidence.json';identity=dict(kind='official_ris_cec_election_period',proofFile=P,risMonths=['11509','11510','11511'],electionDate='2026-11-28')
A='sources/history-expansion/research/2026-changhua-special-council-village-returns/'
risP='sources/history-expansion/research/2026-ris-cec-official-village-code-467/raw/';ris=os.environ.get('RIS_ARCHIVES',risP).rstrip('/')+'/'
workbook,notice=map(pathlib.Path,sys.argv[1:3]);create='--create' in sys.argv
assert sha(workbook.read_bytes())=='3bf86d6fa07824ed2267536e88fe9e31650b2f91733a5ca3bff3dd2856c5cf10'
assert sha(notice.read_bytes())=='4e567864a79e25b04e7861a673e72dc106d3d33bb845298651a7536271f8a8f7'
spec=importlib.util.spec_from_file_location('scope',A+'scope.py');scope=importlib.util.module_from_spec(spec);spec.loader.exec_module(scope);paper=scope.read_scope(notice);assert len(paper)==1087
stats={(r['electorate'],r['station']):r for r in json.load(gzip.open(A+'station-ballot-statistics.json.gz','rt'))};assert len(stats)==2174
orig=collections.defaultdict(list)
for r in json.load(gzip.open(A+'original-village-units.json.gz','rt')):orig[r['electorate'],r['town'],r['rawVillageLabel']].append(r)
maps={m:{} for m in ['11509','11510','11511']};site={m:{} for m in ['11510','11511']}
for c,t,n in csv.reader(gzip.open(ris+'11509.gz','rt')):
 if c.startswith('10007'):maps['11509'][t,n]=c
for m in ['11510','11511']:
 for f in glob.glob(ris+m+'-*.gz'):
  for r in json.load(gzip.open(f,'rt'))['responseData']:
   c=r['district_code']
   if c.startswith('10007'):maps[m][c[:8],r['village']]=c;site[m][r['site_id'][3:],r['village']]=c
assert maps['11509']==maps['11510']==maps['11511'] and site['11510']==site['11511'] and len(maps['11509'])==591
future={
'plains': [('二林鎮','北平里、中西里','0989 0990'),('二林鎮','東興里、後厝里','0999 1001'),('二林鎮','趙甲里、萬興里','1003 1004'),('大村鄉','大村村、南勢村、茄苳村','0605 0606 0607'),('秀水鄉','安溪村、莊雅村','0354 0355')],
'mountain':[('和美鎮','竹園里、中圍里','0443 0444 0445'),('和美鎮','竹營里、大霞里','0391 0392 0393 0394'),('埔心鄉','東門村、太平村','0746 0748'),('彰化市','茄苳里、茄南里','0135 0136 0137'),('溪湖鎮','光平里、太平里','0674 0675'),('田中鎮','復興里、平和里','0780 0781'),('福興鄉','外埔村、大崙村','0322 0323'),('線西鄉','寓埔村、溝內村','0495 0496'),('花壇鄉','永春村、長春村','0223 0224'),('鹿港鎮','順興里、埔崙里','0253 0254 0255')]}
report=dict(schemaVersion=1,countyCode='10007',electionDate='2026-11-28',sourcePRs=[783,832],scope='Existing exact original positive singles only; original #783 sourceId only, no change in votes, station set, geometry or legal boundaries; zero, groups, later-scope sources and future overlap withheld',futureCandidate=dict(commit='d6a3bc2bc4ce3bea0f0dc7e9d09114f4bc4b2e6b',groups=future),workbook=dict(url='https://vote.cec.gov.tw/home/assets/all.zip',sha256=sha(workbook.read_bytes())),notice=dict(url='https://web.cec.gov.tw/api/file/91dd5ae1-e7c1-4d12-9745-8e8682b110fe.ods',sha256=sha(notice.read_bytes())),risArchives={risP+pathlib.Path(f).name:pin(f) for f in sorted(glob.glob(ris+'115*.gz'))},sourceArchives={A+f:pin(A+f) for f in ['scope.py','station-ballot-statistics.json.gz','original-village-units.json.gz','taiwanvotes-csv.tar.gz']},shards=[])
assert len(report['risArchives'])==9
w=xlrd.open_workbook(str(workbook))
with tarfile.open(A+'taiwanvotes-csv.tar.gz') as t:
 for b,role,district,oldhash in [('plains','平地','09','67c5384b6a09c14d7e50ab47f395f93aec101f37'),('mountain','山地','10','74f18c257596fb73a5f2968747fb268efe810e99')]:
  tv=collections.defaultdict(list)
  raw=t.extractfile('raw/'+role+'.csv').read()
  assert sha(raw)=={'plains':'8fb1d393985563fb9e2b1412df82c8ab65db28ba628bdd00e40d6321b9164448','mountain':'6f81a147e34f149c495e1670f5751f21f5bc8cbe66b22281d1d6e9df06d64236'}[b]
  for r in csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))):
   assert r['縣市']=='彰化縣' and r['選區']=='彰化縣第'+district+'選舉區'
   tv[r['鄉鎮市區'],r['村里'],r['號次']].append(int(r['得票數']))
  fp='assets/village-elections/2026-council-'+b+'/10007.json';current=json.load(open(fp));old=copy.deepcopy(current)
  if not create:
   for u in old['units']:
    if u['sourceCode'] is not None:
     assert u['sourceCodeEvidence']==identity and u['sourceCodeStatus']=='official_ris_election_period_corroborated'
     u['sourceCode']=None;u['sourceCodeStatus']='not_in_source_pending';del u['sourceCodeEvidence']
  suffix='\n' if pathlib.Path(fp).read_bytes().endswith(b'\n') else '';ser=lambda j:js(j) if suffix else js(j)[:-1]
  assert git(ser(old))==oldhash
  rec=dict(ballot=b,path=fp,oldBlob=oldhash,oldSHA256=sha(ser(old)),suffix=suffix,accepted=[],held=[])
  candidate=copy.deepcopy(old);sh=w.sheet_by_name('第'+str(int(district))+'選舉區');inds={c.split('\n')[0]:i for i,c in enumerate(sh.row_values(2)) if '\n' in str(c)};nv=len(inds)
  num={c['id']:c['number'] for c in old['candidates']};F=['registered_voters','ballots_cast','valid_votes','invalid_votes']
  forbiddenN={(town,n) for town,names,st in future[b] for n in names.split('、')};forbiddenS={s for town,names,st in future[b] for s in st.split()}
  for u in candidate['units']:
   k=u['townOfficial'],u['nameOfficial'];code=site['11510'].get(k);reason=None
   if u['unitType']!='village':reason='whole'
   elif not u['statistics']['registered_voters']:reason='zero'
   elif k in forbiddenN or forbiddenS.intersection(u['stationIds']):reason='independent future grouped overlap'
   elif u['sourceId']!='783':reason='later source scope not assessed'
   elif not code or old['scopedReference']['unitCodes'].get(u['id'],[None])[0]!=code:reason='RIS/map identity unavailable'
   if reason:rec['held'].append(dict(id=u['id'],reason=reason));continue
   assert u['sourceCode'] is None and u['sourceCodeStatus']=='not_in_source_pending'
   scopeRows=[];agg=collections.Counter();vote=collections.Counter();stations=[]
   for row in old['councilWorkbook2026']['rows'][u['id']]:
    rr=sh.row_values(row-1);st=str(rr[2]).zfill(4);stations.append(st);assert rr[1]==k[1]
    stat={f:int(rr[col]) for f,col in [('registered_voters',3+nv+6),('ballots_cast',3+nv+2),('valid_votes',3+nv),('invalid_votes',3+nv+1)]}
    vs={n:int(rr[col]) for n,col in inds.items()};agg.update(stat);vote.update(vs)
    a=stats[b,st];p=paper[st];sp=[x for x in p['special'] if x['ballotNote']==role+'原住民']
    assert p['town']==a['town']==k[0] and sp and {x['scopeVillage'] for x in sp}=={k[1]} and sp==a['ballotNoticeRows'] and a['statistics']==stat and a['evidenceOnlyScopeVillages']==[k[1]] and a['scopeStatus']=='explicit_scope_matches_original_unit',(b,k,st,sp,a['ballotNoticeRows'],a['statistics'],stat)
    scopeRows.append(dict(station=st,worksheetRow=row,paper=sp,statistics=stat,candidateVotes=vs))
   nums={num[i]:v for i,v in u['votes']};assert dict(agg)==u['statistics'] and dict(vote)==nums and stations==u['stationIds']
   oo=orig[b,*k];assert len(oo)==1 and oo[0]['candidateVotes']==dict(u['votes']) and oo[0]['mappedStationNumbers']==stations and oo[0]['fullyMappedStatistics']==u['statistics']
   assert all(tv[*k,n]==[v] for n,v in nums.items())
   u['sourceCode']=code;u['sourceCodeStatus']='official_ris_election_period_corroborated';u['sourceCodeEvidence']=identity
   rec['accepted'].append(dict(id=u['id'],code=code,rows=scopeRows))
  rec.update(newBlob=git(ser(candidate)),newSHA256=sha(ser(candidate)));report['shards'].append(rec)
  print(b,len(rec['accepted']),collections.Counter(h['reason'] for h in rec['held']))
  if create:pathlib.Path(fp).write_bytes(ser(candidate))
  else:assert current==candidate
if create:pathlib.Path(P).write_bytes(js(report))
else:assert pathlib.Path(P).read_bytes()==js(report)
