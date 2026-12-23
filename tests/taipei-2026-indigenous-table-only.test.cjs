'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-village-core.js'),V=require('../scripts/village-reconciliation.cjs');
const m=require('../assets/village-elections/manifest.json'), appendix=require('../reports/research-handoffs/20261220-taipei-council-runtime-intake/taipei-printed-zero-missing-statistics.json');
for (const [ballot,count,votes,combined,checks] of [['plains',448,896,8,30],['mountain',445,1335,11,43]]) test(ballot+' Taipei table-only, exact parent and town reconciliation',()=>{
 const s=require('../assets/village-elections/2026-council-'+ballot+'/63000.json');
 assert.deepEqual(C.validate(s),[]);assert.deepEqual(V.reconcile(s),{checks,issues:[]});
 assert.equal(s.mapRenderable,false);
 assert.ok(Array.isArray(s.provenance) && s.provenance[0]?.researchPR===786);
 assert.equal(s.units.length,count);
 assert.equal(s.units.filter(x=>x.unitType==='combined').length,combined);
 assert.equal(s.units.reduce((a,u)=>a+u.votes.length,0),votes);
 assert.equal(m.datasets.find(d=>d.id==='2026-council-'+ballot).counties.find(c=>c.code==='63000').units,count);
 assert.ok(s.units.every(u=>u.sourceCode===null&&u.boundaryStatus==='missing'));
});
test('previously withheld zeros are linked only to exact original zero rows',()=>{
 assert.equal(appendix.rows.length,8);assert.equal(appendix.rows.reduce((n,x)=>n+Object.keys(x.printedVotes).length,0),20);
 assert.ok(appendix.rows.every(u=>u.statistics===null&&Object.values(u.printedVotes).every(n=>n===0))); const proof=require('../reports/research-handoffs/20261223-taipei-786-zero-groups/proof.json');assert.equal(proof.zeros.length,8); for(const q of proof.zeros){const s=require('../assets/village-elections/2026-council-'+q.ballot+'/63000.json'),u=s.units.find(x=>x.id===q.id);assert.deepEqual(u.statistics,q.statistics);assert.ok(Object.values(u.statistics).every(n=>n===0));}
});
