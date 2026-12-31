'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),zlib=require('node:zlib'),child=require('node:child_process');
const C=require('../history-village-core.js'),{reconcile}=require('../scripts/village-reconciliation.cjs'),{evaluate}=require('../scripts/village-evaluation.cjs');
const proofPath='sources/history-expansion/research/2026-chiayi-county-ris-cec-official-village-code-1074/evidence.json',read=p=>JSON.parse(fs.readFileSync(p,'utf8')),P=read(proofPath),G=read('assets/village-geography.json'),M=read(P.sharedRISRawManifest);
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),git=b=>crypto.createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex'),status='official_ris_election_period_corroborated';
function rawFile(f){const a=fs.readFileSync(f.archivePath);assert.equal(git(a),f.gitBlob);const b=f.format==='gzip-n-9'?zlib.gunzipSync(a):a;assert.equal(b.length,f.rawBytes);assert.equal(sha(b),f.rawSHA256);return b}
function restore(u){const v=structuredClone(u);v.sourceCode=null;v.sourceCodeStatus='not_in_source_pending';delete v.sourceCodeEvidence;return v}
function member(path,name){return child.execFileSync('python3',['-c','import sys,tarfile;sys.stdout.buffer.write(tarfile.open(sys.argv[1], "r:gz").extractfile(sys.argv[2]).read())',path,name],{maxBuffer:5*1024*1024})}
test('Chiayi County 1074 election-period village codes: retain the separate incomplete CEC query list, all ballot returns and cross-year uncertainty',()=>{
 const sept=rawFile(M.files.find(f=>f.name==='11509')).toString('utf8').replace(/^\uFEFF/,'').split(/\r?\n/).filter(l=>l.startsWith('10010')).map(l=>l.split(','));
 assert.deepEqual(sept,P.risSeptember);assert.equal(sept.length,358);
 for(const month of ['11510','11511']){const rs=[];for(let i=1;i<=4;i++){const page=JSON.parse(rawFile(M.files.find(f=>f.name===month+'-'+i)));assert.equal(Number(page.totalDataSize),7781);assert.equal(Number(page.page),i);rs.push(...page.responseData)}
  assert.equal(rs.length,7781);assert.equal(new Set(rs.map(x=>x.district_code)).size,7781);const rows=rs.filter(x=>x.district_code.startsWith('10010')).map(x=>({statistic_yyymm:x.statistic_yyymm,district_code:x.district_code,site_id:x.site_id,village:x.village}));assert.deepEqual(rows,P.risMonths[month]);
 }
 const arch=fs.readFileSync(P.cecArchive.path);assert.equal(git(arch),P.cecArchive.blob);assert.equal(sha(arch),P.cecArchive.sha256);
 const raw={};for(const [name,src] of Object.entries(P.cecSources)){const b=member(P.cecArchive.path,src.member);assert.equal(sha(b),src.sha256);raw[name]=JSON.parse(b)}
 const dir=raw['10010_deptLi.json'].depts,towns=new Map(dir.map(d=>[d.deptCode,d.deptName])),query=new Map(dir.flatMap(d=>d.lis.map(l=>[d.deptName+'|'+l.liName,[d.deptCode,l.liCode]])));assert.equal(towns.size,18);assert.equal(query.size,355);
 const complete=new Map(),scope={},neighbors={};
 for(const d of raw['0110010.json'].depts)for(const l of d.lis){const key=towns.get(d.deptCode)+'|'+l.liName;assert.ok(!complete.has(key));complete.set(key,[d.deptCode,l.liCode]);neighbors[key]=[];
  for(const t of l.tboxs){assert.ok(!scope[t.tboxNo]);assert.equal(t.ScopeLiName,l.liName);scope[t.tboxNo]={town:towns.get(d.deptCode),village:l.liName,cecDept:d.deptCode,cecLi:l.liCode,neighbor:t.neighbor};neighbors[key].push(t.neighbor)}
 }
 assert.equal(complete.size,358);assert.equal(Object.keys(scope).length,540);assert.deepEqual(scope,P.scopeRows);for(const [k,v] of query)assert.deepEqual(complete.get(k),v);
 const observedMissing=[...complete].filter(([k])=>!query.has(k)).map(([k,v])=>({town:k.split('|')[0],village:k.split('|')[1],cecDept:v[0],cecLi:v[1]}));assert.deepEqual(observedMissing,P.cecQueryDirectoryOmissions);assert.deepEqual(observedMissing,[{'town':'民雄鄉','village':'福興村','cecDept':'050','cecLi':'018'},{'town':'新港鄉','village':'中洋村','cecDept':'070','cecLi':'017'},{'town':'中埔鄉','village':'東興村','cecDept':'130','cecLi':'021'}]);
 const fullN=new Set();for(const d of raw['0110010_deptLiNeighbor.json'].depts)for(const l of d.lis){const k=towns.get(d.deptCode)+'|'+l.liName;assert.ok(!fullN.has(k));fullN.add(k);assert.deepEqual(complete.get(k),[d.deptCode,l.liCode]);assert.deepEqual([...l.neighbors].sort(),[...neighbors[k]].sort())}assert.equal(fullN.size,358);
 const pdf=fs.readFileSync(P.notice.archivePath),index=fs.readFileSync(P.notice.indexPath);assert.equal(git(pdf),P.notice.blob);assert.equal(sha(pdf),P.notice.sha256);assert.equal(git(index),P.notice.indexBlob);assert.equal(sha(index),P.notice.indexSHA256);assert.deepEqual(JSON.parse(index),P.noticeIndex);assert.equal(P.notice.pages,27);
 for(const [id,x] of Object.entries(scope)){const n=P.noticeIndex[id];assert.equal(n.village,x.village);assert.equal(n.onlineNeighborRaw,x.neighbor);assert.ok(n.page>=1&&n.page<=27);assert.ok(n.noticeMatchingScopeColumns.includes(x.neighbor)||(x.neighbor===x.village&&n.noticeMatchingScopeColumns.some(v=>['全村','全里'].includes(v))))}
 const risS=new Map(sept.map(x=>[x[0],x])),risM=Object.fromEntries(Object.entries(P.risMonths).map(([m,rs])=>[m,new Map(rs.map(x=>[x.district_code,x]))]));
 let total=0;
 for(const q of P.shards){const s=read(q.path),old=structuredClone(s);old.units=old.units.map(restore);assert.equal(git(Buffer.from(JSON.stringify(old)+'\n')),q.oldBlob);assert.deepEqual(C.validate(s),[]);const r0=reconcile(old),r1=reconcile(s);assert.deepEqual(r1,r0);assert.deepEqual(r1.issues,[]);
  const a=evaluate({...old,file:q.path},{issues:[]},[],[]),b=evaluate({...s,file:q.path},{issues:[]},[],[]);
  assert.deepEqual([a.missingCodes,b.missingCodes,a.state,b.state,a.status.roster,b.status.roster],[358,0,'partial','partial_verified','partial','unknown']);
  assert.deepEqual(Object.fromEntries(Object.entries(a.status).filter(([k])=>k!=='roster')),Object.fromEntries(Object.entries(b.status).filter(([k])=>k!=='roster')));
  for(const x of ['missingCodes','state','status']){delete a[x];delete b[x]}assert.deepEqual(a,b);
  assert.equal(q.good.length,358);assert.deepEqual(q.hold,[]);assert.equal(new Set(q.good.map(x=>x.code)).size,358);
  const rawStation=fs.readFileSync(q.stationArchive.path);assert.equal(git(rawStation),q.stationArchive.blob);assert.equal(sha(rawStation),q.stationArchive.sha256);
  const sr=JSON.parse(zlib.gunzipSync(rawStation)),stationMap=new Map(sr.map(x=>[x.station,x]));assert.equal(stationMap.size,sr.length);assert.equal(stationMap.size,540);
  const used=new Set();
  function valid(u,r){return !!r&&u.id===r.id&&u.unitType==='village'&&u.sourceCode===r.code&&u.sourceCodeStatus===status&&u.sourceCodeEvidence?.proofFile===proofPath&&u.sourceCodeEvidence?.electionDate==='2026-11-28'&&u.countyCode==='10010'&&u.countyOfficial===r.county&&u.townOfficial===r.town&&u.nameOfficial===r.village&&u.cecTownId===r.cecDept&&u.cecVillageId===r.cecLi&&u.referenceMapId===r.code&&r.code==='10010'+r.cecDept+r.cecLi&&JSON.stringify(complete.get(r.town+'|'+r.village))===JSON.stringify([r.cecDept,r.cecLi])&&JSON.stringify(risS.get(r.code))===JSON.stringify([r.code,r.code.slice(0,8),r.village])&&['11510','11511'].every(m=>{const v=risM[m].get(r.code);return v?.site_id===r.county+r.town&&v.village===r.village})}
  for(const u of s.units){const r=q.good.find(r=>r.id===u.id);assert.equal(valid(u,r),true,u.id);assert.equal(valid({...u,sourceCode:'99999999999'},r),false);assert.equal(valid({...u,nameOfficial:'错误里'},r),false);assert.equal(valid({...u,townOfficial:'错误乡'},r),false);assert.equal(valid({...u,sourceCodeEvidence:undefined},r),false);assert.equal(valid({...u,countyCode:'10007'},r),false);assert.deepEqual(u.stationIds,r.stationIds);
   const rows=u.stationIds.map(id=>{assert.ok(!used.has(id));used.add(id);const x=stationMap.get(id),ss=scope[id],n=P.noticeIndex[id];assert.ok(x&&ss);assert.deepEqual([x.town,x.village,x.townCecId,x.villageCecId,x.referenceMapId,x.neighborRaw],[u.townOfficial,u.nameOfficial,r.cecDept,r.cecLi,r.code,[ss.neighbor]]);assert.deepEqual([ss.town,ss.village,ss.cecDept,ss.cecLi],[r.town,r.village,r.cecDept,r.cecLi]);assert.equal(x.source.scopeNoticePage,n.page);return x});
   for(const [k,v] of Object.entries(u.statistics))assert.equal(rows.reduce((n,x)=>n+x.statistics[k],0),v);
   for(const [id,v] of u.votes)assert.equal(rows.reduce((n,x)=>n+x.candidateVotes[id],0),v);
  }
  assert.equal(used.size,540);assert.equal(s.units.reduce((n,u)=>n+u.votes.length,0),q.voteCells);assert.equal(s.units.length*4,q.statCells);
  assert.equal(q.queryOmissionScopeProof.length,3);for(const x of q.queryOmissionScopeProof){const u=s.units.find(u=>u.id===x.id);assert.ok(u);assert.equal(query.has(u.townOfficial+'|'+u.nameOfficial),false);assert.equal(u.sourceCode,x.code);assert.deepEqual(u.statistics,x.stats);assert.deepEqual(u.votes,x.votes);assert.deepEqual(u.stationIds,x.stations);assert.deepEqual(x.originalStationRows,x.stations.map(id=>stationMap.get(id)));assert.deepEqual(x.noticePages,x.stations.map(id=>P.noticeIndex[id].page))}
  for(const x of P.separateSplitCodes){const u=s.units.find(u=>u.sourceCode===x.code);assert.equal(u.nameOfficial,x.village);assert.equal(u.comparability,'unverified');assert.equal(u.boundaryStatus,'missing')}
  const plan=C.shardGeometrySelection(G,s),f=plan.files.flatMap(read),oldM=C.shardReferenceMatches(old,f),newM=C.shardReferenceMatches(s,f);assert.deepEqual(oldM,newM);
  const oldG=C.shardCombinedReferences(old,f),newG=C.shardCombinedReferences(s,f);assert.deepEqual(oldG,newG);assert.deepEqual(C.displayLocations(old,plan,f,oldM,oldG,G),C.displayLocations(s,plan,f,newM,newG,G));
  total+=q.good.length;
 }
 assert.equal(total,1074);
});
