const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs');
const S=require('../reports/research-handoffs/20261223-2016-native-direct/scope.json');
const newProof=require('../reports/research-handoffs/20261225-indigenous2016-kaohsiung-changhua-groups/proof.json');
const supplement=require('../reports/research-handoffs/20261225-kaohsiung2016-union-resolution/proof.json');
const newExtra=require('../reports/research-handoffs/20261225-indigenous2016-chiayi-hsinchu-tainan-groups/proof.json');
const newPenghu=require('../reports/research-handoffs/20261225-penghu2016-indigenous-whole-groups/proof.json');
const G=require('../assets/village-geography.json');
for(const [key,p] of Object.entries(S.scopes))test(key+' official direct original + parent and map',()=>{
 const s=JSON.parse(fs.readFileSync(p.file));assert.deepEqual(C.validate(s),[]);
 const r=R.reconcile(s);assert.deepEqual(r.issues,[]);assert.ok(r.checks>0);
 assert.equal(s.units.length,p.units);assert.equal(s.units.reduce((n,u)=>n+u.votes.length,0),p.votes);
 const plan=C.shardGeometrySelection(G,s);
 if(p.mapReferences||p.combinedMapReferences){
  assert.equal(plan.status,'historical_reference');assert.equal(plan.exactElectionDayBoundary,false);
  const features=JSON.parse(fs.readFileSync(plan.files[0]));
  const m=C.shardReferenceMatches(s,features),b=C.shardCombinedReferences(s,features),added=supplement.cases[key]||[];
  assert.equal(m.size,p.mapReferences);assert.equal(b.size,(newPenghu.cases[key]?(p.combinedMapReferences||0)+newPenghu.cases[key].length:newExtra.cases[key]?.length??newProof.cases[key]?.length??(p.combinedMapReferences||0))+added.length);
  if(added.length){assert.equal(m.size,332);assert.equal(newProof.cases[key].length,52);assert.equal(added.length,3);for(const row of [...newProof.cases[key],...added]){const u=s.units.find(x=>x.id===row.id);assert.ok(b.get(row.id)?.wholeGroupOnly);assert.deepEqual(u.votes,row.votes);assert.deepEqual(u.statistics,row.statistics);}}
 }
 const mutated=structuredClone(s);mutated.units[0].originalReportingKey='fake';assert.ok(R.reconcile(mutated).issues.some(x=>x.field==='cec2016_direct_original_row'));
});
