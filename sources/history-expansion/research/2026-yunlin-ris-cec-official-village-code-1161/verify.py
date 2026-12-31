"""Exact 2026 Yunlin ordinary ballot village code corroboration; leave five unresolved glyph variants.
Build option only creates these three fields; default is immutable replay and inverse verification.
"""
import json,gzip,hashlib,pathlib,sys,csv,collections,subprocess,re
P=pathlib.Path; base='sources/history-expansion/research/'; D=base+'2026-yunlin-ris-cec-official-village-code-1161/'; proofFile=D+'evidence.json'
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
sept=[l.split(',') for l in original('11509').decode('utf-8-sig').splitlines() if l.startswith('10009')]
assert len(sept)==392 and len({r[0] for r in sept})==392;risS={r[0]:r for r in sept};risM={}
for month in ['11510','11511']:
 full=[]
 for i in range(1,5):
  j=json.loads(original(month+'-'+str(i)));assert int(j['page'])==i and int(j['totalDataSize'])==7781;full+=j['responseData']
 assert len(full)==7781 and len({x['district_code'] for x in full})==7781
 risM[month]=[{k:x[k] for k in ['statistic_yyymm','district_code','site_id','village']} for x in full if x['district_code'].startswith('10009')]
 assert len(risM[month])==392
rm={m:{x['district_code']:x for x in a} for m,a in risM.items()}
orig={
 'scope.json':('https://info.cec.gov.tw/vote2026/static/json/tbox/10009/0110009.json','b46b8b2304dfa1eeb6310274cf83d6210b7cda27cac498de9f0f4eccd6ce8db9'),
 'neighbor.json':('https://info.cec.gov.tw/vote2026/static/json/tbox/10009/0110009_deptLiNeighbor.json','7cb1ddf73d71eee40d22c68a3162473fafac815febd7520410b26177b4a3377b'),
 'directory.json':('https://info.cec.gov.tw/vote2026/static/json/dist/10009_deptLi.json','9271cf24ae68a410c6c30b90346dcd0c37fd28e3edb1408c2a94a7ecd80f853f'),
 'notice.ods':('https://web.cec.gov.tw/api/file/1dfbb1b5-a719-4022-83e0-522fedbb319d.ods','163f40c24e0854eab678323af3f4f720006d23b6e0d15583be73fe8b446101c3'),
 'amendment.pdf':('https://web.cec.gov.tw/api/file/52279f16-d99d-4f8e-b383-4c0b6aca5797.pdf','5a5f9f3a7aaa3724dd00c5477f7d5839ef9067f57dbcec13ad4dc8a62252a792'),
 'results.pdf':('https://web.cec.gov.tw/api/file/38395c23-7329-43d1-a4ea-2d9740370e8d.pdf','2c8424c927872bcdcd7148b99321f9e6c46781652575c2a03ae254ed74c56a2f')}
raw={};sources={}
for name,(url,h) in orig.items():
 p=D+name;z=pin(p);assert z['sha256']==h;sources[name]={**z,'url':url}
 if name.endswith('.json'):raw[name]=read(p)
towns={x['deptCode']:x['deptName'] for x in raw['directory.json']['depts']};assert len(towns)==20
query={(x['deptCode'],l['liCode']):l['liName'] for x in raw['directory.json']['depts'] for l in x['lis']};assert len(query)==392
neighbor={(x['deptCode'],l['liCode']):l for x in raw['neighbor.json']['depts'] for l in x['lis']};assert len(neighbor)==392
sc={};complete={}
for x in raw['scope.json']['depts']:
 for l in x['lis']:
  k=(x['deptCode'],l['liCode']);assert k not in complete;complete[k]=l['liName'];assert l['liName']==query[k]==neighbor[k]['liName'];assert sorted(t['neighbor'] for t in l['tboxs'])==sorted(neighbor[k]['neighbors'])
  for t in l['tboxs']:
   sid=t['tboxNo'];assert sid not in sc and t['ScopeLiName']==l['liName']
   sc[sid]={'town':towns[k[0]],'village':l['liName'],'cecDept':k[0],'cecLi':k[1],'neighbor':t['neighbor']}
