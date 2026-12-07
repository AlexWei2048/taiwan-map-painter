'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../history-core.js'),T=require('../history-trends.js');
test('seat list sorts by seats and then actual vote share, missing is last',()=>{
 const input=[{party:'甲',count:4,share:'9.24%'},{party:'乙',count:4,share:'11.19%'},{party:'丙',count:30,share:'41.11%'},{party:'丁',count:4,share:'得票率暂无资料'}];
 assert.deepEqual(C.seatLegendOrder(input).map(e=>e.party),['丙','乙','甲','丁']);
});
test('shared hemicycle uses one dot per seat and majority only for reconciled seats',()=>{
 const entries=[{party:'甲',count:30},{party:'乙',count:21},{party:'丙',count:4},{party:'丁',count:4},{party:'戊',count:1},{party:'己',count:1}];
 assert.deepEqual(C.seatLegendSummary(entries,61),{known:61,complete:true,majority:31});
 assert.equal(C.seatLegendSummary(entries,62).majority,null);
 assert.equal(C.seatLegendSummary(entries,null).majority,null);
 assert.equal(C.parliamentPoints(61).length,61);assert.deepEqual(C.parliamentPoints(61),T.parliamentPoints(61));
});

test('shared seat chart keeps captions and bar below the dot arc at all supported sizes',()=>{for(const [width,height,font] of [[320,120,12],[340,160,14],[420,210,18],[600,300,25]]){const q=C.seatLegendGeometry({width,height,font});assert(q.cy<q.totalY-font*.6);assert(q.totalY<q.majorityY);assert(q.majorityY<q.barY);assert(q.barY+q.barH<=height);}});
test('archive party display merges explicit aliases only and does not interpret ditto as a party',()=>{for(const p of ['無','无','无党籍','無黨籍','连署'])assert.equal(C.archiveParty(p),'无党籍');for(const p of ['中國國民黨推薦','中国国民党推荐','国民党','中国国民党'])assert.equal(C.archiveParty(p),'中国国民党');for(const p of ['〃','″','同上','',null,'政党资料缺失'])assert.equal(C.archiveParty(p),'');assert.equal(C.archiveParty('工党'),'工党');assert.equal(C.archiveParty('劳动党'),'劳动党');});
