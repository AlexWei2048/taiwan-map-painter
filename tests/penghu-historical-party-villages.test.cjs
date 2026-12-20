'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../history-village-core.js'),V=require('../scripts/village-reconciliation.cjs');
const manifest=require('../assets/village-elections/manifest.json');
for(const [year,expected] of [[2016,[18,114,41882,43265,84232]],[2020,[19,119,49522,51521,88441]]]){
 const shard=manifest.datasets.find(x=>x.id===year+'-legislative-party');
 test('Penghu '+year+': all villages, original vote lists and formal parents reconcile',()=>{
  assert.equal(shard.coverage.status,'partial');
  assert.equal(shard.coverage.includedCounties,shard.counties.length);
  assert.equal(new Set(shard.counties.map(x=>x.code)).size,shard.counties.length);
  const penghu=shard.counties.filter(x=>x.code==='10016');
  assert.equal(penghu.length,1);
  assert.equal(penghu[0].units,96);
  const s=require('../'+penghu[0].file),[parties,stations,valid,cast,registered]=expected;
  assert.equal(s.year,year);assert.equal(s.ballot,'party');assert.equal(s.mapRenderable,false);
  assert.equal(s.candidates.length,parties);assert.equal(s.units.length,96);
  assert.equal(new Set(s.units.flatMap(u=>u.sourceStationWitness.map(z=>z.station))).size,stations);
  for(const u of s.units){assert.equal(u.unitType,'village');assert.equal(u.votes.length,parties);assert.equal(u.boundaryStatus,'missing');}
  assert.deepEqual(C.validate(s),[]);assert.deepEqual(V.reconcile(s),{checks:7*(parties+4),issues:[]});
  const totals=C.summary(s.units.map(u=>C.result(u,s.candidates)));
  assert.equal(totals.valid_votes,valid);assert.equal(totals.ballots_cast,cast);assert.equal(totals.registered_voters,registered);
  const broken=structuredClone(s);broken.units[0].votes[0][1]++;
  assert.ok(C.validate(broken).length);assert.ok(V.reconcile(broken).issues.length);
 });
}