assert complete==query and len(sc)==637
notice={f:old_source(701,f) for f in ['general-village-reference.csv','amended-0001-0063.tsv','ledger-entry.json','verify.py']}
odsrows=rows(notice['general-village-reference.csv']['path']);n0={x['precinct']:x for x in odsrows};assert len(odsrows)==len(n0)==638
assert set(n0)-set(sc)=={'0475'} and set(sc)<=set(n0)
for sid,x in sc.items():assert [x['town'],x['village']]==[n0[sid]['town_original'],n0[sid]['village_original']]
# The amended signed scan physical page 21 was independently visually checked.
# Its 0475 ordinary-neighborhood cell literally says 1月12日; never rewrite it to a range.
signed0475={'station':'0475','physicalPage':21,'signedNoticeSHA256':sources['amendment.pdf']['sha256'],'town':'斗六市','village':'文化里','venue':'斗六國小','ordinaryNeighborhoodPrinted':'1月12日','onlineScopeMissing':True,'neighborInterpretation':'unknown, not corrected or inferred'}
assert towns['010']=='斗六市' and complete['010','039']=='文化里' and [n0['0475']['town_original'],n0['0475']['village_original']]==['斗六市','文化里'] and sc['0476']['village']=='文化里'
scope=dict(sc);scope['0475']={'town':'斗六市','village':'文化里','cecDept':'010','cecLi':'039','neighbor':None}
assert set(scope)==set(n0)
# Keep all pre-existing amended neighbor restrictions (especially the open-ended 0061).
extra=list(csv.DictReader(open(notice['amended-0001-0063.tsv']['path'],encoding='utf-8'),delimiter='\t'))
assert len(extra)==63 and '32-' in next(x['general_neighbors_original'] for x in extra if x['precinct']=='0061')
old={'mayor':'8ab2f771874e386625d174100e24708434a58032','council':'6cd9c686444570834467b1fae1cd738cddf069c7','township':'89e7f4cfe39404aece3547dd811fdcd0914877b5'}
vsrc={'mayor':[old_source(698,'precincts.csv')],'township':[old_source(699,'precincts.csv')],'council':[old_source(700,f'd{i}-precincts.csv') for i in range(1,7)]}
# Replay exact pre-existing ordinary scope and the two executive original tables.
subprocess.run([sys.executable,notice['verify.py']['path'],D+'notice.ods',D+'amendment.pdf',vsrc['mayor'][0]['path'],vsrc['township'][0]['path'],str(P(vsrc['council'][0]['path']).parent)],check=True,stdout=subprocess.DEVNULL)
for office,pr in [('mayor',698),('township',699)]:
 v=old_source(pr,'verify.py')
 subprocess.run([sys.executable,v['path'],D+'results.pdf','assets/history-2026.json'],check=True,stdout=subprocess.DEVNULL)
