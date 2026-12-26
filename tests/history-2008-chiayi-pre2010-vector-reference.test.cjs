const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const oldPartial=require('../assets/village-history/partial-10020.json');
const C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),reg=require('../assets/village-geography.json'),proof=require('../reports/research-handoffs/20261226-2008-chiayi-pre2010-vector-reference/proof.json'),graph=require('../assets/by-election-village-reference/chiayi-pre201002/10020.json'),raster=require('../assets/chiayi-pre2010-reference.json');
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'..',p))).digest('hex');
test('2008 Chiayi three original ballots independently match 106 pre-reorganization vectors without changing ballots',()=>{
 A.equal(hash('reports/research-handoffs/20261226-2008-chiayi-pre2010-vector-reference/proof.json'),'5f2af707f3e753a621ac7ddd1a94f46589b37dcdabaf1f7329943e63921c9fe9');A.equal(hash(proof.geometry.file),proof.geometry.sha256);A.equal(hash(proof.geometry.oldRaster),proof.geometry.oldRasterSHA256);
 A.equal(proof.closedResearchPR.number,338);A.equal(proof.closedResearchPR.closedAt,'2026-12-25T07:26:02Z');A.equal(proof.exactElectionDayBoundary,false);A.equal(graph.length,106);A.equal(proof.geometry.validatedBBoxPairs,359);A.equal(proof.geometry.positiveOverlapPairs,0);
 let links=0,prior=0,cells=0,stats=0,units=0;
 for(const [k,q] of Object.entries(proof.shards)){
  const s=require('../assets/village-elections/2008-'+k+'/10020.json'),old=JSON.stringify(s),plan=C.shardGeometrySelection(reg,s),m=C.shardReferenceMatches(s,graph),r=R.reconcile(s);
  A.deepEqual(C.validate(s),[]);A.deepEqual(r.issues,[]);A.equal(plan.version,'chiayi-pre201002-2008-stable-roster');A.equal(plan.status,'historical_reference');A.equal(plan.exactElectionDayBoundary,false);A.equal(plan.date,'2006-03-11');A.equal(plan.sha256,proof.geometry.sha256);A.deepEqual(plan.files,[proof.geometry.file]);A.equal(s.mapRenderable,false);A.equal(s.boundaryVersion,null);A.equal(m.size,106);A.equal(C.shardCombinedReferences(s,graph).size,0);A.equal(q.originalUnits,s.units.length);
  const previous=C.reconstructedReferences(s,raster);A.equal(previous?.single.size||0,q.oldRasterLinks);
  A.deepEqual([...m].map(([id,x])=>[id,x.id]),q.rows.map(v=>[v.id,v.mapId]));
  for(const v of q.rows){const u=s.units.find(x=>x.id===v.id),x=m.get(v.id);A.equal(u.originalReportingKey,v.id);A.equal(u.nameOfficial,v.nameOfficial);A.equal(u.townCode,v.townCode);A.equal(u.townOfficial,v.townOfficial);A.equal(x.nameOfficial,u.nameOfficial);A.equal(x.townId,u.townCode);A.equal(u.sourceCode,null);A.equal(u.boundaryStatus,'missing');A.deepEqual(u.votes,v.votes);A.deepEqual(u.statistics,v.statistics);A.deepEqual(x,graph.find(f=>f.id===v.mapId));A.equal(previous?.single.has(v.id)||false,v.priorRaster);if(v.priorRaster){A.equal(previous.single.get(v.id).name,u.name);A.ok(previous.single.get(v.id).boundaryApproximate);}
   if(u.statistics.valid_votes===0)A.equal(C.result(u,s.candidates).leaders.length,0);cells+=u.votes.length;stats+=Object.keys(u.statistics).length;}
  A.equal(q.held.length,k==='president-regional'?2:4);for(const v of q.held){const u=s.units.find(x=>x.id===v.id);A.equal(m.has(v.id),false);A.deepEqual(u.votes,v.votes);A.deepEqual(u.statistics,v.statistics);A.ok(['建國里','大業里','東區各里原住民','西區各里原住民'].includes(v.nameOfficial));}A.equal(JSON.stringify(s),old);
  const bad=structuredClone(s);bad.chiayi2008HistoricalReferenceSupplement.unitCodes[q.rows[0].id]='10020010012';A.equal(C.shardGeometrySelection(reg,bad).status,'boundary_pending');A.equal(C.shardReferenceMatches(bad,graph).size,0);A.ok(R.reconcile(bad).issues.some(x=>x.field==='chiayi_2008_historical_reference_scope'));
  A.equal(C.shardGeometrySelection(reg,{...s,electionDate:'2009-12-05'}).status,'boundary_pending');A.equal(C.shardGeometrySelection({...reg,chiayi2008HistoricalReferenceSupplement:undefined},s).status,'boundary_pending');A.equal(C.shardReferenceMatches(s,graph.slice(1)).size,0);
  const badName=structuredClone(graph);badName[0].nameOfficial='错误';A.equal(C.shardReferenceMatches(s,badName).size,0);
  const tamper=structuredClone(s);tamper.units.find(u=>u.id===q.rows[0].id).votes[0][1]++;A.ok(R.reconcile(tamper).issues.some(x=>x.field==='chiayi_2008_historical_reference_scope'));
  units+=s.units.length;links+=m.size;prior+=q.oldRasterLinks;
 }
 A.deepEqual([units,links,prior,links-prior,cells,stats],[328,318,156,162,1908,1272]);
});
test('2008 Chiayi plains and mountain keep original two whole-district colors each, with 108 placeholder zeros each never mapped',()=>{
 for(const [k,q] of Object.entries(proof.heldBallots)){
 const s=require('../assets/village-elections/2008-'+k+'/10020.json'),plan=C.shardGeometrySelection(reg,s),supp=C.supplementalPlan(s),m=C.supplementalMatches(s,oldPartial),r=R.reconcile(s);A.equal(plan.status,'boundary_pending');A.equal(supp.version,'partial-historical-10020');A.equal(supp.exactElectionDayBoundary,false);A.equal(hash(q.oldGeometry),q.oldGeometrySHA256);A.equal(m.single.size,0);A.equal(m.combined.size,2);A.deepEqual(r.issues,[]);A.equal(s.units.length,110);A.equal(s.chiayi2008HistoricalReferenceSupplement,undefined);
 const groups=new Set(q.formalDistrictGroups.map(x=>x.id));const zero=s.units.filter(x=>!groups.has(x.id));A.equal(zero.length,108);A.ok(zero.every(x=>x.votes.every(([,v])=>v===0)&&Object.values(x.statistics).every(n=>n===0)&&!m.single.has(x.id)&&!m.combined.has(x.id)));
 for(const v of q.formalDistrictGroups){const u=s.units.find(x=>x.id===v.id),f=m.combined.get(v.id);A.deepEqual(u.votes,v.votes);A.deepEqual(u.statistics,v.statistics);A.ok(f?.memberIds.length>0);A.equal(f.reportingLevel,'town');}
 }
});
test('2008 Chiayi dates and cached shards are exact; old 2006 vector and the historical 2009 raster evidence remain unchanged',()=>{
 const ui=fs.readFileSync(path.join(__dirname,'../history-villages.js'),'utf8'),loader=fs.readFileSync(path.join(__dirname,'../history-loader.js'),'utf8');
 A.ok(ui.includes('assets/village-elections/2008-president-regional/10020.json'));A.ok(ui.includes("'?v=20261226-chiayi2008-old106-v1'"));A.ok(loader.includes('-kaohsiung2008-office164-v1-chiayi2008-old106-v1-chiayi2009-old106-v1-matsu1991-topology3-v1-fuxing2008-scope22-v1-taidong-taixi2008-glyph-v1-kaohsiung2018-unlisted150-v1-taoyuan2018-unlisted44-v1-miaoli-taidong2020-stable14-v1-penghu2018-xiyu9-v1-namasia2012-town-code-v1-nantou2020-stable18-v1'));
 for(const h of ['index.html','map-v60.html'])A.ok(fs.readFileSync(path.join(__dirname,'..',h),'utf8').includes('-kaohsiung2008-office164-v1-chiayi2008-old106-v1-chiayi2009-old106-v1-matsu1991-topology3-v1-fuxing2008-scope22-v1-taidong-taixi2008-glyph-v1-kaohsiung2018-unlisted150-v1-taoyuan2018-unlisted44-v1-miaoli-taidong2020-stable14-v1-penghu2018-xiyu9-v1-namasia2012-town-code-v1-nantou2020-stable18-v1'));
 for(const k of ['2009-mayor-regional','2009-council-regional']){const s=require('../assets/village-elections/'+k+'/10020.json');A.equal(C.shardGeometrySelection(reg,s).version,'chiayi-pre201002-2009-stable-roster');A.equal(C.shardGeometrySelection({...reg,chiayi2009HistoricalReferenceSupplement:undefined},s).status,'boundary_pending');A.equal(C.reconstructedReferences(s,raster).single.size,52);}
});
