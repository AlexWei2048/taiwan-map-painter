'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),C=require('../history-village-core'),R=require('../scripts/village-reconciliation.cjs');
const m=require('../assets/village-elections/manifest.json'),g=require('../assets/village-geography.json');
test('2018 New Taipei county mayor keeps all 1032 original village returns and no unverified boundaries',()=>{
 const d=m.datasets.find(x=>x.id==='2018-mayor-regional'), p=d.counties.find(x=>x.code==='65000');
 assert.ok(p,'New Taipei village data must be in the runtime manifest');
 assert.deepEqual([p.units,p.villages,p.towns],[1032,1032,29]);
 const s=require('../'+p.file);assert.deepEqual(C.validate(s),[]);
 assert.deepEqual(R.reconcile(s),{checks:180,issues:[]});
 assert.equal(new Set(s.units.map(x=>x.sourceCode)).size,1032);
 assert.deepEqual(s.units.reduce((a,x)=>a.map((v,i)=>v+x.votes[i][1]),[0,0]),[873692,1165130]);
 assert.deepEqual(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>s.units.reduce((n,u)=>n+u.statistics[k],0)),[3264128,2089127,2038822,50305]);
 assert.equal(C.shardGeometrySelection(g,s).status, 'historical_reference');
 assert.ok(s.units.every(x=>x.unitType==='village'&&x.boundaryStatus==='missing'&&x.comparability==='unverified'));
});
