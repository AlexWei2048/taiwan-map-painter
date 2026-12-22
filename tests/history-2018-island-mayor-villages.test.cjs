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
  const plan=C.shardGeometrySelection(registry,s);assert.equal(plan.status,'historical_reference');assert.equal(plan.exactElectionDayBoundary,false);assert.equal(C.shardReferenceMatches(s,plan.files.flatMap(p=>require('../'+p))).size,code==='10016'?84:37);
  assert.ok(s.units.every(u=>u.boundaryStatus==='missing'&&u.comparability==='unverified'));
 }
});
