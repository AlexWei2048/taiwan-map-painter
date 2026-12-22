'use strict';
const A=require('node:assert/strict'),test=require('node:test'),C=require('../history-village-core'),R=require('../scripts/village-reconciliation.cjs');
const G=require('../assets/village-geography.json'),M=require('../assets/village-elections/manifest.json');
for(const [code,name,count,ballots,towns,totals,stats] of [["10005","苗栗县",275,4,18,[6880,112704,9030,175756],[446507,315841,304370,11471]],["10008","南投县",262,2,13,[195385,97460],[413222,300608,292845,7763]]])test('2018 '+name+' preserves village vote scopes and reconciles to independently stored parents',()=>{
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
