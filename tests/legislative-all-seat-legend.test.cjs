'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),Core=require('../history-core.js'),Trends=require('../history-trends.js'),Party=require('../history-legislative-party.js');
test('official all-ballot seat model is shared with historical trends and reconciles 2024',()=>{
 const s=require('../assets/history-legislative-2024.json'),list=Party.build(2024,s),a=Core.allLegislativeSeats(s,list);
 assert.equal(a.complete,true);assert.equal(a.total,113);
 assert.deepEqual(a.parties,Object.assign(Object.create(null),{'中国国民党':52,'民主进步党':51,'台湾民众党':8,'无党籍':2}));
 assert.deepEqual(Trends.allLegislativeSeats(s,list),a);
 assert.equal(Core.seatLegendSummary(Object.entries(a.parties).map(([party,count])=>({party,count})),113).majority,57);
 assert.equal(Core.allLegislativeSeats(s,{...list,matchesOfficial:false}).complete,false);
});
test('leading units distinguish administrative areas and electoral constituencies',()=>{
 assert.equal(Core.leadingAreaUnit('county'),'个县市');assert.equal(Core.leadingAreaUnit('town'),'个乡镇市区');assert.equal(Core.leadingAreaUnit('district'),'个选区');assert.equal(Core.leadingAreaUnit('town',true),'个乡镇市区分选区');
});
