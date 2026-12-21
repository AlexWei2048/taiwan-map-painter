'use strict';
const A=require('assert/strict'),test=require('node:test'),core=require('../history-village-core.js'),rec=require('../scripts/village-reconciliation.cjs'),manifest=require('../assets/village-elections/manifest.json');
for(const [ballot,votes,checks] of [['plains',457,71],['mountain',342,74]])test('Taitung '+ballot+' village table matches original grouped statistics and all upper parents',()=>{
 const s=require('../assets/village-elections/2026-council-'+ballot+'/10014.json');
 const proof=require('../assets/village-precincts/2026-council-reporting-10014-'+ballot+'.json');
 const r=new Map(proof.units.map(x=>[x.reportingKey,x]));
 A.deepEqual(core.validate(s),[]);A.deepEqual(rec.reconcile(s),{checks,issues:[]});
 A.equal(s.units.length,139);A.equal(s.units.reduce((n,u)=>n+u.votes.length,0),votes);
 A.equal(s.mapRenderable,false);A.equal(manifest.datasets.find(x=>x.id==='2026-council-'+ballot).counties.find(c=>c.code==='10014').units,139);
 for(const u of s.units){const v=r.get(u.sourceReportingKey);A.deepEqual(v.statisticsAfter,u.statistics);A.deepEqual(v.candidateVotesControlOnly,Object.fromEntries(u.votes));A.deepEqual(v.originalMembers,[u.nameOfficial]);A.equal(v.townOfficial,u.townOfficial);A.equal(v.contestId,u.contestId);A.equal(u.boundaryStatus,'missing');A.equal(u.sourceCode,null)}
});
