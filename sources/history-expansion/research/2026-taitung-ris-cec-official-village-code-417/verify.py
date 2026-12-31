"""Exact 2026 Taitung ordinary village code intake; preserve disabled directory labels and two separate mountain scopes."""
import json,gzip,hashlib,pathlib,sys,csv,collections,subprocess,tempfile,shutil,tarfile
P=pathlib.Path; base='sources/history-expansion/research/'; D=base+'2026-taitung-ris-cec-official-village-code-417/'; proofFile=D+'evidence.json'; build='--build' in sys.argv
def compact(x):return (json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n').encode()
def sha(b):return hashlib.sha256(b).hexdigest()
def git(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def pin(p):
 b=P(p).read_bytes();return {'path':p,'bytes':len(b),'sha256':sha(b),'blob':git(b)}
def read(p):return json.loads(P(p).read_bytes())
def rows(p):return list(csv.DictReader(open(p,encoding='utf-8')))
risDir=base+'2026-ris-cec-official-village-code-467/';mf=read(risDir+'raw-manifest.json')
def original(name):
 f=next(x for x in mf['files'] if x['name']==name);b=P(f['archivePath']).read_bytes();assert git(b)==f['gitBlob'];r=gzip.decompress(b);assert sha(r)==f['rawSHA256'] and len(r)==f['rawBytes'];return r
sept=[l.split(',') for l in original('11509').decode('utf-8-sig').splitlines() if l.startswith('10014')]
assert len(sept)==139 and len({r[0] for r in sept})==139;risS={r[0]:r for r in sept};risM={}
for month in ['11510','11511']:
 full=[]
 for i in range(1,5):
  j=json.loads(original(month+'-'+str(i)));assert int(j['page'])==i and int(j['totalDataSize'])==7781;full+=j['responseData']
 assert len(full)==7781 and len({x['district_code'] for x in full})==7781
 risM[month]=[{k:x[k] for k in ['statistic_yyymm','district_code','site_id','village']} for x in full if x['district_code'].startswith('10014')]
 assert len(risM[month])==139
rm={m:{x['district_code']:x for x in a} for m,a in risM.items()}
orig={
'scope.json':('https://info.cec.gov.tw/vote2026/static/json/tbox/10014/0110014.json','80a8579ba27464f2cfd2e7f63f6d23ea3171275a3ccd737af8975a88bf8a70d9'),
'neighbor.json':('https://info.cec.gov.tw/vote2026/static/json/tbox/10014/0110014_deptLiNeighbor.json','40ca3f0dff68ed3d37396e72352258085d109a8549da81ba3e94cc0eab42d264'),
'directory.json':('https://info.cec.gov.tw/vote2026/static/json/dist/10014_deptLi.json','7471ecd5e9ef91f2f569028c7e867cbe030134796fdb071f919328ea48942376'),
'notice.pdf':('https://web.cec.gov.tw/api/file/056551f8-f9ad-43ac-86aa-eb7188ac28a2.pdf','7d58732a780e32a08855d509db69ab53527ca9342109e6bdd68f92c80a110286'),
'scope.pdf':('https://web.cec.gov.tw/api/file/3b6c9596-ff9a-4d9f-8167-39b17f5b2e8d.pdf','bb039cbd624cb4ae108eda7adde0fb4c7a13378860c85b5aaadb345fc25bf610')}
raw={};sources={}
for name,(url,h) in orig.items():
 p=D+name;z=pin(p);assert z['sha256']==h;sources[name]={**z,'url':url}
 if name.endswith('.json'):raw[name]=read(p)
towns={x['deptCode']:x['deptName'] for x in raw['directory.json']['depts']};assert len(towns)==16
query={(x['deptCode'],l['liCode']):l['liName'] for x in raw['directory.json']['depts'] for l in x['lis']};assert len(query)==150
disabled={k:v for k,v in query.items() if v.endswith('(停用)')};assert len(disabled)==11 and all(towns[k[0]]=='臺東市' for k in disabled)
active={k:v for k,v in query.items() if k not in disabled}
neighbor={(x['deptCode'],l['liCode']):l for x in raw['neighbor.json']['depts'] for l in x['lis']};assert len(neighbor)==139
sc={};complete={}
for x in raw['scope.json']['depts']:
 for l in x['lis']:
  k=(x['deptCode'],l['liCode']);assert k not in complete;complete[k]=l['liName'];assert l['liName']==active[k]==neighbor[k]['liName'];assert sorted(t['neighbor'] for t in l['tboxs'])==sorted(neighbor[k]['neighbors'])
  for t in l['tboxs']:
   sid=t['tboxNo'];assert sid not in sc and t['ScopeLiName']==l['liName']
   sc[sid]={'town':towns[k[0]],'village':l['liName'],'cecDept':k[0],'cecLi':k[1],'neighbor':t['neighbor']}
assert complete==active and len(sc)==236 and {'10014'+''.join(k) for k in active}==set(risS)==set(rm['11510'])==set(rm['11511'])
assert not(set('10014'+''.join(k) for k in disabled)&set(risS))
notDir=base+'2026-taitung-polling-assignments/';roster=notDir+'polling-assignments.csv';nrows=rows(roster);n0={x['station']:x for x in nrows};assert len(nrows)==len(n0)==236 and set(n0)==set(sc)
subprocess.run([sys.executable,notDir+'verify.py',D+'scope.pdf'],check=True,stdout=subprocess.DEVNULL)
literal=[];mountain=[]
for sid,x in sc.items():
 n=n0[sid];assert [x['town'],x['village']]==[n['town_raw'],n['village_raw']]
 if x['neighbor']!=n['neighborhood_raw']:
  assert n['neighborhood_raw'] in ('全里','全村') and x['neighbor']==x['village'];literal.append(sid)
 if n['mountain_note_raw']:mountain.append(n)
assert len(literal)==68 and len(mountain)==2
voteDirs={o:base+'2026-taitung-'+x+'-station-returns/' for o,x in [('mayor','mayor'),('council','regional-council'),('township','township')]}
stDir=base+'2026-taitung-station-turnout-statistics/';ind=base+'2026-taitung-indigenous-council-station-returns/station-candidate-returns.csv'
sourcesUsed=[pin(notDir+x) for x in ['polling-assignments.csv','verify.py','ledger-entry.json']]+[pin(d+x) for d in voteDirs.values() for x in ['verify.py','station-candidate-returns.csv','source-manifest.json','cec-original-pages.tar.gz']]+[pin(stDir+x) for x in ['verify.py','station-voting-statistics.csv','source-manifest.json','cec-original-pages.tar.gz','town-ballot-subtotals.json']]+[pin(ind)]
with tempfile.TemporaryDirectory(prefix='tt417-original-') as tmp:
 t=P(tmp);prior=t/'prior';prior.mkdir();shutil.copyfile(roster,prior/'roster.csv');shutil.copyfile(ind,prior/'indigenous.csv')
 for office,d in voteDirs.items():
  fol=t/office;fol.mkdir()
  with tarfile.open(d+'cec-original-pages.tar.gz') as tar:tar.extractall(fol,filter='data')
  subprocess.run([sys.executable,d+'verify.py',roster,'assets/history-2026.json',str(fol)],check=True,stdout=subprocess.DEVNULL)
  shutil.copyfile(d+'station-candidate-returns.csv',prior/('regional.csv' if office=='council' else office+'.csv'))
 fol=t/'turnout';fol.mkdir()
 with tarfile.open(stDir+'cec-original-pages.tar.gz') as tar:tar.extractall(fol,filter='data')
 subprocess.run([sys.executable,stDir+'verify.py',str(fol),'assets/history-2026.json',str(prior)],check=True,stdout=subprocess.DEVNULL)
old={'mayor':'c55a10cc50af9ebcf786d721156531223063b0ce','council':'32ce1f2c1e2728d89521202198ad81801ebd16f5','township':'01433d55d9779fab001c0027e03d86127ef48ca5'}
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];status='official_ris_election_period_corroborated';evidence={'kind':'official_ris_cec_election_period','proofFile':proofFile,'risMonths':['11509','11510','11511'],'electionDate':'2026-11-28'};shards=[]
allstat=rows(stDir+'station-voting-statistics.csv')
for office,d in voteDirs.items():
 p='assets/village-elections/2026-'+office+'-regional/10014.json';s=read(p);assert len(s['units'])==139
 rr=collections.defaultdict(dict)
 for row in rows(d+'station-candidate-returns.csv'):
  sid=row['station'];cid=row['candidacy_id'];assert cid not in rr[sid];rr[sid][cid]=row
 st={r['station']:r for r in allstat if r['office']==office and r['electorate']=='regional'};assert len(st)==236 and set(rr)==set(st)==set(sc)
 used=set();good=[]
 for u in s['units']:
  assert u['unitType']=='village' and u['boundaryStatus']=='missing' and u['comparability']=='unverified'
  ids=u['stationIds'];assert ids and not(set(ids)&used);used.update(ids);z=[sc[i] for i in ids];x=z[0];k=(x['cecDept'],x['cecLi']);code='10014'+''.join(k)
  assert all([a['town'],a['village'],a['cecDept'],a['cecLi']]==[x['town'],x['village'],*k] for a in z);assert [u['townOfficial'],u['nameOfficial']]==[x['town'],x['village']]
  assert u['countyOfficial']=='臺東縣' and active[k]==u['nameOfficial']
  assert set(ids)=={k0 for k0,t in sc.items() if [t['town'],t['village']]==[u['townOfficial'],u['nameOfficial']]}
  assert u['sourceRows']==[list(n0).index(i)+1 for i in ids]
  for i in ids:
   assert st[i]['town_raw']==u['townOfficial'] and set(rr[i])=={cid for cid,v in u['votes']}
   assert all(r['town_raw']==u['townOfficial'] for r in rr[i].values())
  for f in fields:assert sum(int(st[i][f]) for i in ids)==u['statistics'][f]
  for cid,v in u['votes']:assert sum(int(rr[i][cid]['votes']) for i in ids)==v
  r={'id':u['id'],'code':code,'county':u['countyOfficial'],'town':u['townOfficial'],'village':u['nameOfficial'],'cecDept':k[0],'cecLi':k[1],'stationIds':ids}
  assert risS[code][:2]==[code,code[:8]] and all(m[code]['site_id']==u['countyOfficial']+u['townOfficial'] for m in rm.values())
  assert risS[code][2]==u['nameOfficial'] and all(m[code]['village']==u['nameOfficial'] for m in rm.values());good.append(r)
  if build:
   assert u['sourceCode'] is None and u['sourceCodeStatus']=='not_in_source_pending';u['sourceCode']=code;u['sourceCodeStatus']=status;u['sourceCodeEvidence']=evidence
  else:assert u['sourceCode']==code and u['sourceCodeStatus']==status and u['sourceCodeEvidence']==evidence
 assert len(used)==236 and len(good)==139 and len({r['code'] for r in good})==139
 if build:P(p).write_bytes(compact(s))
 prior=json.loads(compact(s))
 for u in prior['units']:u['sourceCode']=None;u['sourceCodeStatus']='not_in_source_pending';del u['sourceCodeEvidence']
 assert git(compact(prior))==old[office]
 shards.append({'path':p,'office':office,'good':good,'hold':[],'stationCount':236,'voteCells':sum(len(u['votes']) for u in s['units']),'statCells':4*139,'oldBlob':old[office]})
 print(office,len(good),git(compact(s)),shards[-1]['voteCells'],flush=True)
proof={'scope':'2026-11-28 Taitung County ordinary ballots official village codes only','sharedRISRawManifest':risDir+'raw-manifest.json','risSeptember':sept,'risMonths':risM,'cecSources':sources,'onlineScopeRows':sc,'originalArchivedFiles':sourcesUsed,'noticeLiteralNeighborDifferences':literal,'separateMountainNoticeExceptions':mountain,'disabledDirectoryLabels':[{ 'code':'10014'+''.join(k),'name':v} for k,v in sorted(disabled.items())],'holdCodes':[],'shards':shards,'strictLimits':'139 same-name active RIS codes in each ordinary ballot. Preserve 11 separately marked disabled directory entries, 68 whole-village literal neighbor differences and two separate mountain notice exceptions. No transfer, split or reinterpretation. No change to original votes, statistics, stations, geometry, legal boundary, cross-year, independent source, roster or town codes. No indigenous ballot changes.'}
if build:P(proofFile).write_bytes(compact(proof))
else:assert P(proofFile).read_bytes()==compact(proof)
print('PASS',sum(len(q['good']) for q in shards),git(compact(proof)))
