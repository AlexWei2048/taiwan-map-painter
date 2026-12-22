'use strict';
const A=require('node:assert/strict'),test=require('node:test'),C=require('../history-village-core'),R=require('../scripts/village-reconciliation.cjs');
const G=require('../assets/village-geography.json'),M=require('../assets/village-elections/manifest.json');
for(const [code,name,count,ballots,towns,totals,stats] of [["10009","云林县",391,4,20,[6163,163325,11261,210770],[565078,404447,391519,12928]],["10010","嘉义县",357,4,18,[145288,51020,4596,84243],[428649,303269,285147,18122]],["10014","台东县",147,5,16,[3049,44264,640,988,70577],[179706,122786,119518,3268]],["10017","基隆市",157,2,7,[86529,102167],[309428,193251,188696,4555]]])test('2018 '+name+' preserves village vote scopes and reconciles to independently stored parents',()=>{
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
