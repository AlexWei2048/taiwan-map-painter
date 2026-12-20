'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-village-core.js'),V=require('../scripts/village-reconciliation.cjs');
const m=require('../assets/village-elections/manifest.json'), appendix=require('../reports/research-handoffs/20261220-taipei-council-runtime-intake/taipei-printed-zero-missing-statistics.json');
for (const [ballot,count,votes,combined,checks] of [['plains',444,888,8,30],['mountain',441,1323,11,43]]) test(ballot+' Taipei table-only, exact parent and town reconciliation',()=>{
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
test('printed zeros with no turnout remain outside four-statistics shards',()=>{
 assert.equal(appendix.rows.length,8);assert.equal(appendix.rows.reduce((n,x)=>n+Object.keys(x.printedVotes).length,0),20);
 assert.ok(appendix.rows.every(u=>u.statistics===null&&Object.values(u.printedVotes).every(n=>n===0)));
});