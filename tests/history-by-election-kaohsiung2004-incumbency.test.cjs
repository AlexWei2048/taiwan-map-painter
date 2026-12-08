'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),core=require('../history-by-election-core.js'),data=require('../assets/history-by-elections.json'),gaz=require('../sources/history-by-election-gazette-returns.json'),e=require('../sources/history-expansion/research/2004-kaohsiung-by-election-incumbency/evidence.json');
test('2004 Kaohsiung five partial rosters record all 47 nonincumbents without inventing tickets',()=>{
 const regular=require('../assets/history-local-2002.json').candidacies.filter(r=>r.contest_id.startsWith('2002-council:高雄市:')&&r.elected_official).map(r=>r.candidate_name_official).sort();
 assert.deepEqual(regular,[...e.rosterCheck.beforeByElection].sort());assert.equal(regular.length,44);
 let n=0;const winners=[];const q=core.completeness(core.activeManifest(data));
 for(const d of e.districtSummary){const c=data.contests.find(r=>r.id===d.contestId);assert.equal(c.status,'catalog-only');assert.equal(c.candidates,null);assert.equal(c.turnout,null);assert.deepEqual(gaz[c.id].catalog.partial_candidate_returns,c.partial_candidate_returns);
 for(const r of c.partial_candidate_returns.rows){assert.equal(r.incumbent,false);assert.ok(!regular.includes(r.name));assert.ok(e.candidateFieldUpdates.some(u=>u.contestId===c.id&&u.name===r.name));assert.equal(r.votes,null);if(r.elected)winners.push(r.name);n++;}
 assert.ok(q.tasks.some(t=>t.id===c.id&&t.field==='tickets'));}
 assert.equal(n,47);assert.deepEqual(winners.sort(),[...e.rosterCheck.addedByElection].sort());
});
