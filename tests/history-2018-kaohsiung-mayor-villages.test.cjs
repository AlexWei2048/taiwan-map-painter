'use strict';
const A=require('node:assert/strict'),test=require('node:test'),C=require('../history-village-core'),R=require('../scripts/village-reconciliation.cjs');
const G=require('../assets/village-geography.json'),M=require('../assets/village-elections/manifest.json');
test('2018 Kaohsiung official mayor village tables keep the 891 original scopes and no unverified boundaries',()=>{
 const f=M.datasets.find(d=>d.id==='2018-mayor-regional').counties.find(c=>c.code==='64000');
 A.deepEqual([f.units,f.villages,f.towns],[891,891,38]);
 const s=require('../'+f.file);
 A.deepEqual(C.validate(s),[]);A.deepEqual(R.reconcile(s),{checks:312,issues:[]});
 A.equal(new Set(s.units.map(u=>u.sourceCode)).size,891);
 A.deepEqual(s.units.reduce((a,u)=>a.map((v,i)=>v+u.votes[i][1]),[0,0,0,0]),[892545,742239,7998,14125]);
 A.deepEqual(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>s.units.reduce((n,u)=>n+u.statistics[k],0)),[2281338,1677650,1656907,20743]);
 const plan=C.shardGeometrySelection(G,s);A.equal(plan.status,'historical_reference');A.equal(plan.exactElectionDayBoundary,false);A.equal(C.shardReferenceMatches(s,plan.files.flatMap(p=>require('../'+p))).size,734);
});
