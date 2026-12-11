const test=require('node:test'),assert=require('node:assert/strict');
const a=require('../assets/history-by-elections.json'),g=require('../sources/history-by-election-gazette-returns.json'),l=require('../sources/by-election-backfill-research-ledger.json'),e=require('../sources/history-expansion/research/20261211-miaoli-signed-election-notices/evidence.json');
test('2020 Miaoli pre-election notices remain separate from winner notices and returns',()=>{
 for(const x of e.contests){const c=a.contests.find(v=>v.id===x.id),s=g[x.id];
 assert.ok(c&&s);assert.deepEqual(c.electionNotice,s.electionNotice);assert.deepEqual(c.registrationNotice,s.registrationNotice);
 assert.equal(c.electionNotice.date,x.electionNotice.issueDate);assert.equal(c.electionNotice.documentNumber,x.electionNotice.number);
 assert.equal(c.electionNotice.pollDate,c.date);assert.equal(c.electionNotice.seats,1);
 assert.equal(c.registrationNotice.documentNumber,x.registrationNotice.number);assert.equal(c.registrationNotice.date,x.registrationNotice.issueDate);
 assert.deepEqual(c.registrationNotice.registrationPeriod,x.fields.find(f=>f.field==='registrationPeriod').new);
 assert.equal(c.candidates.reduce((n,v)=>n+v.votes,0),c.turnout.valid);assert.equal(c.turnout.valid+c.turnout.invalid,c.turnout.ballots);
 assert.equal(c.winnerAnnouncement.evidenceLevel,'publication-confirmed-by-minutes');assert.equal(l.tasks[x.taskId].state,'pending');
 }
 const k='by:council:2004-06-12:高雄市:5';
 const nameRows=Object.values(g).flatMap(v=>v.catalog?.county==='高雄市'?(v.catalog.partial_candidate_returns?.rows||[]):[]);
 assert.ok(!nameRows.some(v=>v.name==='蘇峻照'));
});