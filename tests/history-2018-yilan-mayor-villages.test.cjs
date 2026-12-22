'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),C=require('../history-village-core'),R=require('../scripts/village-reconciliation.cjs');
const m=require('../assets/village-elections/manifest.json'),g=require('../assets/village-geography.json');
test('2018 Yilan county mayor keeps all 233 original village returns and no unverified boundaries',()=>{
 const d=m.datasets.find(x=>x.id==='2018-mayor-regional'), p=d.counties.find(x=>x.code==='10002');
 assert.ok(p,'Yilan village data must be in the runtime manifest');
 assert.deepEqual([p.units,p.villages,p.towns],[233,233,12]);
 const s=require('../'+p.file);assert.deepEqual(C.validate(s),[]);
 assert.deepEqual(R.reconcile(s),{checks:117,issues:[]});
 assert.equal(new Set(s.units.map(x=>x.sourceCode)).size,233);
 assert.deepEqual(s.units.reduce((a,x)=>a.map((v,i)=>v+x.votes[i][1]),[0,0,0,0,0]),[27399,123767,95609,1922,1424]);
 assert.deepEqual(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>s.units.reduce((n,u)=>n+u.statistics[k],0)),[373510,258048,250121,7927]);
 const plan=C.shardGeometrySelection(g,s);assert.equal(plan.status,'historical_reference');assert.equal(plan.exactElectionDayBoundary,false);
 assert.ok(s.units.every(x=>x.unitType==='village'&&x.boundaryStatus==='missing'&&x.comparability==='unverified'));
});
