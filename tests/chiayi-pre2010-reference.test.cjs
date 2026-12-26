const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),pack=require('../assets/chiayi-pre2010-reference.json'),reg=require('../assets/village-geography.json');
const shard=k=>require('../assets/village-elections/'+k.slice(0,-6)+'/'+k.slice(-5)+'.json');
test('Printed pre-reorganization Chiayi map is an explicitly dated partial reference, not legal boundary',()=>{
 A.equal(pack.source.figure,'2.2');A.equal(pack.source.page,15);A.ok(pack.source.outerIoU>.99);A.ok(pack.source.normalizedPixelRMSE<1.1);
 A.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'..',pack.source.registrationReference))).digest('hex'),pack.source.registrationReferenceSHA256);
 A.equal(Object.keys(pack.geos).length,52);let count=0;
 for(const [k,spec] of Object.entries(pack.cases)){
  const s=shard(k),old=JSON.stringify(s);if(s.year===2008){A.equal(C.shardGeometrySelection(reg,s).version,'chiayi-pre201002-2008-stable-roster');A.equal(C.shardGeometrySelection({...reg,chiayi2008HistoricalReferenceSupplement:undefined},s).status,'boundary_pending');}else{A.equal(C.shardGeometrySelection(reg,s).version,'chiayi-pre201002-2009-stable-roster');A.equal(C.shardGeometrySelection({...reg,chiayi2009HistoricalReferenceSupplement:undefined},s).status,'boundary_pending');}
  const {single,combined}=C.reconstructedReferences(s,pack);A.equal(single.size,52);A.equal(combined.size,0);A.ok(R.reconcile(s).checks>0);
  for(const [id,code,town,name,type,key,level] of spec.links){A.equal(pack.geos[key].printedName,name);A.ok(single.get(id).boundaryApproximate);A.equal(level,'village');A.equal(type,'village');A.ok(key.startsWith(code+':TREIF-fig2.2-component-'));}
  A.equal(JSON.stringify(s),old);count+=single.size;
 }
 A.equal(count,260);
 const k='2009-mayor-regional-10020',s=shard(k),p=structuredClone(pack);p.geos[p.cases[k].links[0][5]].printedName='错误里';A.throws(()=>C.reconstructedReferences(s,p));
 A.equal(C.reconstructedReferences(shard('2008-legislative-plains-10020'),pack),null);
});
test('Five upgraded Chiayi historical vector maps appear in regenerated audit; old raster remains archive only and exact legal boundaries stay missing',()=>{
 const a=require('../reports/village-completeness.json');let vector=0,raster=0;
 for(const d of a.datasets)for(const c of d.counties){
  if(c.geometryVersion==='chiayi-pre2010-raster')raster++;
  if(!['chiayi-pre201002-2008-stable-roster','chiayi-pre201002-2009-stable-roster'].includes(c.geometryVersion))continue;
  A.equal(c.countyCode,'10020');A.equal(c.geometryStatus,'historical_reference');A.equal(c.geometryDate,'2006-03-11');A.equal(c.towns.reduce((n,t)=>n+t.referenceMatched,0),106);A.equal(c.towns.reduce((n,t)=>n+t.exactBoundaryCount,0),0);vector++;
 }
 A.equal(vector,5);A.equal(raster,0);
});
test('2008 Chiayi party returns match the same-day district roster and printed shapes only',()=>{
 const s=shard('2008-legislative-party-10020'),regional=shard('2008-legislative-regional-10020');
 A.deepEqual(C.validate(s),[]);A.deepEqual(R.reconcile(s).issues,[]);
 A.equal(s.electionDate,regional.electionDate);
 const index=new Map(regional.units.map(u=>[u.id,u])),{single}=C.reconstructedReferences(s,pack);
 const original=C.reconstructedReferences(regional,pack).single;
 for(const u of s.units){
  const v=index.get(u.id.replace(':00:',':01:'));
  for(const k of ['townCode','townOfficial','nameOfficial','unitType','originalReportingCode'])A.equal(u[k],v[k]);
  A.equal(single.get(u.id)?.d,original.get(v.id)?.d);
  if(u.nameOfficial.includes('各里'))A.ok(!single.has(u.id));
 }
 const bad=structuredClone(s);
 bad.units.find(u=>single.has(u.id)).nameOfficial='错误';
 A.throws(()=>C.reconstructedReferences(bad,pack));
});
