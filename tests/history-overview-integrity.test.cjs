'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),E=require('../history-early-workspace.js'),W=require('../history-workspace.js'),B=require('../history-by-election-core.js');
const row={year:1989,ballot:'regional',county:'甲县',district:'1',party:'甲党',elected:true,votes:75,share:100,statistics:{registered_voters:100,ballots_cast:80,valid_votes:75,invalid_votes:5}};
test('Early overview reconciles duplicate profiles, separates polling years and excludes non-voting selections',()=>{
 const o=E.earlyOverviewModel([row,{...row,statistics:{...row.statistics,registered_voters:101}}]);
 assert.equal(o.registeredVoters,null);assert.equal(o.validVotes,75);assert.equal(o.turnout,null);assert.match(o.partial.registeredVoters,/冲突/);
 assert.equal(E.overview([row,{...row,year:1990}]).contests,2);
 const voting=E.earlyOverviewModel([row,{...row,ballot:'overseas',selectionOnly:true,statistics:null}]);
 assert.equal(voting.registeredVoters,100);assert.equal(voting.turnout,80);assert.equal(voting.turnoutGroups.length,1);assert.equal(voting.separateBallots,false);
 assert.equal(E.earlyVoteLead([row,{...row,votes:25,share:25,statistics:{...row.statistics,valid_votes:100}}]),null);
});
test('Offsetting inconsistent local figures cannot create apparently valid summary charts',()=>{
 const o=E.earlyOverviewModel([{...row,statistics:{registered_voters:50,ballots_cast:80,valid_votes:75,invalid_votes:6}},{...row,district:'2',statistics:{registered_voters:150,ballots_cast:70,valid_votes:65,invalid_votes:4}}]);
 assert.equal(o.turnout,null);assert.equal(W.overviewCards(o).find(x=>x.label==='有效率').value,'暂无资料');
 for(const chart of W.overviewCharts(o,{office:'council'}).slice(0,2))assert.equal(chart.bars[0].percent,null);
 const multiple={...o,turnoutGroups:[{...o,electorate:'regional'},{...o,electorate:'plains'}],separateBallots:true};for(const chart of W.overviewCharts(multiple,{office:'council'}).filter(c=>c.type==='electorate'))assert.ok(chart.bars.every(b=>b.percent===null));
});
const c={status:'district-results',candidates:[{name:'甲',votes:75,elected:true}],turnout:{electorate:100,ballots:80,valid:75,invalid:5}};
test('By-election overview retains provisional counts but does not promote their combined rate',()=>{
 const official=B.overviewData([c]).overview;assert.equal(official.turnout,80);assert.deepEqual(official.partial,{});
 const p={...c,turnout:null,partial_turnout:{...c.turnout,status:'secondary-primary-pending',reportedTurnoutPercent:80}};
 const mixed=B.overviewData([c,p]).overview;assert.equal(mixed.validVotes,150);assert.equal(mixed.turnout,null);assert.match(mixed.partial.validVotes,/待核/);assert.equal(W.overviewCharts(mixed)[0].bars[0].percent,null);
 const reported=B.overviewData([{...c,turnout:null,partial_turnout:{electorate:100,ballots:null,valid:null,invalid:null,status:'official-electorate-rate-only',reportedTurnoutPercent:80}}]).overview;assert.equal(reported.turnout,80);assert.equal(reported.ballotsCast,null);
 const town=B.overviewData([c],{sourceStatus:'mirror-votes-official-electorate',candidates:c.candidates,turnout:{electorate:100,ballots:null,valid:75,invalid:null}}).overview;assert.equal(town.registeredVoters,100);assert.equal(town.partial.registeredVoters,undefined);assert.match(town.partial.validVotes,/待核/);
});
