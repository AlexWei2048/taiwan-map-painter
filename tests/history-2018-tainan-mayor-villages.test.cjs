'use strict';
const A=require('node:assert/strict'),test=require('node:test'),C=require('../history-village-core'),R=require('../scripts/village-reconciliation.cjs');
const G=require('../assets/village-geography.json'),M=require('../assets/village-elections/manifest.json');
test('2018 Tainan official mayor village tables retain 649 scopes without assigning uncertain geometry',()=>{
 const p=M.datasets.find(x=>x.id==='2018-mayor-regional').counties.find(c=>c.code==='67000');
 const f=require('../'+p.file);
 A.deepEqual([p.units,p.villages,p.towns],[649,649,37]);A.deepEqual(C.validate(f),[]);
 A.deepEqual(R.reconcile(f),{checks:380,issues:[]});A.equal(new Set(f.units.map(u=>u.sourceCode)).size,649);
 A.deepEqual(f.units.reduce((a,u)=>a.map((v,i)=>v+u.votes[i][1]),[0,0,0,0,0,0]),[367518,312874,84153,45168,117179,39778]);
 A.deepEqual(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>f.units.reduce((n,u)=>n+u.statistics[k],0)),[1546862,990204,966670,23534]);
 A.equal(C.shardGeometrySelection(G,f).status, 'historical_reference');
});
