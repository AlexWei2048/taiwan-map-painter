'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),H=require('node:crypto'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),E=require('../scripts/village-evaluation.cjs');
const read=p=>JSON.parse(fs.readFileSync(p)),hash=b=>H.createHash('sha256').update(b).digest('hex'),byte=p=>fs.readFileSync(p),proofFile='reports/research-handoffs/20261228-2005-miaoli-changhua-council-stable61/proof.json',P=read(proofFile),g=read('assets/village-geography.json');
test('61 historical council maps preserve every prior match and all original township/candidate totals',()=>{
 a.equal(hash(byte(proofFile)),'6f41863cd140b562db64dcd79c71fcc3228e116748c1fb341ab3d1f142b51de9');a.equal(P.exactElectionDayBoundary,false);a.equal(P.rawRIS.length,9);a.equal(hash(byte(P.sourceProof)),P.sourceProofSHA256);let total=0;
 for(const [cc,q] of Object.entries(P.counties)){
  const s=read(q.shard),old={...s};delete old.miaoliChanghua2005CouncilReference;
  a.equal(hash(JSON.stringify(old)+'\n'),q.shardSHA256);a.deepEqual(q.oldFiles.map(f=>hash(byte(f))),q.oldSHA256s);a.equal(hash(byte(q.newFile)),q.newSHA256);a.equal(hash(byte(q.prior2008Map)),q.prior2008MapSHA256);a.equal(hash(byte(q.prior2008Shard)),q.prior2008ShardSHA256);a.equal(q.maxIntersectionArea,0);
  const po=V.shardGeometrySelection(g,old),pn=V.shardGeometrySelection(g,s),fo=po.files.flatMap(read),fn=pn.files.flatMap(read),mo=V.shardReferenceMatches(old,fo),mn=V.shardReferenceMatches(s,fn),bo=V.shardCombinedReferences(old,fo),bn=V.shardCombinedReferences(s,fn),lo=V.displayLocations(old,po,fo,mo,bo,g),ln=V.displayLocations(s,pn,fn,mn,bn,g);
  a.deepEqual(pn,{...po,files:[...po.files,q.newFile],mc2005CouncilReferenceSHA256:q.newSHA256});a.equal(pn.exactElectionDayBoundary,false);
  a.deepEqual([mo.size,bo.size,lo.size],[q.oldRuntime.matched,q.oldRuntime.groups,q.oldRuntime.locations]);a.deepEqual([mn.size,bn.size,ln.size],[q.newRuntimeExpected.matched,q.newRuntimeExpected.groups,q.newRuntimeExpected.locations]);a.deepEqual([...mn].filter(([id])=>mo.has(id)),[...mo]);a.deepEqual([...bn],[...bo]);a.deepEqual([...ln],[...lo]);
  a.deepEqual(V.validate(s),[]);a.deepEqual(R.reconcile(s),R.reconcile(old));a.deepEqual(R.reconcile(s).issues,[]);a.deepEqual(R.reconcile({...s,file:q.shard}),R.reconcile(old));
  const errors=[],result=E.evaluate({...s,file:q.shard},{issues:[]},[],errors);a.deepEqual(errors,[]);a.equal(result.exactBoundaries,0);
  const town=s.units.filter(u=>u.townCode===q.townCode);a.equal(town.length,q.originalTownRows);a.equal(town.reduce((n,u)=>n+u.votes.length,0),q.originalTownVotes);a.equal(town.length*4,q.originalTownStatistics);a.deepEqual(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>town.reduce((n,u)=>n+u.statistics[k],0)),q.parentStats);for(const [no,v] of Object.entries(q.parentVotes))a.equal(town.reduce((n,u)=>n+(u.votes.find(([id])=>Number(id.split(':').at(-1))===Number(no))?.[1]||0),0),v);
  const src=read(q.prior2008Map),d=read(q.prior2008Shard),newShapes=read(q.newFile);a.equal(newShapes.length,Object.keys(q.rows).length);
  for(const [id,z] of Object.entries(q.rows)){const u=s.units.find(v=>v.id===id),x=mn.get(id),raw=newShapes.find(v=>v.id===z.mapId);a.deepEqual(u,z.unit);a.equal(q.risRoster[z.risCode],u.nameOfficial);a.equal(d.historicalReferenceScope.unitCodes[z.prior2008Unit],z.mapId);a.deepEqual(src.find(v=>v.id===z.mapId),raw);a.equal(x.id,z.mapId);a.equal(x.sourceReportingKey,u.originalReportingKey);a.equal(x.nameOfficial,u.nameOfficial);a.equal(x.exactElectionDayBoundary,false);a.equal(u.sourceCode,null);a.equal(u.boundaryStatus,'missing');a.ok(!mo.has(id)&&!lo.has(id));total++;}
  const id=Object.keys(q.rows)[0],bad=structuredClone(s);bad.units.find(u=>u.id===id).votes[0][1]++;a.deepEqual(V.shardGeometrySelection(g,bad),po);a.deepEqual([...V.shardReferenceMatches(bad,fn)],[...mo]);a.equal(R.reconcile(bad).issues[0].field,'mc2005_council_reference');const badshape=structuredClone(fn);badshape.at(-1).d+='Z';a.deepEqual([...V.shardReferenceMatches(s,badshape)],[...mo]);a.equal(R.reconcile({...s,file:'wrong.json'}).issues[0].field,'mc2005_council_reference');}
 a.equal(total,61);a.match(P.heldToufen,/29.*31/);
});

