const test=require('node:test'),A=require('node:assert/strict'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),reg=require('../assets/village-geography.json');
const pack=require('../assets/taichung-1996-archive-reference.json'),old=require('../assets/reverse-split-references.json');
const shard=k=>require('../assets/village-elections/'+k.slice(0,-6)+'/'+k.slice(-5)+'.json');
test('Archived 1996 city shapes match only scoped named original units, keep all prior links and unsplit original groups',()=>{
 A.equal(pack.source.featureCount,224);A.equal(pack.source.uniqueNames,223);A.ok(pack.source.referenceOuterIoU>.97);A.ok(pack.source.wrongCRSOuterIoU<.83);
 let count=0,combined=0,total=0;
 for(const [k,spec] of Object.entries(pack.cases)){
  const s=shard(k),before=JSON.stringify(s);A.equal(C.shardGeometrySelection(reg,s).status,'boundary_pending');
  const ref=C.reconstructedReferences(s,pack);A.ok(R.reconcile(s).checks>0);A.equal(ref.single.size+ref.combined.size,spec.links.length);
  for(const [id] of old.cases[k].links)A.ok(ref.single.has(id)||ref.combined.has(id),'Prior reference lost '+id);
  for(const [id,code,town,name,type,key,level] of spec.links){
   const f=pack.geos[key];A.ok(f.printedName===name||f.acceptedNames?.includes(name));A.equal(f.printedTown,town);A.ok(!f.parts.some(k=>/TC85-ID-(149|150)$/.test(k)));
   if(level==='combined')A.equal(f.parts.length,name.split('、').length);
   A.ok((ref.single.get(id)||ref.combined.get(id)).archiveReference);
  }
  A.equal(JSON.stringify(s),before);count+=ref.single.size;combined+=ref.combined.size;total+=s.units.length;
 }
 A.deepEqual([Object.keys(pack.cases).length,count,combined,total],[10,1893,44,1947]);
 const k='1996-president-regional-10019',s=shard(k),p=structuredClone(pack);p.geos[p.cases[k].links[0][5]].printedTown='錯區';A.throws(()=>C.reconstructedReferences(s,p));
});
test('Generated audit prefers official archive to the later reconstruction while legal date remains unknown',()=>{
 const audit=require('../reports/village-completeness.json');let singles=0,combined=0,count=0;
 for(const d of audit.datasets)for(const c of d.counties)if(c.geometryVersion==='taichung-1996-official-archive'){
  const k=d.dataset+'-'+c.countyCode;A.equal(c.geometryStatus,'archived_reference');count++;
  const sm=c.towns.reduce((n,t)=>n+t.referenceMatched,0),gm=c.towns.flatMap(t=>t.combinedReferenceUnits||[]);
  A.equal(sm+gm.length,pack.cases[k].links.length);A.equal(c.towns.reduce((n,t)=>n+t.exactBoundaryCount,0),0);singles+=sm;combined+=gm.length;
 }
 A.deepEqual([count,singles,combined],[10,1893,44]);
});
