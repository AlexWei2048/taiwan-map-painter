'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const C=require('../history-village-core'), R=require('../scripts/village-reconciliation.cjs');
const manifest=require('../assets/village-elections/manifest.json');
const registry=require('../assets/village-geography.json');
test('2018 island mayor villages preserve original subtotals and reconcile to county and township',()=>{
 const e=manifest.datasets.find(d=>d.id==='2018-mayor-regional');
 assert.deepEqual(e.counties.map(x=>[x.code,x.units]),[['10016',96],['09020',37],['09007',9],['10004',192],['10002',233],['10013',463],['65000',1032],['63000',456],['10015',176],['68000',504],['64000',891],['67000',649],['66000',625],['10020',84],['10005',275],['10008',262],['10018',122],['10007',589],['10009',391],['10010',357],['10014',147],['10017',157]]);
 for(const [code,checks,targets] of [['10016',77,[86603,54456,52915,1541]],['09020',70,[117913,50419,49229,1190]]]){
  const s=require('../'+e.counties.find(x=>x.code===code).file);
  assert.deepEqual(C.validate(s),[]);
  assert.deepEqual(R.reconcile(s),{checks,issues:[]});
  const summary=C.summary(s.units.map(u=>C.result(u,s.candidates)));
  assert.deepEqual(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>summary[k]),targets);
  const plan=C.shardGeometrySelection(registry,s);assert.equal(plan.status,'historical_reference');assert.equal(plan.exactElectionDayBoundary,false);const m=C.shardReferenceMatches(s,plan.files.flatMap(p=>require('../'+p)));assert.equal(m.size,code==='10016'?93:37);
  if(code==='10016'){
   const prior={...s,penghu2018XiyuScopedReference:undefined},previous=C.shardReferenceMatches(prior,require('../assets/village-history/2018-11-30/10016.json'));
   assert.equal(previous.size,84);
   for(const [id,f] of previous)assert.deepEqual(m.get(id),f);
   const proof=require('../reports/research-handoffs/20261226-2018-penghu-xiyu-unlisted-scope-reference/proof.json');
   const rows=proof.shards['mayor-regional'].rows;assert.equal(rows.length,9);
   assert.deepEqual([...m.keys()].filter(id=>!previous.has(id)).sort(),rows.map(x=>x.id).sort());
   for(const row of rows){const u=s.units.find(x=>x.id===row.id);assert.deepEqual(u.votes,row.votes);assert.deepEqual(u.statistics,row.statistics);assert.equal(m.get(row.id).id,row.geoId);assert.equal(m.get(row.id).exactElectionDayBoundary,false);}
   for(const [code,name] of proof.held){const u=s.units.find(x=>x.sourceCode.slice(0,8)+x.sourceCode.slice(-3)===code);assert.equal(u.nameOfficial,name);assert.ok(!m.has(u.id));}
  }
  assert.ok(s.units.every(u=>u.boundaryStatus==='missing'&&u.comparability==='unverified'));
 }
});
