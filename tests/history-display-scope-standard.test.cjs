'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const W=require('../history-workspace.js'),Core=require('../history-core.js');
test('vote-reporting geography hides legal constituency people metrics without mutating source counts',()=>{
 const overview={registeredVoters:100,ballotsCast:60,validVotes:59,invalidVotes:1,turnout:60,candidateCount:5,electedCount:1,peopleMetrics:[{label:'全域当选人数',value:1}],hidePeopleMetrics:true};
 assert.equal(W.overviewCards(overview).length,6);
 assert.equal(W.overviewCharts(overview).some(c=>c.type==='candidates'),false);
 assert.equal(overview.electedCount,1);
 assert.equal(W.overviewCards({...overview,hidePeopleMetrics:false}).length,7);
});
test('explicit council focus uses the legal district and electorate; stale or ambiguous focus is not selected',()=>{
 const snapshot={schemaVersion:2,year:2022,elections:[{election_id:'2022-council',year:2022,office:'council'}],contests:[
  {contest_id:'r1',election_id:'2022-council',county_id:'a',county_name:'甲县',district_name:'第1选举区',electorate:'regional',registered_voters:100,ballots_cast:50,valid_votes:50,invalid_votes:0},
  {contest_id:'p1',election_id:'2022-council',county_id:'a',county_name:'甲县',district_name:'第1选举区',electorate:'plains',registered_voters:20,ballots_cast:10,valid_votes:10,invalid_votes:0}
 ],candidacies:[]};
 const indexed=Core.index(snapshot),selection={office:'council',year:2022,electorate:'all',county:'甲县',level:'district'};
 const find=focus=>W.focusedOverviewTarget(indexed,selection,{scale:'district',focus});
 assert.deepEqual(find('district:plains|第1选举区'),{scope:'district',county:'甲县',area:'p1'});
 assert.deepEqual(find('district:regional|第1选举区'),{scope:'district',county:'甲县',area:'r1'});
 assert.equal(find('第1选举区').scope,'county');
 assert.equal(find('district:mountain|第9选举区').scope,'county');
 assert.equal(find('').scope,'county');
 const selected=W.overviewRegionData(indexed,{...selection,...find('district:plains|第1选举区')});
 assert.equal(selected.result.contests.length,1);
 assert.equal(selected.overview.registeredVoters,20);
});