test('all five Miaoli/Changhua 2005 council shards retain production evaluation; older indigenous evidence replays exact original regional bytes',()=>{
 const path=require('node:path'),reviews=read('sources/villages/accepted-scope-reviews.json').scopes;
 const cases=[['regional','10005',256,3381,167,277,0,17],['regional','10007',588,6919,482,385,0,26],['plains','10005',42,84,11,10,8,3],['plains','10007',281,1405,136,55,44,11],['mountain','10005',35,70,8,8,4,2]];
 for(const [ballot,cc,units,cells,matched,checks,pending,townCount] of cases){
  const file='assets/village-elections/2005-council-'+ballot+'/'+cc+'.json',s=read(file),plan=V.shardGeometrySelection(g,s),features=plan.files.flatMap(read).filter(f=>f.county===s.county),matches=V.shardReferenceMatches(s,features),combined=V.shardCombinedReferences(s,features);
  a.deepEqual(V.validate(s),[]);a.equal(plan.exactElectionDayBoundary,false);a.equal(combined.size,0);a.equal(matches.size,matched);
  const issues=s.units.flatMap(u=>[...(!u.sourceCode?[{county:s.county,town:u.town,unitId:u.id,name:u.name,fields:['official_village_code']}]:[]),...(!matches.has(u.id)?[{county:s.county,town:u.town,unitId:u.id,name:u.name,fields:['reference_geometry_match']}]:[])]);
  const errors=[],tasks=[...new Set(s.units.map(u=>u.townCode))].map(townCode=>({townCode,town:s.units.find(u=>u.townCode===townCode).town,fields:[]}));
  const result=E.evaluate({...s,file},{issues},tasks,errors,reviews['2005-council-'+ballot+':'+cc]);
  a.deepEqual(errors,[]);a.deepEqual([result.units,result.cells,result.checks,result.parentIssues.length,tasks.length,result.exactBoundaries,result.state],[units,cells,checks,pending,townCount,0,'partial']);a.ok(result.parentIssues.every(x=>x.state==='unknown'));a.equal(result.date,'2005-12-03');a.equal(result.countyCode,cc);
 }
 // The historical indigenous cross-check still pins the *old* regional bytes.
 // Independently manipulate a read of that exact physical source, never the old
 // plains shard or its evidence. No arbitrary current source may pass.
 const source=path.resolve('assets/village-elections/2005-council-regional/10005.json'),ind=read('assets/village-elections/2005-council-plains/10005.json'),original=byte(source),real=fs.readFileSync,mod=require.resolve('../scripts/village-reconciliation.cjs');
 for(const mutate of [
  d=>{d.units[0].votes[0][1]++},
  d=>{d.miaoliChanghua2005CouncilReference.proofSHA256='0'.repeat(64)},
  d=>{d.countyCode='10007'}
 ]){
  const data=JSON.parse(original);mutate(data);
  delete require.cache[mod];const fresh=require(mod);
  fs.readFileSync=function(p,...args){if(path.resolve(String(p))===source)return Buffer.from(JSON.stringify(data)+'\n');return real.call(fs,p,...args)};
  try{a.throws(()=>fresh.reconcile({...ind,file:'assets/village-elections/2005-council-plains/10005.json'}),/2005 same-day source digest/)}finally{fs.readFileSync=real;delete require.cache[mod]}
 }
});
