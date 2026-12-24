const test=require('node:test'),assert=require('node:assert/strict');
const a=require('../assets/history-by-elections.json'),g=require('../sources/history-by-election-gazette-returns.json'),l=require('../sources/by-election-backfill-research-ledger.json'),p=require('../reports/research-handoffs/20261224-650-four-notices-replay.json');
test('four official by-election notices preserve exact candidate returns and solve three pending notice tasks',()=>{
 assert.equal(p.records.filter(r=>r.previousState==='pending').length,3);
 assert.equal(p.records.length,4);
 for(const r of p.records){const c=a.contests.find(x=>x.id===r.contestId),n=c.winnerAnnouncement;
  assert.deepEqual(n,g[c.id].winnerAnnouncement);assert.deepEqual(n.winnerAsPrinted,r.winnerAsPrinted);
  assert.equal(n.date,r.date);assert.equal(n.documentNumber,r.documentNumber);
  assert.equal(n.independentReview.sha256,r.sha256);assert.equal(n.independentReview.visualReview,true);
  assert.equal(n.independentReview.source,r.source);assert.equal(n.evidenceLevel,r.acceptedEvidenceLevel);
  assert.equal(c.candidates.find(v=>v.elected).votes,r.winnerAsPrinted.votes);
  assert.equal(c.candidates.reduce((sum,v)=>sum+v.votes,0),c.turnout.valid);
  assert.equal(c.turnout.valid+c.turnout.invalid,c.turnout.ballots);
  assert.equal(l.tasks[r.taskId].state,'resolved');assert.ok(l.tasks[r.taskId].sources.includes(r.source));
 }
});
