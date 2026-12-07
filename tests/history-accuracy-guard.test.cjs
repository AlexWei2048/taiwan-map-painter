'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const H=require('../history-core.js'),O=require('../history-observation-core.js'),C=require('../history-compare.js');
const rows=[{votes:60,party_name:'甲党',elected_official:true},{votes:40,party_name:'無黨籍',elected_official:false}];
const snapshot=()=>({year:2022,elections:[{office:'mayor',election_id:'e'}],contests:[{election_id:'e',contest_id:'c',county_name:'甲县',district_name:'甲县',valid_votes:100,seats:1}],candidacies:rows.map(x=>({...x,contest_id:'c'})),rows:[]});
test('Shared contest summary does not calculate a lead from missing or conflicting votes, or turnout over 100 percent',()=>{
 assert.equal(H.contestSummary({valid_votes:100,registered_voters:125,ballots_cast:100},rows).margin,20);
 assert.equal(H.contestSummary({valid_votes:100,registered_voters:90,ballots_cast:100},rows).turnout,null);
 assert.equal(H.contestSummary({valid_votes:100,registered_voters:90,ballots_cast:-1},rows).turnout,null);
 assert.equal(H.contestSummary({valid_votes:100},[rows[0],{...rows[1],votes:null}]).margin,null);
 assert.equal(H.contestSummary({valid_votes:101},rows).leader,null);
 assert.equal(H.contestSummary({valid_votes:0},[{votes:0}]).validVotes,0);
 assert.equal(H.contestSummary({valid_votes:0},[{votes:0}]).margin,null);
 assert.equal(H.contestSummary({},[{votes:0}]).validVotes,0);
 assert.equal(H.contestSummary({valid_votes:100},[{...rows[0],votes:null},rows[1]]).winners.length,1);
});
test('Observation and comparison require independent valid-vote denominators; formal seats remain independent',()=>{
 const s=snapshot();assert.equal(O.model(s,'mayor').votes,100);assert.equal(C.summarize(s,'mayor','all').all.valid,100);
 s.contests[0].valid_votes=null;assert.equal(O.model(s,'mayor').votes,null);assert.equal(O.model(s,'mayor').seats,1);assert.equal(O.margins(s,'mayor').size,0);assert.equal(C.summarize(s,'mayor','all').all.complete,false);
 s.contests[0].valid_votes=0;s.candidacies.forEach(r=>r.votes=0);assert.equal(O.model(s,'mayor').votes,0);assert.equal(O.model(s,'mayor').parties[0].voteShare,null);
});
test('Party placeholders never become a party or independent nomination in statistical views',()=>{
 for(const p of ['—','不詳','政黨資料缺失','未提供','同上']){
  assert.equal(H.historicalParty(p),'政党资料缺失');const s=snapshot();s.candidacies[1].party_name=p;
  assert.equal(O.model(s,'mayor').votes,null);assert.equal(C.summarize(s,'mayor','all').all.complete,false);
 }
 assert.equal(O.model(snapshot(),'mayor').parties[1].party,'无党籍');
});

test('city administrative districts remain non-electoral even when their mayor contests are not in this cycle',()=>{for(const year of [2005,2009]){const s=require('../assets/history-local-'+year+'.json');assert.equal(H.townshipScopeStatus({snapshot:s,county:'台北市',town:'松山区'}),'not-held');assert.equal(H.townshipScopeStatus({snapshot:s,county:'高雄市'}),'not-held');assert.equal(H.townshipScopeStatus({snapshot:s,county:'高雄县',town:'桃源乡',hasVotes:true}),'recorded');}const partial={year:2014,elections:[{office:'township',election_id:'t',coverage:'partial'}],contests:[]};assert.equal(H.townshipScopeStatus({snapshot:partial,county:'台北市'}),'not-held');assert.equal(H.townshipScopeStatus({snapshot:partial,county:'高雄市',town:'桃源区'}),'unverified');assert.equal(H.townshipScopeStatus({snapshot:partial,county:'台中市',town:'和平区'}),'unverified');assert.equal(H.townshipScopeStatus({snapshot:partial,county:'未知县'}),'unverified');assert.equal(H.townshipScopeStatus({snapshot:partial,county:'台北市',hasVotes:true}),'recorded');});
