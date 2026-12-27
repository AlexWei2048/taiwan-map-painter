const assert=require('node:assert/strict'),base=require('./original.js'),core=require('./history-village-core.js'),proof=require('./proof.json'),registry=require('./assets/village-geography.json');
for(const t of proof.towns){
 const s=require('./'+t.file),before=JSON.stringify(s);
 function compare(c){
  const plan=c.shardGeometrySelection(registry,s);
  assert.equal(plan.status,'historical_reference');assert.equal(plan.exactElectionDayBoundary,false);
  const f=c.usableVillageFeatures(s,plan.files.flatMap(p=>require('./'+p)));
  const m=c.shardReferenceMatches(s,f),b=c.shardCombinedReferences(s,f),d=c.displayLocations(s,plan,f,m,b,registry);
  return {m,b,d,f};
 }
 const x=compare(base),y=compare(core);
 assert.deepEqual(x.b,y.b);assert.deepEqual(x.d,y.d);
 for(const [key,value] of x.m)assert.deepEqual(y.m.get(key),value);
 assert.equal(y.m.size,x.m.size+t.targets.length);
 assert.equal(new Set([...y.m.values()].map(f=>f.id)).size,y.m.size);
 assert.equal(JSON.stringify(s),before);
 for(const z of t.targets){
  const feature=y.m.get(z.unitId);assert.equal(feature.id,z.referenceGeoId);assert.equal(feature.exactElectionDayBoundary,false);
  const bad=structuredClone(s);bad.units.find(u=>u.id===z.unitId).votes[0][1]++;
  assert.ok(!core.shardReferenceMatches(bad,y.f).has(z.unitId));
  const badGeo=y.f.map(f=>f.id===feature.id?{...f,d:'M0,0Z'}:f);
  assert.ok(!core.shardReferenceMatches(s,badGeo).has(z.unitId));
  assert.ok(!core.shardReferenceMatches(s,[...y.f,feature]).has(z.unitId));
 }
 console.log(t.town,x.m.size,y.m.size,y.d.size);
}
