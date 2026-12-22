'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),C=require('../history-village-core'),R=require('../scripts/village-reconciliation.cjs');
const m=require('../assets/village-elections/manifest.json'),g=require('../assets/village-geography.json');
test('2018 Pingtung county mayor keeps all 463 original village returns and no unverified boundaries',()=>{
 const d=m.datasets.find(x=>x.id==='2018-mayor-regional'), p=d.counties.find(x=>x.code==='10013');
 assert.ok(p,'Pingtung village data must be in the runtime manifest');
 assert.deepEqual([p.units,p.villages,p.towns],[463,463,33]);
 const s=require('../'+p.file);assert.deepEqual(C.validate(s),[]);
 assert.deepEqual(R.reconcile(s),{checks:238,issues:[]});
 assert.equal(new Set(s.units.map(x=>x.sourceCode)).size,463);
 assert.deepEqual(s.units.reduce((a,x)=>a.map((v,i)=>v+x.votes[i][1]),[0,0,0]),[9819,197518,262809]);
 assert.deepEqual(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>s.units.reduce((n,u)=>n+u.statistics[k],0)),[689393,490078,470146,19932]);
 assert.equal(C.shardGeometrySelection(g,s).status, 'historical_reference');
 assert.ok(s.units.every(x=>x.unitType==='village'&&x.boundaryStatus==='missing'&&x.comparability==='unverified'));
});
