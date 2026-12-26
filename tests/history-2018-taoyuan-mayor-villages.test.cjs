'use strict';
const A=require('node:assert/strict'),test=require('node:test'),C=require('../history-village-core'),R=require('../scripts/village-reconciliation.cjs');
const G=require('../assets/village-geography.json'),M=require('../assets/village-elections/manifest.json');
test('2018 Taoyuan official mayor village tables reconcile and do not display unchecked boundaries',()=>{
 const p=M.datasets.find(d=>d.id==='2018-mayor-regional').counties.find(c=>c.code==='68000');
 A.deepEqual([p.units,p.villages,p.towns],[504,504,13]);
 const s=require('../'+p.file);
 A.deepEqual(C.validate(s),[]);A.deepEqual(R.reconcile(s),{checks:126,issues:[]});
 A.equal(new Set(s.units.map(u=>u.sourceCode)).size,504);
 A.deepEqual(s.units.reduce((acc,x)=>acc.map((n,i)=>n+x.votes[i][1]),[0,0,0,0,0]),[18200,407234,51518,3867,552330]);
 A.deepEqual(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>s.units.reduce((n,u)=>n+u.statistics[k],0)),[1732591,1050527,1033149,17378]);
 const plan=C.shardGeometrySelection(G,s);A.equal(plan.status,'historical_reference');A.equal(plan.exactElectionDayBoundary,false);A.equal(plan.date,'2018-11-30');
 const proof=require('../'+G.taoyuan2018ScopedReference.proofFile),oldGeometry=require('../'+proof.geometry.oldFile);
 const baseline=C.shardReferenceMatches({...s,taoyuan2018ScopedReference:undefined},oldGeometry),current=C.shardReferenceMatches(s,plan.files.flatMap(p=>require('../'+p)));
 A.equal(baseline.size,456);A.equal(current.size,500);A.equal(current.size-baseline.size,44);
 for(const [id,geometry] of baseline)A.equal(current.get(id),geometry);
 for(const [code,name] of proof.held){const u=s.units.find(u=>u.sourceCode.slice(0,8)+u.sourceCode.slice(-3)===code);A.equal(u.nameOfficial,name);A.ok(!current.has(u.id));}
});
