'use strict';
const A=require('node:assert/strict'),test=require('node:test'),C=require('../history-village-core'),R=require('../scripts/village-reconciliation.cjs');
const G=require('../assets/village-geography.json'),M=require('../assets/village-elections/manifest.json');
test('2018 Chiayi City mayor preserves both districts, the printed village returns, and the unresolved shapes',()=>{
 const entry=M.datasets.find(d=>d.id==='2018-mayor-regional').counties.find(c=>c.code==='10020');
 A.ok(entry);A.deepEqual([entry.units,entry.villages,entry.towns],[84,84,2]);
 const s=require('../'+entry.file);
 A.deepEqual(C.validate(s),[]);A.deepEqual(R.reconcile(s),{checks:24,issues:[]});A.equal(new Set(s.units.map(u=>u.sourceCode)).size,84);
 const r=C.summary(s.units.map(u=>C.result(u,s.candidates)));
 A.deepEqual(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>r[k]),[212843,144534,142208,2326]);
 A.deepEqual(s.units.reduce((a,u)=>a.map((v,i)=>v+u.votes[i][1]),[0,0,0,0]),[25572,58558,1822,56256]);
 const plan=C.shardGeometrySelection(G,s);A.equal(plan.status,'historical_reference');A.equal(plan.exactElectionDayBoundary,false);A.equal(C.shardReferenceMatches(s,plan.files.flatMap(p=>require('../'+p))).size,71);
 A.ok(s.units.every(u=>u.boundaryStatus==='missing'&&u.comparability==='unverified'));
});
