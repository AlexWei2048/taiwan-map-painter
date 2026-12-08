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
test('Xindian 1993 keeps unknown tickets and both verified nonincumbents',()=>{
 const c=manifest.contests.find(c=>c.id==='by:township:1993-03-13:台北县:新店市');
 assert.equal(c.status,'catalog-only');assert.ok(c.partial_candidate_returns.rows.every(r=>r.incumbent===false&&r.votes===null&&r.number===null));
});
