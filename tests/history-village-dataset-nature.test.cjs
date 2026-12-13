'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const Core=require('../history-observation-core.js');

const manifest={datasets:[
 {id:'township-legacy-regular',office:'township',year:2026,ballot:'regional'},
 {id:'township-explicit-regular',office:'township',year:2026,nature:'regular',ballot:'regional'},
 {id:'township-by-election',office:'township',year:2026,nature:'by-election',ballot:'regional'},
 {id:'council-regular',office:'council',year:2026,nature:'regular',ballot:'plains'},
 {id:'township-older',office:'township',year:2022,nature:'regular',ballot:'regional'}
]};

test('regular village overview excludes same-year by-election datasets and keeps legacy regular records',()=>{
 const rows=Core.selectVillageDatasets(manifest,'township',2026,'regular');
 assert.deepEqual(rows.map(x=>x.id),['township-legacy-regular','township-explicit-regular']);
});

test('by-election village overview selects only the requested election nature',()=>{
 const rows=Core.selectVillageDatasets(manifest,'township',2026,'by-election');
 assert.deepEqual(rows.map(x=>x.id),['township-by-election']);
});


test('cross-cycle county scope uses historical county names without mixing adjacent independent cities',()=>{
 assert.deepEqual(Core.overviewHistoricalCounties('台中市',2006),['台中市','台中县']);
 assert.deepEqual(Core.overviewHistoricalCounties('台中市',2010),['台中市']);
 assert.deepEqual(Core.overviewHistoricalCounties('高雄市',2006),['高雄市','高雄县']);
 assert.deepEqual(Core.overviewHistoricalCounties('新北市',2008),['台北县']);
 assert.deepEqual(Core.overviewHistoricalCounties('桃园市',2010),['桃园县']);
 assert.deepEqual(Core.overviewHistoricalCounties('桃园市',2014),['桃园市']);
 assert.deepEqual(Core.overviewHistoricalCounties('嘉义市',2006),['嘉义市']);
 assert.deepEqual(Core.overviewHistoricalCounties('新竹市',2006),['新竹市']);
 assert.equal(new Set(Core.overviewCounties).size,22);
 assert.equal(Core.overviewCountyKey('金門縣'),'金门');
 assert.equal(Core.overviewCountyKey('連江縣'),'马祖');
 assert.deepEqual(Core.overviewHistoricalCounties('台中市',2010,'2010-05-01'),['台中市','台中县']);
});
test('cross-cycle aggregation uses weighted ratios and never converts missing fields to zero',()=>{
 const a={registeredVoters:100,ballotsCast:80,validVotes:76,invalidVotes:4,turnout:80,validRate:95,candidateCount:2,electedCount:1};
 const b={registeredVoters:900,ballotsCast:450,validVotes:441,invalidVotes:9,turnout:50,validRate:98,candidateCount:3,electedCount:1};
 const result=Core.overviewCombineMetrics([a,b]);
 assert.equal(result.registeredVoters,1000);
 assert.equal(result.turnout,53);
 assert.equal(result.validRate,517/530*100);
 assert.equal(result.candidateCount,5);
 assert.equal(result.electedCount,2);
 const partial=Core.overviewCombineMetrics([a,{...b,registeredVoters:null,turnout:null,invalidVotes:null,validRate:null,electedCount:null}]);
 assert.equal(partial.registeredVoters,null);assert.equal(partial.turnout,null);assert.equal(partial.invalidVotes,null);assert.equal(partial.validRate,null);assert.equal(partial.electedCount,null);
 assert.equal(partial.validVotes,517);
 assert.equal(Core.overviewStrictSum([0,0]),0);assert.equal(Core.overviewStrictSum([0,null]),null);
 assert.equal(Core.overviewStrictSum([]),null);
});