# Independently re-read precisely ordinary council districts 1–6, physical pages 25–76.
# The former full eight-district research test was tied to its historical candidate-name snapshot;
# do not reclassify today's D7/8 indigenous fields or alter them to pass this regular-only replay.
main=read('assets/history-2026.json');candidates=main['candidacies'];pages=subprocess.check_output(['pdftotext','-f','25','-l','76','-layout',D+'results.pdf','-'],text=True).split('\f')
assert len(pages)==53 and not pages[-1].strip();blocks={};chunks=[]
for page,content in enumerate(pages[:-1],25):
 lines=content.splitlines();di=int(re.search(r'縣表3-2.*第(\d+)選舉區',lines[0])[1]);assert 1<=di<=6
 ballots=[int(n) for n in re.findall(r'（(\d+)）',lines[5])];has_stats='A=1+2' in content
 end=next(i for i,x in enumerate(lines[7:],7) if re.search(r'鄉\(鎮、市',x));names=[x.strip() for x in lines[7:end] if re.fullmatch(r'\s*[\u3400-\u9fff]{2,10}\s*',x)]
 cs={int(r['ballot_number']):r for r in candidates if r['contest_id']==f'council:10009:{di:02d}'};assert len(names)==len(ballots)
 for n,name in zip(ballots,names):assert name==cs[n]['candidate_name_official'].splitlines()[0]
 records=[]
 for line in lines[end:]:
  t=re.fullmatch(r'^(\S+?[鄉鎮市])\s+([\d,.\s]+)$',line);st=re.fullmatch(r'^\s+(.+?)\s+(\d{4})\s+([\d,.\s]+)$',line)
  if t:label,pid,vals=t[1],None,t[2]
  elif st:label,pid,vals=st.group(1,2,3)
  else:continue
  tokens=vals.split();assert len(tokens)==len(ballots)+8*has_stats
  records.append([label,pid,[int(x.replace(',','')) for x in tokens[:len(ballots)+7*has_stats]],tokens[-1] if has_stats else ''])
 assert records
 if not has_stats:assert di not in blocks;blocks[di]=(page,ballots,records);continue
 p0=page
 if di in blocks:
  p0,b0,rr=blocks.pop(di);assert p0+1==page and [r[:2] for r in rr]==[r[:2] for r in records];ballots=b0+ballots;records=[(r[0],r[1],s[2]+r[2],r[3]) for r,s in zip(records,rr)]
 assert ballots==list(range(1,len(cs)+1));chunks.append((di,p0,page,records,len(cs)))
assert not blocks
expected={int(i):{} for i in range(1,7)}
for i,z in enumerate(vsrc['council'],1):
 for x in rows(z['path']):expected[i][x['precinct']]=x
observed=set();cur={}
stat_order=['valid_votes','invalid_votes','ballots_cast','issued_not_cast','issued','unused','registered_voters']
for di,p0,pg,rs,k in chunks:
 for label,pid,nums,rate in rs:
  if pid is None:cur[di]=label;continue
  assert pid not in observed;observed.add(pid);x=expected[di][pid];assert [x['town_original'],x['source_village_scope'],x['pdf_first_page'],x['pdf_page_with_statistics']]==[cur[di],label,str(p0),str(pg)]
  assert [int(x[f'vote_{n}']) for n in range(1,k+1)]+[int(x[f]) for f in stat_order]==nums and x['turnout_percent']==rate
