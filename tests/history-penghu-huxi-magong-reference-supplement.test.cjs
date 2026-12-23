const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),V=require('../history-village-core.js');
const bytes=f=>fs.readFileSync(path.join(__dirname,'..',f)), read=f=>JSON.parse(bytes(f)),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const R=read('assets/village-geography.json'),P=read('reports/research-handoffs/20261223-penghu-huxi-magong-reference-supplement/proof.json'),D=P.geometry;delete R.penghuShiliReferenceSupplement;
test('Penghu historic supplement uses only existing dated shapes, exact whole rosters, and preserves all source votes',()=>{
 const old=read(D.old),later=read(D.source2012),extended=read(D.extended);assert.equal(sha(bytes(D.old)),D.oldSHA256);assert.equal(sha(bytes(D.source2012)),D.source2012SHA256);assert.equal(sha(bytes(D.extended)),D.extendedSHA256);
 assert.deepEqual(extended.slice(0,63),old);assert.equal(extended.length,93);
 for(const g of extended.slice(63)){const f=later.find(f=>f.id===g.id);assert.deepEqual(g,{...f,townOfficial:'馬公市'});assert.ok(!P.heldMagongNames.includes(g.nameOfficial))}
 let n=0,positive=0,gray=0;
 for(const [ds,x] of Object.entries(P.datasets)){
  const s=read('assets/village-elections/'+ds+'/10016.json');delete s.penghuShiliReferenceSupplement;const is2004=ds==='2004-president-regional',originalUnits=is2004?s.units.filter(u=>!u.pengChiayiOriginalEvidence):s.units;assert.equal(sha(JSON.stringify(originalUnits)),x.unitsSHA256);assert.equal(sha(JSON.stringify(s.candidates)),x.candidatesSHA256);assert.deepEqual(V.validate(s),[]);
  const prior={...s};delete prior.penghuHistoricReferenceSupplement;
  const before=V.shardGeometrySelection(R,prior),previous=V.shardReferenceMatches(prior,before.files.flatMap(read)),plan=V.shardGeometrySelection(R,s);
  assert.equal(plan.penghuHistoricReferenceSupplement,true);assert.equal(plan.date,'2011-01-01');assert.equal(plan.exactElectionDayBoundary,false);assert.deepEqual(plan.files,[D.extended]);
  const after=V.shardReferenceMatches(s,plan.files.flatMap(read));assert.equal(after.size-previous.size,x.mapCount+(is2004?22:0));for(const [id,g]of previous)assert.deepEqual(after.get(id),g);
  assert.deepEqual(Object.fromEntries([...after].filter(([id])=>!previous.has(id)).map(([id,g])=>[id,g.id])),s.penghuHistoricReferenceSupplement.unitCodes);
  const origLinks=Object.fromEntries(Object.entries(x.links).map(([id,r])=>[id,r[0]]));if(is2004){const additional=s.units.filter(u=>u.pengChiayiOriginalEvidence&&u.townOfficial==='湖西鄉');assert.equal(additional.length,22);assert.deepEqual(Object.fromEntries(Object.entries(s.penghuHistoricReferenceSupplement.unitCodes).filter(([id])=>!additional.some(u=>u.id===id))),origLinks);assert.ok(additional.every(u=>after.has(u.id)));}else assert.deepEqual(origLinks,s.penghuHistoricReferenceSupplement.unitCodes);
  for(const u of s.units.filter(u=>Object.hasOwn(s.penghuHistoricReferenceSupplement.unitCodes,u.id))){assert.ok(!P.heldMagongNames.includes(u.nameOfficial));if(u.statistics.valid_votes>0)positive++;else gray++;}
  n+=x.mapCount+(is2004?22:0);
 }
 assert.equal(n,1212);assert.equal(Object.keys(P.datasets).length,26);assert.equal(positive+gray,1212);
});
test('Penghu historic supplement refuses a moved ballot, changed original roster, changed map ID or registry source',()=>{
 const s=read('assets/village-elections/1992-legislative-regional/10016.json'),prior={...s};delete prior.penghuHistoricReferenceSupplement;const oldPlan=V.shardGeometrySelection(R,prior);
 for(const mutate of [x=>x.electionDate='1992-12-20',x=>x.ballot='plains',x=>x.units.find(u=>u.town==='湖西乡').nameOfficial='不明村',x=>x.penghuHistoricReferenceSupplement.unitCodes[Object.keys(x.penghuHistoricReferenceSupplement.unitCodes)[0]]='10016010002']){
  const t=structuredClone(s);mutate(t);assert.notEqual(V.shardGeometrySelection(R,t).penghuHistoricReferenceSupplement,true);
 }
 const registry=structuredClone(R);registry.penghuHistoricReferenceSupplement.extendedSHA256='0'.repeat(64);assert.deepEqual(V.shardGeometrySelection(registry,s),oldPlan);
});

