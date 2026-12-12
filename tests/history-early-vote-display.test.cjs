'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),W=require('../history-early-workspace.js');
const rows=[{ballot:'regional',county:'甲县',district:'第1选区',name:'甲',party:'甲党',votes:60,share:60,statistics:{valid_votes:100}},{ballot:'regional',county:'甲县',district:'第1选区',name:'乙',party:'乙党',votes:40,share:40}];
test('closed tallies have independent share and vote scales and a monotonic color tone',()=>{
 const a=W.earlyVoteLead(rows);assert.equal(a.votes,60);assert.equal(a.share,60);assert.deepEqual(a.leaders,['甲党']);
 assert.deepEqual(W.earlyVoteRange('share',[60]),{min:0,max:100});assert.deepEqual(W.earlyVoteRange('votes',[60,120]),{min:0,max:120});
 assert.notEqual(W.earlyVoteTone('#000099',60,{min:0,max:100}),W.earlyVoteTone('#000099',60,{min:0,max:120}));
 const scale=require('../election-core.js');
 for(const metric of ['share','votes'])for(const value of [0,1,20,60,100,null]){
  assert.equal(W.earlyVoteTone('#000099',value,{min:0,max:100},metric),scale.band('#000099',value,0,100,metric).color);
 }
});
test('missing, incomplete, mismatched or mixed ballot data never receives a quantitative color',()=>{
 assert.equal(W.earlyVoteLead(rows.slice(0,1)),null);
 assert.equal(W.earlyVoteLead([{...rows[0],votes:null},rows[1]]),null);
 assert.equal(W.earlyVoteLead([{...rows[0],party:'政党资料缺失'},rows[1]]),null);
 assert.equal(W.earlyVoteLead([rows[0],{...rows[1],ballot:'plains'}],{aggregateParty:true}),null);
 assert.equal(W.earlyVoteLead([rows[0],{...rows[1],district:'第2选区'}]),null);
 assert.equal(W.earlyVoteLead([{...rows[0],statistics:null,share:null},rows[1]]),null);
});
test('closed rounded shares, ties and party aggregation are distinct from candidate leadership',()=>{
 const tied=[{...rows[0],votes:50,share:50,statistics:null},{...rows[1],votes:50,share:50}];
 assert.deepEqual(W.earlyVoteLead(tied).leaders,['甲党','乙党']);
 const three=[{...rows[0],votes:40,share:40},{...rows[1],votes:35,share:35},{...rows[1],name:'丙',votes:25,share:25}];
 assert.deepEqual(W.earlyVoteLead(three).leaders,['甲党']);assert.deepEqual(W.earlyVoteLead(three,{aggregateParty:true}).leaders,['乙党']);
 assert.equal(W.earlyVoteLead(three,{aggregateParty:true}).share,60);
});
