'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),P=require('../prediction-core.js'),T=require('../town-prediction-core.js');
const candidates=[{id:'a',party:'甲党'},{id:'b',party:'乙党'},{id:'c',party:'丙党'}],record={estimates:{a:{votes:40},b:{votes:40},c:{votes:20}}};
test('map can access all tied leaders without changing unique-winner decisions',()=>{
 assert.equal(P.voteResult(candidates,record),null);
 const r=P.voteResult(candidates,record,false,true);
 assert.equal(r.status,'tie');assert.deepEqual(r.leaders.map(x=>x.party),['甲党','乙党']);
 assert.equal(T.summary(candidates,record,'topVote').status,'tie');
 assert.deepEqual(T.summary(candidates,record,'topVote').leaders.map(x=>x.party),['甲党','乙党']);
 assert.equal(P.voteResult(candidates,{estimates:{}},false,true),null);
});
test('three-way ties remain three leaders and explicit candidate data remains available',()=>{
 const r={estimates:{a:{votes:20},b:{votes:20},c:{votes:20}}};
 assert.equal(P.voteResult(candidates,r,false,true).leaders.length,3);
 assert.equal(P.candidateVoteResult(candidates,r,'a').votes,20);
});
