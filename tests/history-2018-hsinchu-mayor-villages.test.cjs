'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const C=require('../history-village-core'),R=require('../scripts/village-reconciliation.cjs');
const m=require('../assets/village-elections/manifest.json'),g=require('../assets/village-geography.json');
test('2018 Hsinchu county mayor 192 original village returns reconcile without provisional boundaries',()=>{
 const d=m.datasets.find(x=>x.id==='2018-mayor-regional');
 const p=d.counties.find(x=>x.code==='10004');assert.ok(p,'Hsinchu county has no current village shard');
 assert.deepEqual([p.units,p.villages,p.towns],[192,192,13]);
 const s=require('../'+p.file);assert.deepEqual(C.validate(s),[]);
 assert.deepEqual(R.reconcile(s),{checks:112,issues:[]});
 assert.equal(new Set(s.units.map(u=>u.sourceCode)).size,192);
 assert.deepEqual(s.units.reduce((a,x)=>a.map((v,i)=>v+x.votes[i][1]),[0,0,0,0]),[107877,5168,78170,91190]);
 assert.deepEqual(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>s.units.reduce((n,u)=>n+u.statistics[k],0)),[427652,290600,282405,8195]);
 assert.equal(C.shardGeometrySelection(g,s).status, 'historical_reference');
 assert.ok(s.units.every(x=>x.unitType==='village'&&x.boundaryStatus==='missing'&&x.comparability==='unverified'));
});
