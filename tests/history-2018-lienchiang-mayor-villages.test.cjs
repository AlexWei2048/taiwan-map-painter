'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const C=require('../history-village-core'),R=require('../scripts/village-reconciliation.cjs');
const m=require('../assets/village-elections/manifest.json'), g=require('../assets/village-geography.json');
test('2018 Lienchiang one village and eight joint reporting units reconcile without inferred allocations',()=>{
 const e=m.datasets.find(d=>d.id==='2018-mayor-regional');
 const p=e.counties.find(x=>x.code==='09007');
 assert.ok(p,'Lianjiang must be explicitly scoped in the manifest');
 assert.deepEqual([p.units,p.villages,p.combined],[9,1,8]);
 assert.deepEqual([e.unitCount,e.candidateVoteCells],[7747,30655]);
 const s=require('../'+p.file);
 assert.deepEqual(C.validate(s),[]);
 assert.deepEqual(R.reconcile(s),{checks:40,issues:[]});
 assert.deepEqual(s.units.map(u=>[u.unitType,...u.votes.map(v=>v[1])]),[
  ['village',154,273,49,779],
  ['combined',178,257,61,709],['combined',84,145,37,452],
  ['combined',126,196,22,654],['combined',97,95,36,838],
  ['combined',38,52,15,301],['combined',52,52,43,341],
  ['combined',48,130,33,391],['combined',150,84,40,396],
 ]);
 assert.ok(s.units.slice(1).every(u=>u.sourceCode==null && u.boundaryStatus==='missing'));
 assert.equal(s.units[0].sourceCode,'090070100001');
 assert.equal(C.shardGeometrySelection(g,s).status, 'historical_reference');
});
