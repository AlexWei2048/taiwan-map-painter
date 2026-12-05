'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js');
const a=require('../reports/history-expansion-national-assembly-1991-aggregate-reconciliation.json'),i=require('../reports/history-expansion-national-assembly-1991-roster-inventory.json'),m=require('../sources/history-expansion/national-assembly-1991-east-islands-minority-secondary-staging.json'),seed=require('../sources/history-expansion/national-assembly-1991-seat-distribution-staging.json');
test('1991 aggregate matches every direct candidate vote and preserves 13-person register conflict',()=>{
 const sum=(x,f)=>x.reduce((n,r)=>n+f(r),0),minor=m.districts.filter(d=>['plains','mountain'].includes(d.ballot));
 assert.equal(sum(i.districts,d=>d.candidateVoteSum)+sum(minor,d=>sum(d.candidates,c=>c.votes)),8758879);
 for(const [f,k] of Object.entries({registered_voters:'registeredVoters',ballots_cast:'ballotsCast',valid_votes:'validVotes',invalid_votes:'invalidVotes'})){
 assert.equal(sum(i.districts.filter(d=>d[k]!==null),d=>d[k])+sum(minor,d=>d.statistics[f])+sum(a.yilanSupplement,d=>d[f]),a.aggregate.stagedDistrictStatistics[f]);}
 assert.deepEqual(a.aggregate.difference,{registered_voters:13,ballots_cast:0,valid_votes:0,invalid_votes:0});
 const norm=x=>x.replace(/臺/g,'台'),out=C.earlyAssemblyCoverage(seed,norm),before=JSON.stringify(out.all.metrics);
 C.assembly1991AggregateCoverage(out,a,norm);assert.equal(JSON.stringify(out.all.metrics),before);assert.equal(out.all.candidates,0);
 assert.equal(a.nationalList.partialRankEvidence.filter(c=>c.candidateName===null).length,2);assert.ok(a.nationalList.partialRankEvidence.every(c=>c.elected===null&&c.votes===null));
 const bad=structuredClone(a);bad.nationalList.partialRankEvidence[0].elected=true;assert.throws(()=>C.assembly1991AggregateCoverage(out,bad,norm));
});
