'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-core.js'),W=require('../history-workspace.js'),fs=require('node:fs');
test('Missing-stat notice checks actual ballot groups instead of an intentionally absent aggregate',()=>{
 const group={registeredVoters:100,ballotsCast:80,validVotes:75,invalidVotes:5},o={separateBallots:true,turnoutGroups:[{...group,electorate:'regional'},{...group,electorate:'party'}],registeredVoters:null,ballotsCast:null,validVotes:null,invalidVotes:null};
 assert.deepEqual(W.overviewMissingStats(o),[]);assert.deepEqual(W.overviewMissingStats({...o,turnoutGroups:[group,{...group,invalidVotes:null}]}),['无效票']);assert.deepEqual(W.overviewMissingStats({...o,turnoutGroups:[group,{...group,partial:{validVotes:'待核'}}]}),['有效票']);
 assert.deepEqual(W.overviewMissingStats({registeredVoters:0,ballotsCast:0,validVotes:0,invalidVotes:0}),[]);
});
test('County overview never shows candidate totals for a non-election or borrows the national data',()=>{
 const snap={"schemaVersion":2,"year":1994,"elections":[{"election_id":"1994-township","office":"township","year":1994},{"election_id":"1994-mayor","office":"mayor","year":1994}],"contests":[{"contest_id":"t1","election_id":"1994-township","county_id":"a","county_name":"甲县","district_name":"甲乡","electorate":"regional","seats":1},{"contest_id":"m1","election_id":"1994-mayor","county_id":"b","county_name":"乙市","district_name":"乙市","electorate":"regional","seats":1}],"candidacies":[]};
 const x=W.overviewRegionData(C.index(snap),{year:1994,office:'township',scope:'county',county:'乙市'});
 assert.equal(x.noElection,true);assert.equal(x.overview.hidePeopleMetrics,true);assert.equal(W.overviewCards(x.overview).some(c=>c.group==='people'),false);
 assert.equal(W.overviewRegionData(C.index(snap),{year:1994,office:'township',scope:'county',county:'丙市'}),null);
 const src=fs.readFileSync('history-workspace.js','utf8');assert.match(src,/if\(state\.county\)return overviewRegionData\(indexed,\{\.\.\.state,scope:'county'\}\)/);
});
test('Both overview shortcuts navigate to the overview and both CSV controls disclose complete-scope export',()=>{
 for(const path of ['map-workspace-layout.js','history-by-election-ui.js'])assert.match(fs.readFileSync(path,'utf8'),/查看选举概况 ↓/);
 for(const path of ['history-workspace.js','history-by-election-ui.js'])assert.match(fs.readFileSync(path,'utf8'),/不受候选人搜索、政党筛选或分页影响/);
});
