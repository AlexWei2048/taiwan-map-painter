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
