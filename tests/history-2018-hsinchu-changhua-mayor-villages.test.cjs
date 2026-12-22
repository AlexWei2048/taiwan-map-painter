'use strict';
const A=require('node:assert/strict'),test=require('node:test'),C=require('../history-village-core'),R=require('../scripts/village-reconciliation.cjs');
const G=require('../assets/village-geography.json'),M=require('../assets/village-elections/manifest.json');
for(const [code,name,count,ballots,towns,totals,stats] of [["10018","新竹市",122,6,3,[44101,705,3603,60508,574,107612],[338323,221402,217103,4299]],["10007","彰化县",589,5,26,[283269,377795,7402,34690,7263],[1031222,731136,710419,20717]]])test('2018 '+name+' preserves village vote scopes and reconciles to independently stored parents',()=>{
 const f=M.datasets.find(d=>d.id==='2018-mayor-regional').counties.find(x=>x.code===code);
 A.deepEqual([f.units,f.villages,f.towns],[count,count,towns]);
 const s=require('../'+f.file);
 A.deepEqual(C.validate(s),[]);A.deepEqual(R.reconcile(s),{checks:(towns+1)*(ballots+4),issues:[]});
 A.equal(new Set(s.units.map(u=>u.sourceCode)).size,count);
 const t=C.summary(s.units.map(u=>C.result(u,s.candidates)));
 A.deepEqual(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>t[k]),stats);
 A.deepEqual(s.units.reduce((a,u)=>a.map((v,i)=>v+u.votes[i][1]),Array(ballots).fill(0)),totals);
 A.equal(C.shardGeometrySelection(G,s).status, 'historical_reference');
 A.ok(s.units.every(u=>u.boundaryStatus==='missing'&&u.comparability==='unverified'));
});
