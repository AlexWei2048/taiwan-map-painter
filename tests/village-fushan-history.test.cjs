'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../history-village-core.js'),registry=require('../assets/village-geography.json');
const proof=require('../reports/research-handoffs/20261214-fushan-geography-acceptance.json');
const id='kaohsiung-zuoying-2026-07-01-fushan-split';
test('Fushan split warning matches exact 2024 and 2026 source town keys, without vote allocation',()=>{
 const e=registry.administrativeEvents.filter(x=>x.id===id);
 assert.equal(e.length,1);assert.equal(e[0].effectiveFrom,'2026-07-01');
 assert.deepEqual(e[0].changes,[['左营区',['福山里'],['福山里','福荣里','福华里','福爱里']]]);
 assert.equal(e[0].geometryStatus,'not_certified');assert.equal(proof.disposition.voteTransfersAllowed,false);
 let n=0,matched=[];
 for(const d of ['2024-president','2026-mayor','2026-council']){
  const rows=require('../assets/village-elections/'+d+'-regional/64000.json').units;
  const expected=proof.confirmedExistingUnits.filter(x=>x.dataset===d);
  for(const p of expected){
   const u=rows.find(x=>x.id===p.unitId);assert.ok(u,p.unitId);assert.equal(u.nameOfficial,p.village);
   assert.equal(u.townOfficial,'左營區');assert.equal(u.boundaryStatus,'missing');assert.equal(u.comparability,'unverified');
   assert.ok(C.divisionChanges(registry,u).some(x=>x.id===id));
   for(const bad of [{townCode:'wrong'},{county:'其他县'},{town:'其他区'},{name:'福槟里'},{unitType:'combined'}])
    assert.ok(!C.divisionChanges(registry,{...u,...bad}).some(x=>x.id===id));
   assert.equal(u.statistics.valid_votes,u.votes.reduce((s,x)=>s+x[1],0));n++;matched.push(u.id);
  }
  assert.deepEqual(rows.filter(u=>C.divisionChanges(registry,u).some(e=>e.id===id)).map(u=>u.id).sort(),expected.map(p=>p.unitId).sort());
 }
 assert.equal(n,9);assert.equal(new Set(matched).size,9);
 assert.equal(C.comparable({id:matched[0],year:2024},{id:matched[1],year:2026},registry.relations),false);
});
