const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const crypto=require('node:crypto');
const C=require('../history-village-core.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const proofPath='sources/history-expansion/research/2026-ris-cec-official-village-code-467/evidence.json';
const P=read(proofPath), G=read('assets/village-geography.json');
const oldBlobs=['cdbbae38dee37290f54b80eda13dbc6fd38fdc73','4df9ea2ec9c06b0aaa4b35e5cfb2accdca5f827a','23c3db0ad96c4708bf20c2073c86614aab0d85b5'];
const gitBlob=(text)=>{const b=Buffer.from(text);return crypto.createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex')};
const status='official_ris_election_period_corroborated';
function accept(u,r){
 if(!r||u.sourceCode!==r.code||u.sourceCodeStatus!==status||u.unitType!=='village'||!/^[0-9]{11}$/.test(r.code))return false;
 if(u.nameOfficial!==r.village||u.townOfficial!==r.town||u.cecTownId!==r.cecDept||u.cecVillageId!==r.cecLi||u.referenceMapId!==r.code||JSON.stringify(u.stationIds)!==JSON.stringify(r.stationIds))return false;
 if(u.countyOfficial!==r.county||r.code!==r.code.slice(0,5)+r.cecDept+r.cecLi||r.code.slice(0,5)!==u.countyCode)return false;
 const sep=P.risSeptember.rows.filter(x=>x.split(',')[0]===r.code);if(sep.length!==1||sep[0].split(',')[1]!==r.code.slice(0,8)||sep[0].split(',')[2]!==r.village)return false;
 for(const month of ['11510','11511']){const rows=P.risMonths[month].rows.filter(x=>x.district_code===r.code);if(rows.length!==1||rows[0].statistic_yyymm!==month||rows[0].site_id!==r.county+r.town||rows[0].village!==r.village)return false}
 return u.sourceCodeEvidence?.kind==='official_ris_cec_election_period'&&u.sourceCodeEvidence.proofFile===proofPath&&u.sourceCodeEvidence.electionDate==='2026-11-28'&&JSON.stringify(u.sourceCodeEvidence.risMonths)===JSON.stringify(['11509','11510','11511']);
}
function restore(u){let v=structuredClone(u);if(v.sourceCodeStatus===status){v.sourceCode=null;v.sourceCodeStatus='not_in_source_pending';delete v.sourceCodeEvidence}return v}
test('RIS 2026 election-period official village codes: 467 exact and two unproved glyphs held; original rows and maps unchanged',()=>{
 let total=0;
 for(const [i,p] of P.shards.entries()){
  const now=read(p.path);now.units=now.units.map(u=>u.sourceCodeEvidence?.proofFile==='sources/history-expansion/research/2026-ris-cec-two-pua-village-code/regional-ballot-evidence.json'?restore(u):u);const old=structuredClone(now);old.units=old.units.map(restore);
  assert.equal(gitBlob(JSON.stringify(old,null,i===2?0:2)+'\n'),oldBlobs[i]);
  assert.deepEqual(C.validate(now),[]);assert.deepEqual(C.validate(old),[]);
  const rows=new Map(p.good.map(r=>[r.id,r]));assert.equal(rows.size,[122,83,262][i]);
  assert.equal(new Set(p.good.map(r=>r.code)).size,rows.size);
  for(const [k,u] of now.units.entries()){
   const r=rows.get(u.id);if(!r){assert.equal(u.sourceCode,null);assert.equal(u.sourceCodeStatus,'not_in_source_pending');assert.deepEqual(u,old.units[k]);continue}
   assert.equal(accept(u,r),true,u.id);assert.equal(accept({...u,sourceCode:'99999999999'},r),false);assert.equal(accept({...u,nameOfficial:'错误里'},r),false);assert.equal(accept({...u,sourceCodeEvidence:{...u.sourceCodeEvidence,electionDate:'2026-11-29'}},r),false);assert.equal(accept({...u,sourceCodeEvidence:undefined},r),false);
   const a=C.result(old.units[k],old.candidates,{basis:'party'}),b=C.result(u,now.candidates,{basis:'party'});delete a.unit;delete b.unit;assert.deepEqual(a,b,u.id);
  }
  const plan=C.shardGeometrySelection(G,now);assert.deepEqual(plan,C.shardGeometrySelection(G,old));
  const features=plan.files.flatMap(read), oldM=C.shardReferenceMatches(old,features),newM=C.shardReferenceMatches(now,features);
  assert.deepEqual(newM,oldM);assert.equal(newM.size,now.units.length);
  const oldG=C.shardCombinedReferences(old,features),newG=C.shardCombinedReferences(now,features);
  assert.deepEqual(newG,oldG);assert.deepEqual(C.displayLocations(now,plan,features,newM,newG,G),C.displayLocations(old,plan,features,oldM,oldG,G));
  total+=rows.size;
 }
 assert.equal(total,467);
 assert.deepEqual(P.shards.flatMap(p=>p.bad.map(x=>x[0])).sort(),['2026-11-28:council:10020:02:西區:磚磘里','2026-11-28:township:10008:10008040:竹山鎮:硘磘里'].sort());
 const ex=P.shards[2].good.find(r=>r.code==='10008070004').exception;
 assert.deepEqual(ex.duplicateStationScopeRows.map(x=>[x.tboxNo,x.neighbor]),[['0436','1-11'],['0436','19-20'],['0437','12-18,21']]);assert.equal(ex.duplicateStationScopeRows[0].addr,ex.duplicateStationScopeRows[1].addr);
 assert.deepEqual(ex.rawStationRows.map(x=>x.station),['0436','0437']);
 const u=read(P.shards[2].path).units.find(x=>x.sourceCode==='10008070004');
 for(const k of ['registered_voters','ballots_cast','valid_votes','invalid_votes'])assert.equal(ex.rawStationRows.reduce((a,x)=>a+x.statistics[k],0),u.statistics[k]);
 for(const [id,v] of u.votes)assert.equal(ex.rawStationRows.reduce((a,x)=>a+x.candidateVotes[id],0),v);
});
test('New RIS code is identified as external evidence, not historical comparability or original vote-table print',()=>{
 const js=fs.readFileSync('history-villages.js','utf8');
 assert.match(js,/同期户政官方村里代码（中选会辖里核对）/);
 assert.match(js,/同期户政官方村里代码（原票表未列码，已核对中选会辖里）/);
 assert.match(js,/codeSource.href=r\.unit\.sourceCodeEvidence\.proofFile/);
 const originalCode=Function('u','return '+js.match(/const originalCode=u=>([^;]+);/)[1]);
 for(const p of P.shards)for(const u of read(p.path).units)assert.equal(originalCode(u),restore(u).sourceCode);
 assert.equal(originalCode({sourceCode:'123',sourceCodeStatus:'official'}),'123');
 assert.equal(C.comparable({id:'a',year:2026,sourceCode:'10008070004'},{id:'b',year:2022,sourceCode:'10008070004'},[]),false);
});

test('Replay every original government code roster and CEC station-scope file from immutable archived bytes',()=>{
 const zlib=require('node:zlib'),M=read('sources/history-expansion/research/2026-ris-cec-official-village-code-467/raw-manifest.json'),sha=b=>crypto.createHash('sha256').update(b).digest('hex'),raw={};
 assert.equal(M.files.length,12);
 for(const f of M.files){const stored=fs.readFileSync(f.archivePath);
  assert.equal(crypto.createHash('sha1').update(Buffer.from('blob '+stored.length+'\0')).update(stored).digest('hex'),f.gitBlob);
  if(f.format==='gzip-n-9'){assert.equal(stored.length,f.archiveBytes);assert.equal(sha(stored),f.archiveSHA256)}
  const data=f.format==='gzip-n-9'?zlib.gunzipSync(stored):stored;assert.equal(data.length,f.rawBytes);assert.equal(sha(data),f.rawSHA256);
  raw[f.name]=data.toString('utf8');
 }
 const prefixes=['10008','10018','10020'],selected=code=>prefixes.includes(code.slice(0,5));
 const sept=raw['11509'].replace(/^\uFEFF/,'').split(/\r?\n/).filter(x=>selected(x));
 assert.deepEqual(sept,P.risSeptember.rows);
 for(const month of ['11510','11511']){
  const rows=[];for(let i=1;i<=4;i++){const page=JSON.parse(raw[month+'-'+i]);assert.equal(Number(page.page),i);assert.equal(Number(page.totalDataSize),7781);assert.equal(Number(page.totalPage),4);rows.push(...page.responseData)}
  assert.equal(rows.length,7781);assert.equal(new Set(rows.map(x=>x.district_code)).size,7781);
  const selectedRows=rows.filter(x=>selected(x.district_code)).map(x=>({statistic_yyymm:x.statistic_yyymm,district_code:x.district_code,site_id:x.site_id,village:x.village}));
  assert.deepEqual(selectedRows,P.risMonths[month].rows);
 }
 for(const p of P.shards){
  const s=read(p.path),scope=JSON.parse(raw['cec'+s.countyCode]);
  for(const r of p.good){
   const dept=scope.depts.filter(d=>d.deptCode===r.cecDept),lis=dept.flatMap(d=>d.lis).filter(li=>li.liCode===r.cecLi);
   assert.equal(lis.length,1,r.id);assert.equal(lis[0].liName,r.village,r.id);
   assert.ok(lis[0].tboxs.every(t=>t.ScopeLiName===r.village),r.id);
   assert.deepEqual([...new Set(lis[0].tboxs.map(t=>t.tboxNo))].sort(),[...r.stationIds].sort(),r.id);
   if(!r.exception)assert.equal(lis[0].tboxs.length,r.stationIds.length,r.id);
   else assert.deepEqual(lis[0].tboxs,r.exception.duplicateStationScopeRows,r.id);
  }
 }
});

test('Two exact archived PUA village identities extend 467 to 469 without generic glyph substitution',()=>{
 const zlib=require('node:zlib'),regional=read('sources/history-expansion/research/2026-ris-cec-two-pua-village-code/regional-ballot-evidence.json'),A=read(regional.administrativeIdentityProof),M=read(regional.sharedRawManifest);
 const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
 assert.equal(regional.accepted.length,2);assert.equal(regional.remainingCodeGapsWithinThreeScopes,0);
 function identity(u,r,rule){return !!rule&&u.unitType==='village'&&u.id===r.unitId&&u.countyOfficial===r.county&&u.townOfficial===r.town&&u.nameOfficial===r.nameOfficial&&u.sourceCode===r.code&&u.cecTownId===r.cecDept&&u.cecVillageId===r.cecLi&&u.countyCode===r.code.slice(0,5)&&r.code===u.countyCode+u.cecTownId+u.cecVillageId&&rule.code===r.code&&rule.parentCode===r.code.slice(0,8)&&rule.parent===r.county+r.town&&rule.cecName===u.nameOfficial&&u.sourceCodeEvidence?.proofFile==='sources/history-expansion/research/2026-ris-cec-two-pua-village-code/regional-ballot-evidence.json'&&u.sourceCodeEvidence?.electionDate==='2026-11-28'}
 let total=0;
 for(const r of regional.accepted){
  const s=read(r.path),u=s.units.find(u=>u.id===r.unitId),rule=A.identityRule.find(x=>x.code===r.code);assert.ok(u);assert.equal(identity(u,r,rule),true);
  for(const bad of [{nameOfficial:'磘里'},{townOfficial:'错误乡'},{countyOfficial:'错误县'},{countyCode:'99999'},{sourceCode:'99999999999'}])assert.equal(identity({...u,...bad},r,rule),false);
  assert.equal(identity(u,r,{...rule,parentCode:'99999999'}),false);
  assert.equal(identity(u,r,{...rule,cecName:'不同里'}),false);
  assert.deepEqual(u.stationIds,r.stationIds);assert.deepEqual(u.statistics,r.stats);assert.deepEqual(u.votes,r.votes);
  assert.deepEqual(P.risSeptember.rows.filter(x=>x.startsWith(r.code+',')),[r.code+','+rule.parentCode+','+rule.risName]);
  for(const month of ['11510','11511']){const rows=P.risMonths[month].rows.filter(x=>x.district_code===r.code);assert.deepEqual(rows,[{statistic_yyymm:month,district_code:r.code,site_id:rule.parent,village:rule.risName}])}
  const info=A.nlscOriginals.find(q=>q.matches.some(x=>x[0]===r.code)),xml=fs.readFileSync(regional.administrativeIdentityProof.replace(/evidence\.json$/,info.path));assert.equal(xml.length,info.length);assert.equal(sha(xml),info.sha256);
  const nlscRows=[...xml.toString('utf8').matchAll(/<villageId>([^<]+)<\/villageId>\s*<villageName>([^<]+)<\/villageName>/g)].map(x=>[x[1],x[2]]);
  assert.equal(nlscRows.length,info.rowCount);assert.equal(new Set(nlscRows.map(x=>x[0])).size,nlscRows.length);assert.deepEqual(nlscRows.filter(x=>x[0]===r.code),[[r.code,rule.nlscName]]);
  assert.deepEqual(A.cdcMachineCodeTable.rows.filter(x=>x.code===r.code),[{code:r.code,village:r.nameOfficial,county:r.county,town:r.town}]);
  const scopeFile=M.files.find(x=>x.name==='cec'+u.countyCode),scopeBytes=fs.readFileSync(scopeFile.archivePath),scope=JSON.parse((scopeFile.format==='gzip-n-9'?zlib.gunzipSync(scopeBytes):scopeBytes).toString('utf8'));
  const li=scope.depts.filter(d=>d.deptCode===r.cecDept).flatMap(d=>d.lis).filter(li=>li.liCode===r.cecLi);assert.equal(li.length,1);assert.equal(li[0].liName,r.nameOfficial);assert.ok(li[0].tboxs.every(x=>x.ScopeLiName===r.nameOfficial));assert.deepEqual(li[0].tboxs.map(x=>x.tboxNo).sort(),[...r.stationIds].sort());
  const archived=fs.readFileSync(r.stationArchive.path);assert.equal(archived.length,r.stationArchive.bytes);assert.equal(sha(archived),r.stationArchive.sha256);assert.equal(crypto.createHash('sha1').update(Buffer.from('blob '+archived.length+'\0')).update(archived).digest('hex'),r.stationArchive.gitBlob);
  const stations=JSON.parse(zlib.gunzipSync(archived)).filter(x=>r.stationIds.includes(x.station));assert.equal(stations.length,r.stationIds.length);assert.ok(stations.every(x=>x.village===r.nameOfficial&&x.town===r.town&&x.referenceMapId===r.code&&x.villageCecId===r.cecLi&&x.townCecId===r.cecDept));
  for(const [key,v] of Object.entries(u.statistics))assert.equal(stations.reduce((n,x)=>n+x.statistics[key],0),v);
  for(const [id,v] of u.votes)assert.equal(stations.reduce((n,x)=>n+x.candidateVotes[id],0),v);
  const old=structuredClone(s);old.units=old.units.map(restore);
  assert.deepEqual(C.validate(s),[]);const plan=C.shardGeometrySelection(G,s),features=plan.files.flatMap(read);assert.deepEqual(C.shardReferenceMatches(s,features),C.shardReferenceMatches(old,features));assert.deepEqual(C.shardCombinedReferences(s,features),C.shardCombinedReferences(old,features));
  const a=C.result(restore(u),s.candidates,{basis:'party'}),b=C.result(u,s.candidates,{basis:'party'});delete a.unit;delete b.unit;assert.deepEqual(a,b);
  total+=1;
 }
 assert.equal(total,2);assert.equal(P.shards.flatMap(p=>read(p.path).units).filter(u=>u.sourceCodeStatus===status).length,469);
});

test('Exact additional CDC and CNS original files corroborate only the two administrative identities',()=>{
 const dir='sources/history-expansion/research/2026-ris-cec-two-pua-village-code/',M=read(dir+'raw-manifest.json'),zlib=require('node:zlib'),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
 assert.equal(M.files.length,2);const cdc=M.files[0],cns=M.files[1];
 for(const f of M.files){const b=fs.readFileSync(dir+f.path);assert.equal(b.length,f.archiveBytes);assert.equal(sha(b),f.archiveSHA256);assert.equal(crypto.createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex'),f.gitBlob)}
 const orig=zlib.gunzipSync(fs.readFileSync(dir+cdc.path));assert.equal(orig.length,cdc.originalBytes);assert.equal(sha(orig),cdc.originalSHA256);
 const data=JSON.parse(orig);for(const k of ['url','version','publisher','date','status'])assert.equal(data[k],cdc[k==='url'?'canonical':k]);
 assert.equal(data.concept.length,7811);assert.equal(new Set(data.concept.map(x=>x.code)).size,7811);
 for(const e of cdc.exactConcepts){
  const matched=data.concept.filter(c=>c.code===e.code);assert.equal(matched.length,1);assert.equal(matched[0].display,e.display);
  const values=matched[0].property.map(x=>x.valueString??x.valueCode);assert.ok(values.includes(e.county));assert.ok(values.includes(e.town));
 }
 // Python's ZIP standard library is present in existing CI and handles the exact Unicode member names; do not normalize either CNS scalar.
 for(const m of cns.members){
  const member=require('node:child_process').execFileSync('python3',['-c','import sys,zipfile;sys.stdout.buffer.write(zipfile.ZipFile(sys.argv[1]).read(sys.argv[2]))',dir+cns.path,m.path],{maxBuffer:10*1024*1024});
  assert.equal(sha(member),m.sha256);assert.equal(member.toString('utf8').split(/\r?\n/)[m.lineNumber-1],m.line);
 }
 assert.deepEqual(cns.members.map(x=>x.line),['15-5067\tFFFA8','3-6574\t78D8']);
});
