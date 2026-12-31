"""Verify official RIS codes against three election-period months, CEC station scope,
all three adopted original ballot/statistic tables and final amended scope.
Without --build, check already materialized fields and exact original Git bytes.
"""
import json,gzip,hashlib,pathlib,sys,csv,collections,unicodedata,re,subprocess
R=pathlib.Path.cwd(); P=pathlib.Path; base='sources/history-expansion/research/'; D=base+'2026-miaoli-ris-cec-official-village-code-831/'; proofFile=D+'evidence.json'
build='--build' in sys.argv
def compact(x):return (json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n').encode()
def sha(b):return hashlib.sha256(b).hexdigest()
def git(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def pin(p):
 b=P(p).read_bytes();return {'path':p,'bytes':len(b),'sha256':sha(b),'blob':git(b)}
def read(p):return json.loads(P(p).read_bytes())
def rows(p):return list(csv.DictReader(gzip.open(p,'rt',encoding='utf-8')))
ledger=read('sources/villages/2026-regular-evidence.json')
def old_source(id,file):
 q=ledger[str(id)];p=q['directory']+'/'+file;z=pin(p);assert z['sha256']==q['sha256'][file];return z
risDir=base+'2026-ris-cec-official-village-code-467/'; mf=read(risDir+'raw-manifest.json')
def original(name):
 f=next(x for x in mf['files'] if x['name']==name);b=P(f['archivePath']).read_bytes();assert git(b)==f['gitBlob'];r=gzip.decompress(b);assert sha(r)==f['rawSHA256'] and len(r)==f['rawBytes'];return r
sept=[l.split(',') for l in original('11509').decode('utf-8-sig').splitlines() if l.startswith('10005')]
assert len(sept)==277 and len({r[0] for r in sept})==277;risS={r[0]:r for r in sept};risM={}
for month in ['11510','11511']:
 full=[]
 for i in range(1,5):
  j=json.loads(original(month+'-'+str(i)));assert int(j['page'])==i and int(j['totalDataSize'])==7781;full+=j['responseData']
 assert len(full)==7781 and len({x['district_code'] for x in full})==7781
 risM[month]=[{k:x[k] for k in ['statistic_yyymm','district_code','site_id','village']} for x in full if x['district_code'].startswith('10005')]
 assert len(risM[month])==277
rm={m:{x['district_code']:x for x in a} for m,a in risM.items()}
orig={
 'scope':('https://info.cec.gov.tw/vote2026/static/json/tbox/10005/0110005.json','eff5e21c17c4466f8eecb0a8baf8535b42dfd4e7c73721dc2356d808b89c4956'),
 'neighbor':('https://info.cec.gov.tw/vote2026/static/json/tbox/10005/0110005_deptLiNeighbor.json','597985fe73538b0166a976f4b4e6b01c9c687cb54aae9e31a72890ef60dc077e'),
 'directory':('https://info.cec.gov.tw/vote2026/static/json/dist/10005_deptLi.json','0ad964e198afc4850fa3035e8f079da9aa3ac948d401e8b5b9eac91041081078')}
raw={};sources={}
for name,(url,h) in orig.items():
 p=D+name+'.json';z=pin(p);assert z['sha256']==h;sources[name]={**z,'url':url};raw[name]=read(p)
towns={x['deptCode']:x['deptName'] for x in raw['directory']['depts']};assert len(towns)==18
query={(x['deptCode'],l['liCode']):l['liName'] for x in raw['directory']['depts'] for l in x['lis']};assert len(query)==277
neighbor={(x['deptCode'],l['liCode']):l for x in raw['neighbor']['depts'] for l in x['lis']};assert len(neighbor)==277
sc={};complete={}
for x in raw['scope']['depts']:
 for l in x['lis']:
  k=(x['deptCode'],l['liCode']);assert k not in complete;complete[k]=l['liName'];assert l['liName']==query[k]==neighbor[k]['liName'];assert sorted(t['neighbor'] for t in l['tboxs'])==sorted(neighbor[k]['neighbors'])
  for t in l['tboxs']:
   sid=t['tboxNo'];assert sid not in sc and t['ScopeLiName']==l['liName']
   sc[sid]={'town':towns[k[0]],'village':l['liName'],'cecDept':k[0],'cecLi':k[1],'neighbor':t['neighbor']}
assert complete==query and len(sc)==508
notice={f:old_source(740,f) for f in ['general-precinct-scope.json','crosscheck.json','final.pdf','amended.docx','early.ods','verify.py']}
notice['final.pdf']['url']='https://web.cec.gov.tw/api/file/a5476ab9-7299-4869-803e-f1ed9d682cb4.pdf'
notice['amended.docx']['url']='https://web.cec.gov.tw/api/file/4750c132-0344-41f6-828a-2559c64af22b.docx'
assert notice['final.pdf']['sha256']=='9832ca90554fd860d9f1a428cd5276e96dfb0ff3f4c6013807dd1548bc73d073' and notice['amended.docx']['sha256']=='d6eb41b9c8cfa16d492c33ef76769198697c260518ee055660e58148f093fee3'
a=read(notice['general-precinct-scope.json']['path']);n0={x['station']:x for x in a};assert len(a)==len(n0)==508
def norm(x):return re.sub(r'[鄰\s]','',unicodedata.normalize('NFKC',x)).replace('、',',').replace('~','-')
literal=[];residual=[]
for sid,x in n0.items():
 c=sc[sid];assert [x['town'],x['village']]==[c['town'],c['village']]
 if x['neighbors_raw']!=c['neighbor']:literal.append(sid)
 if norm(x['neighbors_raw'])!=norm(c['neighbor']) and not(x['neighbors_raw'] in ['全里','全村'] and c['neighbor']==x['village']):residual.append(sid)
assert len(literal)==139 and len(residual)==19
assert [x['station'] for x in a if x['cell_method']=='docx_vertical_merge']==['0501','0503']
cross=read(notice['crosscheck.json']['path']);assert len(cross['scope_differences'])==26 and all(x['early_village']==x['amended_village'] for x in cross['scope_differences'])
stats=old_source(731,'station-voting-statistics.csv.gz')
vFiles={office:old_source(pr,'station-candidate-votes.csv.gz') for office,pr in [('mayor',732),('council',735),('township',734)]}
subprocess.run([sys.executable,notice['verify.py']['path'],stats['path'],vFiles['mayor']['path']],check=True,stdout=subprocess.DEVNULL)
expectedOld={'mayor':'afdb6a3e72aed098c29a05fd06b67f2663fe4131','council':'31a94ff249b78a75c436da3dd1b36fe4ef9fb297','township':'3feeaca61691afbfbca3edc66a2cbb8b66032280'}
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];status='official_ris_election_period_corroborated';evidence={'kind':'official_ris_cec_election_period','proofFile':proofFile,'risMonths':['11509','11510','11511'],'electionDate':'2026-11-28'}
allstats=rows(stats['path']);shards=[]
for office,v in vFiles.items():
 p='assets/village-elections/2026-'+office+'-regional/10005.json';s=read(p);assert len(s['units'])==277
 old=json.loads(compact(s))
 if build:assert git(P(p).read_bytes())==expectedOld[office]
 else:
  for u in old['units']:u['sourceCode']=None;u['sourceCodeStatus']='not_in_source_pending';del u['sourceCodeEvidence']
  assert git(compact(old))==expectedOld[office]
 sr={};vr=collections.defaultdict(dict)
 for x in allstats:
  if x['office']!=office or x['ballot']!='regional':continue
  assert x['county_code']=='10005' and x['election_date']=='2026-11-28' and x['station'] not in sr;sr[x['station']]=x
 for x in rows(v['path']):
  sid=x['station'];assert x['county_code']=='10005' and x['election_date']=='2026-11-28' and x['office']==office and x['ballot']=='regional' and x['candidate_id'] not in vr[sid] and x['town_name']==sc[sid]['town'] and x['district_id']==sr[sid]['district_id'];vr[sid][x['candidate_id']]=int(x['votes'])
 assert set(sr)==set(vr)==set(sc)
 used=set();good=[]
 for u in s['units']:
  assert u['unitType']=='village' and u['boundaryStatus']=='missing' and u['comparability']=='unverified'
  ids=u['stationIds'];assert ids and not(set(ids)&used);used.update(ids);z=[sc[i] for i in ids];x=z[0];k=(x['cecDept'],x['cecLi']);code='10005'+''.join(k)
  assert all([a['town'],a['village'],a['cecDept'],a['cecLi']]==[x['town'],x['village'],*k] for a in z);assert [u['townOfficial'],u['nameOfficial']]==[x['town'],x['village']]
  assert u['countyOfficial']=='苗栗縣' and query[k]==u['nameOfficial'] and risS[code]==[code,code[:8],u['nameOfficial']]
  for rr in rm.values():assert rr[code]['site_id']==u['countyOfficial']+u['townOfficial'] and rr[code]['village']==u['nameOfficial']
  assert set(ids)=={k0 for k0,x0 in sc.items() if [x0['town'],x0['village']]==[u['townOfficial'],u['nameOfficial']]}
  assert u['sourceRows']==[list(n0).index(i)+1 for i in ids]
  for i in ids:assert sr[i]['district_id']==u['contestId'] and sr[i]['town_name']==u['townOfficial'] and sum(vr[i].values())==int(sr[i]['valid_votes'])
  for f in fields:assert sum(int(sr[i][f]) for i in ids)==u['statistics'][f]
  assert set().union(*(vr[i].keys() for i in ids))=={i for i,v0 in u['votes']}
  for c,n in u['votes']:assert sum(vr[i][c] for i in ids)==n
  good.append({'id':u['id'],'code':code,'county':u['countyOfficial'],'town':u['townOfficial'],'village':u['nameOfficial'],'cecDept':k[0],'cecLi':k[1],'stationIds':ids})
  if build:
   assert u['sourceCode'] is None and u['sourceCodeStatus']=='not_in_source_pending';u['sourceCode']=code;u['sourceCodeStatus']=status;u['sourceCodeEvidence']=evidence
  else:assert u['sourceCode']==code and u['sourceCodeStatus']==status and u['sourceCodeEvidence']==evidence
 assert len(used)==508 and len({g['code'] for g in good})==277
 if build:P(p).write_bytes(compact(s))
 shards.append({'path':p,'office':office,'good':good,'hold':[],'stationCount':508,'voteCells':sum(len(u['votes']) for u in s['units']),'statCells':4*277,'oldBlob':expectedOld[office],'stationCandidate':v,'stationStatistics':stats})
 print(office,len(good),git(compact(s)),shards[-1]['voteCells'],flush=True)
proof={'scope':'2026-11-28 Miaoli County three ordinary ballots official village codes only','sharedRISRawManifest':risDir+'raw-manifest.json','risSeptember':sept,'risMonths':risM,'cecSources':sources,'scopeRows':sc,'noticeSources':notice,'noticeLiteralNeighborDifferences':literal,'noticeResidualNeighborDifferences':residual,'noticeEarlyAmendedDifferences':cross['scope_differences'],'noticeLimits':'Preserve all original 26 early/amended differences, 139 literal current-CEC neighbor differences (19 beyond format and explicit whole village), 2 DOCX vertical merges; all same village and parent with exact station identity. Do not change station subdivisions or infer any legal boundary or cross-year identity. Fresh official amended DOCX and final PDF exact old hashes.','shards':shards,'strictLimits':'Only sourceCode, sourceCodeStatus and sourceCodeEvidence on 831 original single village units. New external RIS code is not printed vote-table code and does not arise from a map ID. No changes to votes, statistics, old raw source fields, station assignment, map, boundary, cross-year, town codes, independent source or roster acceptance. No indigenous ballot included.'}
if build:P(proofFile).write_bytes(compact(proof))
else:assert P(proofFile).read_bytes()==compact(proof)
print('PASS',sum(len(q['good']) for q in shards),git(compact(proof)))
