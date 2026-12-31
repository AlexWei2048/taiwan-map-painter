"""Pingtung 2026 ordinary ballots: verify separate three-month RIS codes and original scopes.
Only official sourceCode provenance can change; one literal glyph identity remains unproved.
"""
import json,gzip,hashlib,pathlib,sys,csv,collections,subprocess,tempfile,shutil,unicodedata,re
P=pathlib.Path; base='sources/history-expansion/research/'; D=base+'2026-pingtung-ris-cec-official-village-code-1326/'; proofFile=D+'evidence.json'
build='--build' in sys.argv
def compact(x):return (json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n').encode()
def sha(b):return hashlib.sha256(b).hexdigest()
def git(b):return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
def pin(p):
 b=P(p).read_bytes();return {'path':p,'bytes':len(b),'sha256':sha(b),'blob':git(b)}
def read(p):return json.loads(P(p).read_bytes())
def rows(p):return list(csv.DictReader(open(p,encoding='utf-8')))
ledger=read('sources/villages/2026-regular-evidence.json')
def old_source(id,file):
 q=ledger[str(id)];z=pin(q['directory']+'/'+file);assert z['sha256']==q['sha256'][file];return z
risDir=base+'2026-ris-cec-official-village-code-467/'; mf=read(risDir+'raw-manifest.json')
def original(name):
 f=next(x for x in mf['files'] if x['name']==name);b=P(f['archivePath']).read_bytes();assert git(b)==f['gitBlob'];r=gzip.decompress(b);assert sha(r)==f['rawSHA256'] and len(r)==f['rawBytes'];return r
sept=[l.split(',') for l in original('11509').decode('utf-8-sig').splitlines() if l.startswith('10013')]
assert len(sept)==443 and len({r[0] for r in sept})==443;risS={r[0]:r for r in sept};risM={}
for month in ['11510','11511']:
 full=[]
 for i in range(1,5):
  j=json.loads(original(month+'-'+str(i)));assert int(j['page'])==i and int(j['totalDataSize'])==7781;full+=j['responseData']
 assert len(full)==7781 and len({x['district_code'] for x in full})==7781
 risM[month]=[{k:x[k] for k in ['statistic_yyymm','district_code','site_id','village']} for x in full if x['district_code'].startswith('10013')]
 assert len(risM[month])==443
rm={m:{x['district_code']:x for x in a} for m,a in risM.items()}
orig={
 'scope.json':('https://info.cec.gov.tw/vote2026/static/json/tbox/10013/0110013.json','8e166e4c89af242297b9fe4b69d41d5d6d6b664f7bd97429035b82cf613ebef0'),
 'neighbor.json':('https://info.cec.gov.tw/vote2026/static/json/tbox/10013/0110013_deptLiNeighbor.json','d8c78489357e1a8cb92cf51cb27376f03c10266e62afacb26b52bc2de4e38ce8'),
 'directory.json':('https://info.cec.gov.tw/vote2026/static/json/dist/10013_deptLi.json','e859d8afa5dcc69971c1aa09bd2ed20bfac5c4a8626d9c7f7c9647849fa72553'),
 'scope.odt':('https://web.cec.gov.tw/api/file/a1307141-1ce8-479b-b658-294dabf85f8c.odt','0c7d879b9a875647ca8adc69d5cef1fd0deef9d246f4d96fbf34bd81d2f515e0'),
 'scope.pdf':('https://web.cec.gov.tw/api/file/ca55e649-b85e-49ad-a5a8-5fa470ced522.pdf','6dea64b8d18cc33054a44255a1f476a16e36122b15e36f6aa4039f659d1ace8b'),
 'returns.pdf':('https://web.cec.gov.tw/api/file/ac887837-c99c-4d84-be9d-7abcb362bc3b.pdf','f63cd0c990950890141fd4f6ee542fed028212b9e841bc6975934ea91cb1becc'),
 'electorate.pdf':('https://web.cec.gov.tw/api/file/66714ac2-5e9c-4209-82bb-9baef274dc00.pdf','70e951ff6d7dd1fd8cadd97ae8f8912efae0c85ac847d107b3224dd609ae8f0b')}
raw={};sources={}
for name,(url,h) in orig.items():
 p=D+name;z=pin(p);assert z['sha256']==h;sources[name]={**z,'url':url}
 if name.endswith('.json'):raw[name]=read(p)
towns={x['deptCode']:x['deptName'] for x in raw['directory.json']['depts']};assert len(towns)==33
query={(x['deptCode'],l['liCode']):l['liName'] for x in raw['directory.json']['depts'] for l in x['lis']};assert len(query)==443
neighbor={(x['deptCode'],l['liCode']):l for x in raw['neighbor.json']['depts'] for l in x['lis']};assert len(neighbor)==443
sc={};complete={}
for x in raw['scope.json']['depts']:
 for l in x['lis']:
  k=(x['deptCode'],l['liCode']);assert k not in complete;complete[k]=l['liName'];assert l['liName']==query[k]==neighbor[k]['liName'];assert sorted(t['neighbor'] for t in l['tboxs'])==sorted(neighbor[k]['neighbors'])
  for t in l['tboxs']:
   sid=t['tboxNo'];assert sid not in sc and t['ScopeLiName']==l['liName']
   sc[sid]={'town':towns[k[0]],'village':l['liName'],'cecDept':k[0],'cecLi':k[1],'neighbor':t['neighbor']}
assert complete==query and len(sc)==740
notice={f:old_source(685,f) for f in ['general-neighborhoods.csv','scope-differences.csv','ledger-entry.json','verify.py']}
nrows=rows(notice['general-neighborhoods.csv']['path']);n0={x['station']:x for x in nrows};assert len(nrows)==len(n0)==740 and set(n0)==set(sc)
literal=[]
for sid,x in sc.items():
 n=n0[sid];assert [x['town'],x['village']]==[n['historical_town'],n['general_village_original']]
 if x['neighbor']!=n['general_neighborhoods_original']:literal.append(sid)
assert len(literal)==259
diff=rows(notice['scope-differences.csv']['path']);assert len(diff)==64 and collections.Counter(x['ballot'] for x in diff)=={'plains':43,'mountain':21}
vsrc={'mayor':[old_source(679,f'precincts-{i:02}.csv') for i in range(1,5)],'township':[old_source(680,f'precincts-{i:02}.csv') for i in range(1,5)],'council':[old_source(681,'regional.csv')]}
other_ballots={f:old_source(681,f+'.csv') for f in ['plains','mountain']}
with tempfile.TemporaryDirectory(prefix='pt1326-original-') as tmp:
 t=P(tmp);(t/'scope-output').mkdir()
 for office,pr in [('mayor',679),('township',680)]:
  for f in vsrc[office]:shutil.copyfile(f['path'],t/(str(pr)+'-'+P(f['path']).name))
 shutil.copyfile(vsrc['council'][0]['path'],t/'681-regional.csv')
 for f in ['plains','mountain']:shutil.copyfile(other_ballots[f]['path'],t/('681-'+f+'.csv'))
 subprocess.run([sys.executable,notice['verify.py']['path'],D+'scope.odt',D+'scope.pdf',str(t),str(t/'scope-output')],check=True,stdout=subprocess.DEVNULL)
 for f in ['general-neighborhoods.csv','scope-differences.csv']:assert (t/'scope-output'/f).read_bytes()==P(notice[f]['path']).read_bytes()
 for office,pr in [('mayor',679),('township',680)]:
  meta=old_source(pr,'verify.py');subprocess.run([sys.executable,meta['path'],D+'returns.pdf',D+'electorate.pdf','assets/history-2026.json',ledger[str(pr)]['directory'],'--check'],check=True,stdout=subprocess.DEVNULL)
 meta=old_source(681,'verify.py');subprocess.run([sys.executable,meta['path'],D+'returns.pdf',D+'electorate.pdf','assets/history-2026.json',str(t/'council-output')],check=True,stdout=subprocess.DEVNULL)
 assert (t/'council-output'/'regional.csv').read_bytes()==P(vsrc['council'][0]['path']).read_bytes()
old={'mayor':'086071b8e493d3d98d488da71ab9684e39b4638f','council':'a1aa3dba6b4cc781a7b145ef6961a2c6e4125553','township':'49eacebf0c6da5cd29cfafd54ba351f916c344ae'}
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];status='official_ris_election_period_corroborated';evidence={'kind':'official_ris_cec_election_period','proofFile':proofFile,'risMonths':['11509','11510','11511'],'electionDate':'2026-11-28'};holdcode='10013170001';shards=[]
for office,files in vsrc.items():
 p='assets/village-elections/2026-'+office+'-regional/10013.json';s=read(p);assert len(s['units'])==443
 rr={}
 for f in files:
  for row in rows(f['path']):
   sid=row.get('station') or row['station_code'];assert sid not in rr;rr[sid]=row
 assert set(rr)==set(sc)
 candidates={(c['contestId'],str(c['number'])):c['id'] for c in s['candidates']};used=set();good=[];hold=[]
 for u in s['units']:
  assert u['unitType']=='village' and u['boundaryStatus']=='missing' and u['comparability']=='unverified'
  ids=u['stationIds'];assert ids and not(set(ids)&used);used.update(ids);z=[sc[i] for i in ids];x=z[0];k=(x['cecDept'],x['cecLi']);code='10013'+''.join(k)
  assert all([a['town'],a['village'],a['cecDept'],a['cecLi']]==[x['town'],x['village'],*k] for a in z);assert [u['townOfficial'],u['nameOfficial']]==[x['town'],x['village']]
  assert u['countyOfficial']=='屏東縣' and query[k]==u['nameOfficial']
  assert set(ids)=={k0 for k0,t in sc.items() if [t['town'],t['village']]==[u['townOfficial'],u['nameOfficial']]}
  assert u['sourceRows']==[list(n0).index(i)+1 for i in ids]
  vr={}
  for i in ids:
   row=rr[i];assert row.get('contest_id','mayor:10013')==u['contestId'] and (row.get('historical_town') or row['town_raw'])==u['townOfficial'] and (row.get('reported_scope') or row['village_raw'])==u['nameOfficial']
   if office=='mayor':vr[i]={'1':int(row['votes_1']),'2':int(row['votes_2'])}
   elif office=='township':vr[i]={str(n):int(v) for n,v in enumerate(row['candidate_votes_in_ballot_order'].split(';'),1)}
   else:vr[i]={k:int(v) for k,v in (t.split(':') for t in row['candidate_votes_by_ballot_number'].split(';'))}
  for f in fields:assert sum(int(rr[i][f]) for i in ids)==u['statistics'][f]
  bynum={c:str(n) for (co,n),c in candidates.items() if co==u['contestId']};assert set(bynum)=={i for i,v in u['votes']}
  for i in ids:assert set(vr[i])==set(bynum.values())
  for cid,v in u['votes']:assert sum(vr[i][bynum[cid]] for i in ids)==v
  r={'id':u['id'],'code':code,'county':u['countyOfficial'],'town':u['townOfficial'],'village':u['nameOfficial'],'cecDept':k[0],'cecLi':k[1],'stationIds':ids}
  assert risS[code][:2]==[code,code[:8]] and all(m[code]['site_id']==u['countyOfficial']+u['townOfficial'] for m in rm.values())
  if code==holdcode:
   assert u['townOfficial']=='新園鄉' and u['nameOfficial']=='瓦磘村' and all(m[code]['village']==risS[code][2]=='瓦\U000fffa8村' for m in rm.values());hold.append({**r,'risVillage':risS[code][2]});assert u['sourceCode'] is None and u['sourceCodeStatus']=='not_in_source_pending' and 'sourceCodeEvidence' not in u
  else:
   assert risS[code][2]==u['nameOfficial'] and all(m[code]['village']==u['nameOfficial'] for m in rm.values());good.append(r)
   if build:
    assert u['sourceCode'] is None and u['sourceCodeStatus']=='not_in_source_pending';u['sourceCode']=code;u['sourceCodeStatus']=status;u['sourceCodeEvidence']=evidence
   else:assert u['sourceCode']==code and u['sourceCodeStatus']==status and u['sourceCodeEvidence']==evidence
 assert len(used)==740 and len(good)==442 and len(hold)==1 and hold[0]['code']==holdcode
 if build:P(p).write_bytes(compact(s))
 prior=json.loads(compact(s));goodids={r['id'] for r in good}
 for u in prior['units']:
  if u['id'] in goodids:u['sourceCode']=None;u['sourceCodeStatus']='not_in_source_pending';del u['sourceCodeEvidence']
 assert git(compact(prior))==old[office]
 shards.append({'path':p,'office':office,'good':good,'hold':hold,'stationCount':740,'voteCells':sum(len(u['votes']) for u in s['units']),'statCells':4*443,'oldBlob':old[office],'stationTables':files})
 print(office,len(good),'hold',len(hold),git(compact(s)),shards[-1]['voteCells'],flush=True)
proof={'scope':'2026-11-28 Pingtung County ordinary ballots official village codes only','sharedRISRawManifest':risDir+'raw-manifest.json','risSeptember':sept,'risMonths':risM,'cecSources':sources,'onlineScopeRows':sc,'noticeSources':notice,'noticeLiteralNeighborDifferences':literal,'separateIndigenousScopeDifferences':diff,'holdCodes':[holdcode],'shards':shards,'strictLimits':'442 exact same-name official RIS codes per three ordinary ballots, one different glyph identity held with raw name/code. 740 nominal scope station rows all same village. Preserve 259 current-directory vs original notice literal neighbor differences and all original 64 indigenous ballot scope differences; do not transfer, split or reinterpret. Venue/location corrections for 0444,0326,0574 outside this field scope. No change to original票/统计/站/地图/法界/跨年/独立来源/roster/乡镇码. No indigenous ballot included.'}
if build:P(proofFile).write_bytes(compact(proof))
else:assert P(proofFile).read_bytes()==compact(proof)
print('PASS',sum(len(q['good']) for q in shards),git(compact(proof)))
