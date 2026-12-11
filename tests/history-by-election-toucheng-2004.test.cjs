'use strict';
const {test}=require('node:test'), a=require('node:assert/strict');
const m=require('../assets/history-by-elections.json');
const proof=require('../sources/history-expansion/research/2002-2004-yilan-council-returns/by-election-staging.json');
test('2004 Toucheng original by-election returns: unique contest and no invented turnout',()=>{
 const ds=m.contests.filter(c=>c.id===proof.id);
 a.equal(ds.length,1);
 const d=ds[0];a.equal(d.date,proof.date);a.equal(d.term,15);a.equal(d.seats,1);a.equal(d.nature,'by-election');
 a.deepEqual(d.candidates.map(c=>[c.number,c.name,c.gender,c.votes,c.elected]),proof.candidates.map(c=>[c.number,c.name,c.gender,c.votes,c.elected]));
 a.equal(d.candidates[0].party,'政党资料缺失');a.equal(d.candidates[0].party_printed,'');
 a.ok(d.candidates.every(c=>c.incumbent===false));
 a.equal(d.candidates.reduce((s,c)=>s+c.votes,0),12660);
 a.equal(d.turnout,null);a.equal(d.partial_turnout.valid,12660);a.equal(d.partial_turnout.electorate,null);a.equal(d.partial_turnout.ballots,null);a.equal(d.partial_turnout.invalid,null);
 a.equal(d.geometry,null);a.deepEqual(d.scope_evidence.townsOriginal,['頭城鎮']);a.equal(d.town_results,undefined);a.equal(d.partial_turnout.reportedTurnoutPercent,null);
 a.equal(d.official_return_evidence.sha256,proof.sha256);
});

test('2004 Toucheng is retained in rebuild source and live audit, with missing fields preserved',()=>{
 const core=require('../history-by-election-core.js'),g=require('../sources/history-by-election-gazette-returns.json')[proof.id],d=m.contests.find(x=>x.id===proof.id);
 a.deepEqual({...g.catalog,...Object.fromEntries(Object.entries(g).filter(([k])=>k!=='catalog'))},d);
 const report=core.completeness(core.activeManifest(m));a.deepEqual(report.tasks.filter(x=>x.id===proof.id).map(x=>x.field),['turnout','town','party']);a.deepEqual(require('../reports/by-election-completeness.json'),{...report,sourceVerification:require('../scripts/election_source_review.cjs').policyRef()});
});
