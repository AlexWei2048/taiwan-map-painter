'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),core=require('../history-by-election-core.js'),manifest=require('../assets/history-by-elections.json');
test('Tainan 1999 oath record proves only one partial winner, no official tickets or geometry',()=>{
 const id='by:council:1999-04-17:台南县:8',c=manifest.contests.find(c=>c.id===id),r=c.partial_candidate_returns.rows[0];
 assert.deepEqual(core.validate(manifest),[]);
 assert.equal(c.status,'catalog-only');assert.equal(c.scheduledSeats,1);assert.equal(c.seats,null);assert.equal(c.geometry,null);assert.equal(c.candidates,null);assert.equal(c.turnout,null);
 assert.deepEqual([r.name,r.elected,r.gender,r.incumbent,r.number,r.votes,r.party],['江仲祥',true,'男',false,null,null,null]);
 for(const [key,value] of [['name','假名'],['votes',1],['source','https://example.com/']]){
  const bad=structuredClone(manifest);bad.contests.find(x=>x.id===id).partial_candidate_returns.rows[0][key]=value;assert.ok(core.validate(bad).some(x=>x.includes(id)));
 }
 assert.ok(core.completeness(core.activeManifest(manifest)).tasks.some(t=>t.id===id&&t.field==='tickets'));
});
test('Xindian 1993 retains reported votes, not official returns',()=>{
 const id='by:township:1993-03-13:台北县:新店市',c=manifest.contests.find(c=>c.id===id),p=c.partial_candidate_returns;
 assert.deepEqual(core.validate(manifest),[]);
 assert.equal(c.status,'catalog-only');assert.equal(c.candidates,null);assert.equal(c.turnout,null);assert.equal(c.geometry,null);
 assert.deepEqual(p.rows.map(r=>[r.name,r.votes]),[["鄭三元",49888],["許曹德",23218],["顏固傳",6413],["高正義",1348],["孫德紀",877]]);
 assert.equal(p.rosterComplete,false);assert.equal(p.expectedCandidates,5);assert.ok(p.rows.slice(0,2).every(r=>r.incumbent===false&&r.number===null));assert.ok(p.rows.slice(2).every(r=>[r.number,r.gender,r.party,r.incumbent,r.elected].every(v=>v===null)));
 assert.equal(c.partial_turnout.electorate,163494);assert.equal(c.partial_turnout.ballots,82691);assert.equal(c.partial_turnout.valid,null);assert.equal(c.partial_turnout.invalid,null);
 assert.ok(core.completeness(core.activeManifest(manifest)).tasks.some(t=>t.id===id&&t.field==='tickets'));
 for(const mutate of [x=>x.partial_candidate_returns.rows[0].votes++,x=>x.partial_turnout.invalid=947,x=>x.partial_candidate_returns.rosterComplete=true,x=>x.partial_candidate_returns.rows[2].gender='男',x=>x.partial_turnout.ballots++]){const bad=structuredClone(manifest);mutate(bad.contests.find(q=>q.id===id));assert.ok(core.validate(bad).some(e=>e.includes(id)));}
});
