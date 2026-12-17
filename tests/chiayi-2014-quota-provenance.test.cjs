'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const data=name=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',name),'utf8'));
const app=require('../history-local.js');
test('#154: only two 2014 district provenance fields change, not seats or returns',()=>{
 const shard=data('assets/history-local-2014.json'), approved=data('reports/research-handoffs/20261217-chiayi-2014-quota-provenance-154.json'), supplement=data(approved.path);
 const year=supplement.years[2014], prior=JSON.parse(JSON.stringify(supplement));
 delete prior.years[2014].quotaSources;
 delete prior.years[2014].quotaMethods;
 assert.deepEqual(Object.keys(year.quotaSources).sort(),approved.changes.map(x=>x.contestId).sort());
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
