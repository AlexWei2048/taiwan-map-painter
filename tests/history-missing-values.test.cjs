'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {historicalVote,historicalParty,townshipNoElection}=require('../history-core.js');
test('historical votes distinguish actual zero from absent values',()=>{
 for(const v of [0,'0',132,'132'])assert.equal(historicalVote(v),Number(v));
 for(const v of [null,undefined,'',' ','—',false,true,-1,1.5,'1e3'])assert.equal(historicalVote(v),null);
});
test('unknown nomination never becomes independent',()=>{
 for(const v of [null,undefined,'',' ','—','未知'])assert.equal(historicalParty(v),'政党资料缺失');
 for(const v of ['无党籍','无','無'])assert.equal(historicalParty(v),'无党籍');
 assert.equal(historicalParty('中国国民党'),'中国国民党');
});
test('township without votes is not a non-election if a contest exists or the roster is incomplete',()=>{
 const snapshot={completeness:'full',elections:[{election_id:'t',office:'township'}],contests:[{election_id:'t',county_name:'甲县',district_name:'乙乡'}]};
 const q={snapshot,county:'甲县',town:'乙乡',hasVotes:false};
 assert.equal(townshipNoElection(q),false);
 assert.equal(townshipNoElection({...q,town:'丙乡'}),true);
 assert.equal(townshipNoElection({...q,town:'丙乡',snapshot:{...snapshot,elections:[{...snapshot.elections[0],coverage:'partial'}]}}),false);
 assert.equal(townshipNoElection({...q,snapshot:{...snapshot,contests:[]}}),false);
 assert.equal(townshipNoElection({...q,town:'丙乡',hasVotes:true}),false);
});