assert observed==set(scope)
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];status='official_ris_election_period_corroborated';evidence={'kind':'official_ris_cec_election_period','proofFile':proofFile,'risMonths':['11509','11510','11511'],'electionDate':'2026-11-28'}
holds={'10009130003','10009170018','10009180016','10009180021','10009200021'};shards=[]
for office,files in vsrc.items():
 p='assets/village-elections/2026-'+office+'-regional/10009.json';s=read(p);assert len(s['units'])==392
 rr={};ct={}
 for i,f in enumerate(files,1):
  for x in rows(f['path']):
   sid=x['precinct'];assert sid not in rr;rr[sid]=x
   ct[sid]=f'council:10009:{i:02d}' if office=='council' else x.get('contest_id','mayor:10009')
 assert set(rr)==set(scope)
 candidates={(c['contestId'],str(c['number'])):c['id'] for c in s['candidates']};used=set();good=[];hold=[]
 for u in s['units']:
  assert u['unitType']=='village' and u['boundaryStatus']=='missing' and u['comparability']=='unverified'
  ids=u['stationIds'];assert ids and not(set(ids)&used);used.update(ids);z=[scope[i] for i in ids];x=z[0];k=(x['cecDept'],x['cecLi']);code='10009'+''.join(k)
  assert all([a['town'],a['village'],a['cecDept'],a['cecLi']]==[x['town'],x['village'],*k] for a in z);assert [u['townOfficial'],u['nameOfficial']]==[x['town'],x['village']]
  assert u['countyOfficial']=='雲林縣' and query[k]==u['nameOfficial']
  assert set(ids)=={k0 for k0,t in scope.items() if [t['town'],t['village']]==[u['townOfficial'],u['nameOfficial']]}
  assert u['sourceRows']==[list(n0).index(i)+1 for i in ids]
  for i in ids:
   row=rr[i];assert ct[i]==u['contestId'] and row['town_original']==u['townOfficial'] and (row['source_village_scope'] if office=='council' else row['village_original'])==u['nameOfficial']
  for f in fields:assert sum(int(rr[i][f]) for i in ids)==u['statistics'][f]
  bynum={c:str(n) for (co,n),c in candidates.items() if co==u['contestId']};assert set(bynum)=={i for i,v in u['votes']}
  for cid,v in u['votes']:assert sum(int(rr[i]['vote_'+bynum[cid]]) for i in ids)==v
  r={'id':u['id'],'code':code,'county':u['countyOfficial'],'town':u['townOfficial'],'village':u['nameOfficial'],'cecDept':k[0],'cecLi':k[1],'stationIds':ids}
  assert risS[code][:2]==[code,code[:8]] and all(m[code]['site_id']==u['countyOfficial']+u['townOfficial'] for m in rm.values())
  if code in holds:
   assert all(m[code]['village']==risS[code][2]!=u['nameOfficial'] for m in rm.values());hold.append({**r,'risVillage':risS[code][2]});assert u['sourceCode'] is None and u['sourceCodeStatus']=='not_in_source_pending' and 'sourceCodeEvidence' not in u
  else:
   assert risS[code][2]==u['nameOfficial'] and all(m[code]['village']==u['nameOfficial'] for m in rm.values());good.append(r)
   if build:
    assert u['sourceCode'] is None and u['sourceCodeStatus']=='not_in_source_pending';u['sourceCode']=code;u['sourceCodeStatus']=status;u['sourceCodeEvidence']=evidence
   else:assert u['sourceCode']==code and u['sourceCodeStatus']==status and u['sourceCodeEvidence']==evidence
 assert len(used)==638 and len(good)==387 and len(hold)==5 and {q['code'] for q in hold}==holds
 if build:P(p).write_bytes(compact(s))
 prior=json.loads(compact(s));goodids={r['id'] for r in good}
 for u in prior['units']:
  if u['id'] in goodids:u['sourceCode']=None;u['sourceCodeStatus']='not_in_source_pending';del u['sourceCodeEvidence']
 assert git(compact(prior))==old[office]
 shards.append({'path':p,'office':office,'good':good,'hold':hold,'stationCount':638,'voteCells':sum(len(u['votes']) for u in s['units']),'statCells':4*392,'oldBlob':old[office],'stationTables':files})
 print(office,len(good),'hold',len(hold),git(compact(s)),shards[-1]['voteCells'],flush=True)
proof={'scope':'2026-11-28 Yunlin County ordinary ballots official village codes only','sharedRISRawManifest':risDir+'raw-manifest.json','risSeptember':sept,'risMonths':risM,'cecSources':sources,'onlineScopeRows':sc,'signed0475':signed0475,'noticeSources':notice,'holdCodes':sorted(holds),'shards':shards,'baselineNoticeFreshSHA256':'42da441a83cd99b972b0e91578d4f0f157f608316b148b79e7bdda56a4de4129','oldCouncilFullReplay':{'historicalCommit':'75f54791a6720129ed79547e00a0fde2dfe998be','originalHistory2026SHA256':'266ed0bbbfe63f0d81b33d59ad91ffefae49329f8aec29e4228be538c00a73f6','status':'full eight-district original archived verifier passed on exact historical snapshot; current D7 Latin alias expanded, not part of this regular-only acceptance. Current six regular PDF districts independently replayed.'},'strictLimits':'387 exact same-name official RIS codes per three ordinary ballots, five different glyph identities held with raw names/codes. Online scope missing 0475 preserved; signed amended notice page21, ODS and all three official station tables identify same 文化里. Printed 1月12日 remains uninterpreted, old open-ended 0061 and other pending neighbor rows remain. No new precinct allocation, original values, map, legal boundary, comparison, independent roster/source or station review completion. No indigenous ballot included.'}
if build:P(proofFile).write_bytes(compact(proof))
else:assert P(proofFile).read_bytes()==compact(proof)
print('PASS',sum(len(q['good']) for q in shards),git(compact(proof)))
