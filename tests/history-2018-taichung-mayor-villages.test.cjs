'use strict';
const A=require('node:assert/strict'),test=require('node:test'),C=require('../history-village-core'),R=require('../scripts/village-reconciliation.cjs');
const G=require('../assets/village-geography.json'),M=require('../assets/village-elections/manifest.json');
test('2018 Taichung mayor: original village results reconcile to the city and all 29 districts',()=>{
 const f=M.datasets.find(d=>d.id==='2018-mayor-regional').counties.find(c=>c.code==='66000');
 A.ok(f,'Taichung must be indexed by its election-year administrative code');
 A.deepEqual([f.units,f.villages,f.towns],[625,625,29]);
 const s=require('../'+f.file);
 A.deepEqual(C.validate(s),[]);A.deepEqual(R.reconcile(s),{checks:210,issues:[]});
 A.equal(new Set(s.units.map(u=>u.sourceCode)).size,625);
 A.deepEqual(s.units.reduce((a,u)=>a.map((v,i)=>v+u.votes[i][1]),[0,0,0]),[15919,619855,827996]);
 A.deepEqual(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>s.units.reduce((n,u)=>n+u.statistics[k],0)),[2213789,1493365,1463770,29595]);
 const sample=s.units.find(u=>u.sourceCode==='660002700002');
 A.equal(sample.nameOfficial,'長億里'); A.deepEqual(sample.votes.map(x=>x[1]),[41,1499,1973]);
 A.equal(C.shardGeometrySelection(G,s).status, 'historical_reference');
 A.ok(s.units.every(u=>u.boundaryStatus==='missing'&&u.comparability==='unverified'));
});
