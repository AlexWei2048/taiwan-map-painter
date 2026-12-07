'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),T=require('../history-trends.js');
const make=()=>{const office='mayor',county='甲县',names=['甲','乙'],parties=['甲党','乙党'];const contests=[{election_id:'e',contest_id:'c',county_name:county,district_name:county,valid_votes:200,seats:1}];const candidacies=names.map((candidate_name,i)=>({contest_id:'c',ballot_number:i+1,candidate_name,elected_official:i===0}));const rows=['甲乡','乙乡'].flatMap(town=>names.map((name,i)=>({type:office,level:'town',county,town,number:i+1,name,party:parties[i],votes:i===0?60:40,elected:false})));return {year:2014,elections:[{office,election_id:'e'}],contests,candidacies,rows,townProfiles:['甲乡','乙乡'].map(town=>({office,county,town,valid_votes:100}))}};
const conf={office:'mayor',county:'甲县',level:'town',metric:'share'};
const both=(s,opts=conf)=>[T.mapTrend(s,opts),T.localPartyVoteShares(s,opts)[0]];
test('whole scope and focused local trends reconcile independent denominator and candidate roster',()=>{
 const s=make();assert.ok(both(s).every(r=>r.complete&&r.valid===200));
 assert.ok(both(s,{...conf,focus:'甲乡'}).every(r=>r.complete&&r.valid===100));
 for(const bad of [{...s,rows:s.rows.slice(0,2)},{...s,rows:[...s.rows,s.rows[0]]},{...s,townProfiles:[{...s.townProfiles[0],valid_votes:99},s.townProfiles[1]]},{...s,contests:[{...s.contests[0],valid_votes:201}]}])assert.ok(both(bad).every(r=>!r.complete&&r.valid===null));
 assert.ok(both({...s,townProfiles:[]}).every(r=>r.complete));
 assert.ok(both({...s,townProfiles:[]},{...conf,focus:'甲乡'}).every(r=>!r.complete));
});
test('partial township archive does not imply a complete national or county trend',()=>{
 const s=make();s.elections[0]={office:'township',election_id:'e',coverage:'partial',counties:['甲县']};s.rows=s.rows.slice(0,2).map(r=>({...r,type:'township',elected:r.number===1}));s.contests[0]={...s.contests[0],district_name:'甲乡',valid_votes:100};s.partialTownshipReturns=[{county:'甲县'}];
 const q={office:'township',level:'town',metric:'share'};
 assert.ok(both(s,q).every(r=>!r.complete));
 assert.ok(both(s,{...q,county:'甲县'}).every(r=>!r.complete));
 assert.ok(both(s,{...q,county:'甲县',focus:'甲乡'}).every(r=>r.complete&&r.valid===100));
});
