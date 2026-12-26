const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),reg=require('../assets/village-geography.json'),proof=require('../reports/research-handoffs/20261226-2009-chiayi-pre2010-vector-reference/proof.json'),graph=require('../assets/by-election-village-reference/chiayi-pre201002/10020.json'),raster=require('../assets/chiayi-pre2010-reference.json');
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'..',p))).digest('hex');
test('2009 two Chiayi original ballots independently match 106 unchanged pre-reorganization vectors, preserving raw votes and four omitted rows',()=>{
 A.equal(hash('reports/research-handoffs/20261226-2009-chiayi-pre2010-vector-reference/proof.json'),'924149112033a28062bc842e9a8d065a15cac77ae55175bf9ab8715923b5ef73');A.equal(hash(proof.geometry.file),proof.geometry.sha256);A.equal(hash(proof.geometry.oldRaster),proof.geometry.oldRasterSHA256);A.equal(hash(proof.geometry.previous2008Proof),proof.geometry.previous2008ProofSHA256);
 A.equal(proof.closedResearchPR.number,338);A.equal(proof.exactElectionDayBoundary,false);A.equal(graph.length,106);A.equal(proof.geometry.validatedBBoxPairs,359);A.equal(proof.geometry.positiveOverlapPairs,0);
 let links=0,prior=0,cells=0,stats=0,units=0,hold=0;
 for(const [k,q] of Object.entries(proof.shards)){
  const s=require('../assets/village-elections/2009-'+k+'/10020.json'),old=JSON.stringify(s),plan=C.shardGeometrySelection(reg,s),m=C.shardReferenceMatches(s,graph),r=R.reconcile(s);
  A.deepEqual(C.validate(s),[]);A.deepEqual(r.issues,[]);A.equal(plan.version,'chiayi-pre201002-2009-stable-roster');A.equal(plan.status,'historical_reference');A.equal(plan.exactElectionDayBoundary,false);A.equal(plan.date,'2006-03-11');A.equal(plan.sha256,proof.geometry.sha256);A.deepEqual(plan.files,[proof.geometry.file]);A.equal(s.mapRenderable,false);A.equal(s.boundaryVersion,null);A.equal(m.size,106);A.equal(C.shardCombinedReferences(s,graph).size,0);A.equal(q.originalUnits,s.units.length);
  const previous=C.reconstructedReferences(s,raster);A.equal(previous.single.size,52);A.deepEqual([...m].map(([id,x])=>[id,x.id]),q.rows.map(v=>[v.id,v.mapId]));
  for(const v of q.rows){const u=s.units.find(x=>x.id===v.id),x=m.get(v.id);for(const k of ['id','nameOfficial','townCode','townOfficial','originalReportingKey','archiveReportingKey','districtCode','contestId'])A.equal(u[k],v[k]);A.equal(x.nameOfficial,u.nameOfficial);A.equal(x.townId,u.townCode);A.equal(u.sourceCode,null);A.equal(u.boundaryStatus,'missing');A.deepEqual(u.votes,v.votes);A.deepEqual(u.statistics,v.statistics);A.deepEqual(x,graph.find(f=>f.id===v.mapId));A.equal(previous.single.has(v.id),v.priorRaster);A.ok(u.statistics.valid_votes>0);if(v.priorRaster){A.equal(previous.single.get(v.id).name,u.name);A.ok(previous.single.get(v.id).boundaryApproximate);}cells+=u.votes.length;stats+=Object.keys(u.statistics).length;}
  A.equal(q.held.length,2);for(const v of q.held){const u=s.units.find(x=>x.id===v.id);A.equal(m.has(v.id),false);A.deepEqual(u.votes,v.votes);A.deepEqual(u.statistics,v.statistics);A.ok(['建國里','大業里'].includes(v.nameOfficial));hold++;}A.equal(JSON.stringify(s),old);
  const bad=structuredClone(s);bad.chiayi2009HistoricalReferenceSupplement.unitCodes[q.rows[0].id]='10020010012';A.equal(C.shardGeometrySelection(reg,bad).status,'boundary_pending');A.equal(C.shardReferenceMatches(bad,graph).size,0);A.ok(R.reconcile(bad).issues.some(x=>x.field==='chiayi_2009_historical_reference_scope'));
  A.equal(C.shardGeometrySelection(reg,{...s,electionDate:'2010-11-27'}).status,'boundary_pending');A.equal(C.shardGeometrySelection({...reg,chiayi2009HistoricalReferenceSupplement:undefined},s).status,'boundary_pending');A.equal(C.shardReferenceMatches(s,graph.slice(1)).size,0);
  const badName=structuredClone(graph);badName[0].nameOfficial='错误';A.equal(C.shardReferenceMatches(s,badName).size,0);
  const tamper=structuredClone(s);tamper.units.find(u=>u.id===q.rows[0].id).votes[0][1]++;A.ok(R.reconcile(tamper).issues.some(x=>x.field==='chiayi_2009_historical_reference_scope'));
  units+=s.units.length;links+=m.size;prior+=q.oldRasterLinks;
 }
 A.deepEqual([units,links,prior,links-prior,cells,stats,hold],[216,212,104,108,1910,848,4]);
});
test('Closed PR #456 evidence already in actual 1991 Matsu runtime: 5 single and 5 whole groups; three unresolved stay held',()=>{
 const q=proof.closedReview.matsu456,s=require('../'+q.officialShard),original=require('../'+q.originalEvidence),plan=C.shardGeometrySelection(reg,s),f=plan.files.flatMap(x=>require('../'+x)),m=C.shardReferenceMatches(s,f),g=C.shardCombinedReferences(s,f);
 A.equal(original.researchPR,456);A.equal(original.rawStationRows.length,13);A.equal(original.source.sha256,q.originalSourcePDFSHA256);A.equal(q.release,1001);A.deepEqual(plan,q.runtimePlan);A.equal(hash(plan.files[0]),plan.sha256);A.equal(plan.exactElectionDayBoundary,false);
 A.equal(s.units.length,13);A.equal(m.size,5);A.equal(g.size,5);A.deepEqual(s.units.filter(u=>!m.has(u.id)&&!g.has(u.id)).map(u=>u.nameOfficial),q.held);for(const [id,x] of g)A.ok(x.memberIds?.length>=2&&!m.has(id));A.equal(q.newLinks,0);
});
test('2009 precise cache scope does not change 2008 or other ballot shard versions',()=>{
 const ui=fs.readFileSync(path.join(__dirname,'../history-villages.js'),'utf8'),loader=fs.readFileSync(path.join(__dirname,'../history-loader.js'),'utf8');
 A.ok(ui.includes('["assets/village-elections/2009-mayor-regional/10020.json","assets/village-elections/2009-council-regional/10020.json"].includes(entry.file)?\'?v=20261226-chiayi2009-old106-v1\''));
 A.ok(ui.includes('["assets/village-elections/2008-president-regional/10020.json","assets/village-elections/2008-legislative-regional/10020.json","assets/village-elections/2008-legislative-party/10020.json"].includes(entry.file)?\'?v=20261226-chiayi2008-old106-v1\''));
 A.ok(loader.includes('-chiayi2008-old106-v1-chiayi2009-old106-v1'));for(const h of ['index.html','map-v60.html'])A.ok(fs.readFileSync(path.join(__dirname,'..',h),'utf8').includes('-chiayi2008-old106-v1-chiayi2009-old106-v1'));
});
