'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),W=require('../history-workspace.js'),E=require('../history-early-workspace.js'),Core=require('../history-core.js');
const g=(electorate)=>({electorate,registeredVoters:100,ballotsCast:80,validVotes:75,invalidVotes:5,turnout:80});
test('overlapping ballot groups have no misleading total cards; disjoint groups can retain legal aggregate',()=>{
 const groups=[g('regional'),g('party')],o={registeredVoters:200,ballotsCast:160,validVotes:150,invalidVotes:10,turnout:80,turnoutGroups:groups,separateBallots:true,candidateCount:9,electedCount:3};
 const cards=W.overviewCards(o);
 assert.equal(cards[0].value,'按票种分别统计');assert.equal(cards.some(c=>c.label==='选举人数'),false);
 const charts=W.overviewCharts(o,{office:'legislative',year:2024});
 assert.equal(charts.filter(c=>c.type==='electorate').length,2);assert.equal(charts[0].bars[0].percent,80);
 assert.ok(charts[0].subtitle.includes('有效票 75'));
 assert.equal(W.overviewCards({...o,separateBallots:false})[0].value,'200');
});
test('known zero, missing candidate tallies and invalid rates are distinct',()=>{
 assert.equal(Core.contestSummary({},[]).validVotes,null);
 assert.equal(Core.contestSummary({},[{votes:null}]).validVotes,null);
 assert.equal(Core.contestSummary({valid_votes:0},[]).validVotes,0);
 assert.equal(Core.contestSummary({},[{votes:0}]).validVotes,0);
 const c=W.overviewCards({registeredVoters:100,ballotsCast:80,validVotes:75,invalidVotes:8,turnout:80});
 assert.equal(c.find(x=>x.label==='有效率').value,'暂无资料');
 assert.equal(W.overviewCharts({registeredVoters:100,ballotsCast:80,validVotes:75,invalidVotes:8})[1].bars[0].percent,null);
});
test('early partial totals retain coverage and do not imply complete participation rates',()=>{
 const r={ballot:'regional',county:'甲县',district:'1',party:'甲党',elected:true,statistics:{registered_voters:100,ballots_cast:80,valid_votes:75,invalid_votes:5}};
 const o=E.earlyOverviewModel([r,{...r,county:'乙县',statistics:null,elected:null,reportedElected:true}]);
 assert.equal(o.validVotes,75);assert.equal(o.turnout,null);
 const cards=W.overviewCards(o);assert.equal(cards.find(c=>c.label==='有效率').value,'暂无资料');assert.ok(cards.find(c=>c.label==='有效票').detail.includes('部分合计'));
 assert.equal(W.overviewCharts(o,{office:'mayor'})[0].bars[0].percent,null);
 assert.equal(cards.find(c=>c.label==='表列当选人数').value,'2');
});
test('multi-contest by-election headlines are records accumulated across events',()=>{
 const c=W.overviewCards({accumulated:true,registeredVoters:200,ballotsCast:160,validVotes:150,invalidVotes:10,turnout:80,candidateCount:4,electedCount:2});
 assert.equal(c[0].label,'累计选举人数');assert.equal(c[1].label,'累计投票人数');assert.equal(c.at(-2).label,'累计当选人数');assert.equal(c.at(-1).label,'当选率');assert.equal(c.at(-1).value,'50.00%');
 assert.equal(c[2].value,'80.00%');
});
