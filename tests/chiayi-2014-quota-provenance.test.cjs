'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const data=name=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',name),'utf8'));
const app=require('../history-local.js');
test('#154: only two 2014 district provenance fields change, not seats or returns',()=>{
 const shard=data('assets/history-local-2014.json'), approved=data('reports/research-handoffs/20261217-chiayi-2014-quota-provenance-154.json'), supplement=data(approved.path);
 const year=supplement.years[2014], prior=JSON.parse(JSON.stringify(supplement));
 for(const c of approved.changes){delete prior.years[2014].quotaSources[c.contestId];delete prior.years[2014].quotaMethods[c.contestId];}
 const batch=data('reports/research-handoffs/20261227-closed-pr-155-156-158-quota-provenance-replay.json').candidateDelta.find(x=>x.y===2014);
 assert.deepEqual(Object.keys(year.quotaSources).sort(),[...approved.changes.map(x=>x.contestId),...batch.diff.map(x=>x.contest)].sort());
 const older=app.applyCouncilSupplement(shard,prior), newer=app.applyCouncilSupplement(shard,supplement);
 const restored=JSON.parse(JSON.stringify(newer));
 for(const c of approved.changes){
  const a=older.contests.find(x=>x.contest_id===c.contestId), b=newer.contests.find(x=>x.contest_id===c.contestId), revert=restored.contests.find(x=>x.contest_id===c.contestId);
  assert.equal(a.seats,c.seats); assert.equal(b.seats,c.seats);
  assert.equal(a.reserved_seats,c.reservedSeats.before); assert.equal(b.reserved_seats,c.reservedSeats.after);
  assert.equal(a.reserved_seats_source??null,c.runtimeSourceBefore);
  assert.equal(b.reserved_seats_source,c.quotaSourceAfter);assert.equal(b.reserved_seats_method,'official');
  delete revert.reserved_seats_source; delete revert.reserved_seats_method;
 }
 assert.deepEqual(restored,JSON.parse(JSON.stringify(older)));
});

test('#155/#156: 362 page-level quota witnesses are the only new runtime metadata',()=>{
 const p=data('reports/research-handoffs/20261227-closed-pr-155-156-158-quota-provenance-replay.json'),s=data('assets/history-local-council-supplement.json');
 for(const batch of p.candidateDelta){const y=batch.y,shard=data('assets/history-local-'+y+'.json'),prior=structuredClone(s);for(const c of batch.diff){delete prior.years[y].quotaSources[c.contest];delete prior.years[y].quotaMethods[c.contest]}
 const older=app.applyCouncilSupplement(shard,prior),newer=app.applyCouncilSupplement(shard,s),restored=structuredClone(newer);
 for(const c of batch.diff){const a=older.contests.find(x=>x.contest_id===c.contest),b=newer.contests.find(x=>x.contest_id===c.contest),r=restored.contests.find(x=>x.contest_id===c.contest);assert.equal(a.reserved_seats,c.reserved);assert.equal(b.reserved_seats,c.reserved);assert.equal(a.reserved_seats_source??null,null);assert.equal(b.reserved_seats_source,c.source);assert.equal(b.reserved_seats_method,c.method);delete r.reserved_seats_source;delete r.reserved_seats_method;}
 assert.deepEqual(JSON.parse(JSON.stringify(restored)),JSON.parse(JSON.stringify(older)));}
 assert.equal(p.candidateDelta.reduce((n,x)=>n+x.diff.length,0),362);
});
