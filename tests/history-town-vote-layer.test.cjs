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
test('constituency-town profiles remain separate even when another constituency is missing',()=>{
 const a=entry('x',10,20),b=entry('y',5,10),full=Local.councilTownViewData(shard,{a,b});
 assert.equal(full.districtRows.length,2);
 assert.equal(full.districtProfiles['甲县|regional|甲乡|第1选举区'].valid_votes,10);
 assert.equal(full.districtProfiles['甲县|regional|甲乡|第2选举区'].valid_votes,5);
 assert.equal(full.districtProfiles['甲县|regional|甲乡|第1选举区'].registered_voters,20);
 const partial=Local.councilTownViewData(shard,{a});
 assert.equal(partial.districtRows.length,1);
 assert.equal(partial.districtProfiles['甲县|regional|甲乡|第2选举区'],undefined);
 const Workspace=require('../history-workspace.js'),snap={...shard,councilTownData:full};
 const result=Workspace.councilTownResult({snapshot:snap},{year:2022,county:'甲县',area:'甲乡',electorate:'regional'});
 assert.equal(result.result.contests.length,2);
 assert.ok(result.result.candidacies.every(c=>c.vote_share===100));
 const csv=Workspace.councilTownCsv(snap,{county:'甲县',focus:'district:regional|第2选举区'});
 assert.match(csv,/第2选举区/);assert.doesNotMatch(csv,/第1选举区/);assert.match(csv,/100.00%/);
});
test('legislative township CSV denominators distinguish original constituencies',()=>{
 const Data=require('../history-legislative-data.js');
 const rows=[{level:'town',county:'甲县',town:'甲乡',district:'第1选举区',electorate:'regional',name:'甲',party:'A',votes:10,number:'1'},{level:'town',county:'甲县',town:'甲乡',district:'第2选举区',electorate:'regional',name:'乙',party:'B',votes:5,number:'1'}];
 const snapshot={office:'legislative',year:2024,legislativeTownRows:rows,rows:[]};
 const csv=Data.exportCsv(snapshot,{level:'town',county:'甲县',electorate:'regional'});
 assert.equal((csv.match(/100\.00%/g)||[]).length,2);
 assert.match(csv,/第1选举区/);assert.match(csv,/第2选举区/);
 const only=Data.exportCsv(snapshot,{level:'town',county:'甲县',electorate:'regional',focus:'district:regional|第2选举区'});
 assert.doesNotMatch(only,/第1选举区/);assert.match(only,/第2选举区/);
});
