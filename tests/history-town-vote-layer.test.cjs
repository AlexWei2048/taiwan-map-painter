'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),Local=require('../history-local.js');
const shard={year:2022,elections:[{office:'council',election_id:'e'}],contests:[{contest_id:'a',election_id:'e',county_name:'甲县',electorate:'regional',district_name:'第1选举区',scope_names:['甲乡'],valid_votes:10},{contest_id:'b',election_id:'e',county_name:'甲县',electorate:'regional',district_name:'第2选举区',scope_names:['甲乡'],valid_votes:5}],candidacies:[{contest_id:'a',candidacy_id:'x',ballot_number:1,candidate_name:'甲',party_name:'A',votes:10,elected_official:true},{contest_id:'b',candidacy_id:'y',ballot_number:1,candidate_name:'乙',party_name:'B',votes:5,elected_official:true}]};
const entry=(id,v,p)=>({rows:[{candidacy_id:id,ballot_number:1,town:'甲乡',votes:v}],town_profiles:p?[{town:'甲乡',valid_votes:v,registered_voters:p,ballots_cast:v+1,invalid_votes:1}]:[]});
test('split township combines verified ballots and never counts missing as zero',()=>{
 const a=entry('x',10,20),b=entry('y',5,10),full=Local.councilTownViewData(shard,{a,b});
 assert.equal(full.rows.length,2);assert.equal(full.profiles['甲县|regional|甲乡'].valid_votes,15);assert.equal(full.profiles['甲县|regional|甲乡'].registered_voters,30);assert.ok(full.rows.every(r=>r.elected));
 assert.equal(Local.councilTownViewData(shard,{a}).rows.length,0);assert.equal(Local.councilTownViewData(shard,{a,b:entry('y',5)}).profiles['甲县|regional|甲乡'].registered_voters,null);
 assert.equal(Local.councilTownViewData(shard,{a,b:entry('y',4)}).rows.length,0);
});
test('2026 raw rows must reconcile to every original candidate',()=>{
 const v={...shard,year:2026,rows:[{type:'council',level:'town',candidateId:'x',number:'1',town:'甲乡',votes:10},{type:'council',level:'town',candidateId:'y',number:'1',town:'甲乡',votes:5}]};
 assert.equal(Local.councilTownViewData(v).rows.length,2);assert.equal(Local.councilTownViewData({...v,rows:v.rows.slice(0,1)}).rows.length,0);
});