'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),P=require('../prediction-core.js');
const candidates=[{id:'a',party:'A'},{id:'b',party:'B'}],match=c=>c.party==='A';
const group=(a,b)=>({candidates,record:{estimates:{a,b}}});
test('prediction legend shares are vote-weighted and do not turn missing votes into zero',()=>{
 assert.equal(P.legendVoteShare([group({votes:90},{votes:10}),group({votes:1},{votes:19})],match),91/120*100);
 assert.equal(P.legendVoteShare([group({votes:90},{})],match),null);
 assert.equal(P.legendVoteShare([group({}, {})],match),null);
});
test('one race can use explicitly entered percentages, multiple races need actual vote denominators',()=>{
 assert.equal(P.legendVoteShare([group({share:42},{})],match),42);
 assert.equal(P.legendVoteShare([group({share:42},{share:58}),group({share:65},{share:35})],match),null);
 assert.equal(P.legendVoteShare([group({votes:0},{votes:10})],match),0);
});
