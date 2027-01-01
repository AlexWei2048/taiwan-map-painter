'use strict';
const A=require('node:assert/strict'),{test}=require('node:test'),fs=require('node:fs'),p=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const C=require('../history-village-core.js'),V=require('../scripts/village-evaluation.cjs'),R=require('../scripts/village-reconciliation.cjs');
const root=p.join(__dirname,'..'),proofFile='sources/history-expansion/research/2026-new-taipei-ris-cec-official-code-2070/evidence.json',dir=proofFile.slice(0,-'evidence.json'.length),bytes=f=>fs.readFileSync(p.join(root,f)),read=f=>JSON.parse(bytes(f)),P=read(proofFile),pack=x=>Buffer.from(JSON.stringify(x)+'\n'),blob=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const S=['registered_voters','ballots_cast','valid_votes','invalid_votes'],sorted=a=>a.slice().sort(),K=(t,n)=>t+'|'+n;
const expected={mayor:['45fd21cc965e239b48511ad46e3f29703641a732','a0752b30a0a78d42f5c9869a8584231987b56b2b',8184,3117,210],council:['01b5afb63b289fc7c61764a3d4dcd8b5850c76f6','de2f8432ccabd6113dfb5411740395ad97f73be1',28217,10426,495]};
const codeEvidence={kind:'official_ris_cec_election_period',proofFile,risMonths:['11509','11510','11511'],electionDate:'2026-11-28'};
const verifyPin=(f,r)=>{let b=bytes(f);A.equal(blob(b),r.gitBlob??r.blob);A.equal(b.length,r.bytes);A.equal(sha(b),r.sha256);return b};
const roster=new Map(),scope=new Map(),station=new Map(),towns=new Map(),ris={'11509':new Map(),'11510':new Map(),'11511':new Map()};
function setUnique(m,k,v){A.ok(!m.has(k),k);m.set(k,v)}
function addRawRosters(){
 A.equal(blob(bytes(P.risArchiveManifest.path)),P.risArchiveManifest.gitBlob);A.equal(P.risOriginalArchives.length,9);
 for(const r of P.risOriginalArchives){const a=bytes(r.archivePath),d=zlib.gunzipSync(a),m=r.name.slice(0,5);A.equal(a.length,r.archiveBytes);A.equal(blob(a),r.gitBlob);A.equal(sha(a),r.archiveSHA256);A.equal(d.length,r.rawBytes);A.equal(sha(d),r.rawSHA256);
  if(m==='11509')for(let l of d.toString('utf8').replace(/^\uFEFF/,'').split(/\r?\n/))if(l.startsWith('65000')){let a=l.split(',');setUnique(ris[m],a[0],a)}
  if(m!=='11509')for(let x of JSON.parse(d).responseData)if(x.district_code.startsWith('65000'))setUnique(ris[m],x.district_code,[x.statistic_yyymm,x.site_id,x.village]);
 }
 for(const v of Object.values(ris))A.equal(v.size,1039);
 const a=JSON.parse(verifyPin(dir+'cec-roster.json',P.cecSources['cec-roster.json'])),b=JSON.parse(verifyPin(dir+'cec-ordinary.json',P.cecSources['cec-ordinary.json']));
 for(const t of a.depts){setUnique(towns,t.deptCode,t.deptName);for(const v of t.lis)setUnique(roster,K(t.deptName,v.liName),'65000'+t.deptCode+v.liCode)}
 for(const t of b.depts)for(const v of t.lis){const k=K(towns.get(t.deptCode),v.liName),ids=[];A.equal(roster.get(k),'65000'+t.deptCode+v.liCode);for(const s of v.tboxs){A.equal(s.ScopeLiName,v.liName);ids.push(s.tboxNo);setUnique(station,s.tboxNo,k)}setUnique(scope,k,ids)}
 A.deepEqual([roster.size,scope.size,station.size],[1039,1039,2728]);
}
function csv(text){let [head,...body]=text.trim().split(/\r?\n/),keys=head.split(',');return body.map(line=>{let a=line.split(',');A.equal(a.length,keys.length);return Object.fromEntries(keys.map((k,i)=>[k,a[i]]))})}
function sourceReturns(b,q){
 for(let [path,r] of Object.entries(q.rawOriginalArchivePins))verifyPin(path,r);
 const folder='sources/history-expansion/research/2026-new-taipei-'+(b==='mayor'?'mayor':'council-regional')+'-precincts/',ev=read(folder+'evidence.json'),rows=new Map();
 for(let i=1;i<=13;i++)for(let r of csv(bytes(folder+'precincts-'+String(i).padStart(2,'0')+'.csv').toString('utf8'))){
  const nums=b==='mayor'?[1,2,3]:ev.districts[r.contest_id].ballot_order, v=b==='mayor'?nums.map(n=>Number(r['votes_'+n])):r.votes_in_ballot_order.split(';').map(Number);
  A.equal(v.length,nums.length);const ids=nums.map(n=>b==='mayor'?ev.candidate_id_by_number[n]:ev.districts[r.contest_id].candidates[n].id);
  setUnique(rows,r.station_code,{town:r.district_raw??r.town_raw,village:r.village_raw,contest:r.contest_id??null,votes:Object.fromEntries(ids.map((id,j)=>[id,v[j]])),stats:Object.fromEntries(S.map(k=>[k,Number(r[k])]))});
 }
 const w=read('sources/research/2026-new-taipei-wulai-precincts/wulai-2026-precinct-returns.json'),c=w.contests.find(x=>x.office===b&&x.ballot==='regional'),cid=b==='mayor'?null:'council:65000:'+String(c.council_district_number).padStart(2,'0');
 for(let r of c.precincts){const ids=Object.keys(r.candidate_votes).map(n=>[b==='mayor'?ev.candidate_id_by_number[n]:ev.districts[cid].candidates[n].id,r.candidate_votes[n]]);setUnique(rows,r.station_code,{town:w.town_official,village:r.source_reporting_label,contest:cid,votes:Object.fromEntries(ids),stats:Object.fromEntries(S.map(k=>[k,r[k]]))})}
 A.equal(rows.size,2728);A.equal([...rows.values()].reduce((n,r)=>n+Object.keys(r.votes).length,0),expected[b][2]);return rows;
}
function inverse(s,q){
 let v=structuredClone(s);
 if(Object.hasOwn(v,'file')){A.equal(v.file,q.path);delete v.file}
 A.equal(blob(pack(v)),q.newBlob);
 const m=new Map(q.acceptedRows.map(x=>[x[0],x])),holds=new Map(q.heldRows.map(x=>[x.id,x]));A.equal(m.size,1035);A.equal(holds.size,4);
 for(let u of v.units){
  const r=m.get(u.id);if(!r){A.ok(holds.has(u.id));A.equal(u.sourceCode,null);A.equal(u.sourceCodeStatus,'not_in_source_pending');A.equal(u.sourceCodeEvidence,undefined);continue}
  A.deepEqual([u.sourceCode,u.townOfficial,u.nameOfficial,u.stationIds,u.sourceGrain],[r[1],r[2],r[3],r[6],r[7]]);
  A.equal(u.sourceCodeStatus,'official_ris_election_period_corroborated');A.deepEqual(u.sourceCodeEvidence,codeEvidence);u.sourceCode=null;u.sourceCodeStatus='not_in_source_pending';delete u.sourceCodeEvidence;
 }
 A.equal(blob(pack(v)),q.oldBlob);return v
}
function scan(s,q){
 const issues=s.units.filter(u=>!u.sourceCode).map(u=>({county:u.county,town:u.town,unitId:u.id,name:u.name,sourceCode:null,unitType:u.unitType,fields:['official_village_code']}));
 const tasks=[...new Set(s.units.map(u=>u.townCode))].map(townCode=>({townCode,town:s.units.find(u=>u.townCode===townCode).town,fields:[]})),errors=[];
 const review=read('sources/villages/accepted-scope-reviews.json').scopes['2026-'+s.office+'-regional:65000'];
 const v=V.evaluate({...s,file:q.path},{issues},tasks,errors,review);return {v,issues,tasks,errors}
}
test('New Taipei contemporaneous RIS three-month roster and CEC ordinary original roster and all station scopes',()=>{addRawRosters()});
for(const b of ['mayor','council'])test('New Taipei '+b+' 1035 exact code-only rows, four holds, all original stations and all 1039 maps remain unchanged',()=>{
 const q=P.ballots[b],s=read(q.path),[oldHash,newHash,rawVoteCells,villageVotes,parentChecks]=expected[b];
 A.deepEqual([q.oldBlob,q.newBlob,q.ballotStationRows,q.ballotStationVoteCells,q.ballotStationStatisticsFields,q.villageVoteCells,q.villageStatisticsFields],[oldHash,newHash,2728,rawVoteCells,10912,villageVotes,4156]);A.equal(blob(bytes(q.path)),newHash);
 const old=inverse(s,q),wrapped=inverse({...s,file:q.path},q);A.deepEqual(old,wrapped);A.deepEqual(C.validate(old),[]);A.deepEqual(C.validate(s),[]);
 const originals=sourceReturns(b,q),m=new Map(q.acceptedRows.map(x=>[x[0],x])),used=new Set();
 for(const u of s.units){
  const k=K(u.townOfficial,u.nameOfficial),rs=u.stationIds.map(i=>{A.ok(!used.has(i));used.add(i);const r=originals.get(i);A.deepEqual([r.town,r.village,r.contest],[u.townOfficial,u.nameOfficial,u.contestId??null]);return r});
  const sum=keys=>Object.fromEntries(keys.map(k=>[k,0]));let stats=sum(S),votes=sum(u.votes.map(x=>x[0]));
  for(const r of rs){A.deepEqual(sorted(Object.keys(r.votes)),sorted(Object.keys(votes)));for(const k of S)stats[k]+=r.stats[k];for(const k of Object.keys(votes))votes[k]+=r.votes[k]}
  A.deepEqual(stats,u.statistics);A.deepEqual(votes,Object.fromEntries(u.votes));
  const r=m.get(u.id);if(!r){A.ok(q.heldRows.some(h=>h.id===u.id));continue}
  const code=roster.get(k);A.equal(code,r[1]);A.equal(code,'65000'+r[4]+r[5]);A.deepEqual([u.countyOfficial,u.countyCode,u.unitType,u.sourceCode,u.boundaryStatus,u.comparability,u.verification],['新北市','65000','village',code,'missing','unverified','source_and_parent_reconciled']);
  A.deepEqual(ris['11509'].get(code),[code,code.slice(0,8),u.nameOfficial]);for(let m of ['11510','11511'])A.deepEqual(ris[m].get(code),[m,'新北市'+u.townOfficial,u.nameOfficial]);
  A.deepEqual(sorted(scope.get(k)),sorted(u.stationIds));A.ok(u.stationIds.every(i=>station.get(i)===k));
 }
 A.equal(used.size,2728);A.equal(s.units.length,1039);A.equal(s.units.filter(u=>!u.sourceCode).length,4);
 const g=read('assets/village-geography.json'),plan=C.shardGeometrySelection(g,s);A.deepEqual(plan,C.shardGeometrySelection(g,old));A.deepEqual([plan.status,plan.date],['current_reference','2026-11-26']);
 const features=plan.files.flatMap(read).filter(f=>f.county===s.county),before=C.shardReferenceMatches(old,features),after=C.shardReferenceMatches(s,features);A.equal(before.size,1039);A.equal(after.size,1039);A.deepEqual(after,before);A.deepEqual(C.shardCombinedReferences(s,features),C.shardCombinedReferences(old,features));
 A.deepEqual(R.reconcile(old),{checks:parentChecks,issues:[]});A.deepEqual(R.reconcile({...s,file:q.path}),{checks:parentChecks,issues:[]});
 const x=scan(old,q),y=scan(s,q);A.deepEqual([x.v.missingCodes,y.v.missingCodes,x.tasks.length,y.tasks.length,x.v.matched,y.v.matched,x.errors.length,y.errors.length],[1039,4,29,29,1039,1039,0,0]);A.deepEqual(x.v.status,y.v.status);A.deepEqual(x.v.parentIssues,y.v.parentIssues);
 A.throws(()=>inverse({...s,file:q.path+'x'},q));A.throws(()=>inverse({...s,file:q.path,extra:'tampered'},q));
 for(let id of q.acceptedRows.filter(r=>r[2]==='瑞芳區'&&['濓新里','濓洞里'].includes(r[3])).map(r=>r[0]))for(let mutate of [u=>{u.sourceCode+='0'},u=>{u.sourceCode='6500012000'+(u.nameOfficial==='濓新里'?'27':'28')},u=>{u.sourceCodeEvidence.proofFile+='x'},u=>{u.stationIds.push('9999')},u=>{u.votes[0][1]++},u=>{u.statistics.valid_votes++},u=>{u.nameOfficial='濂新里'}]){let z=structuredClone(s);mutate(z.units.find(u=>u.id===id));const m=C.shardReferenceMatches(z,features);A.equal(m.has(id),false);A.equal(m.size,1038);A.throws(()=>inverse(z,q))}
});
