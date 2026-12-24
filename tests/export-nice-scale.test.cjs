'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),C=require('../election-core.js');
test('whole-unit export map scale bars prefer readable multiples without distorting distance',()=>{
 for(const px of [.2,1,3,10,28.34,44.66,60,128,200,2000,20000]){
  const km=C.niceScaleDistance(px,100),unit=km>=1?km:km*1000;
  A.ok(Math.abs(unit-Math.round(unit))<1e-8,'integer metres or kilometres');
  A.ok(km*px>=60&&km*px<=145.00001,'bar remains close to the intended physical width');
 }
 A.equal(C.niceScaleDistance(28.34,120),5);
 A.equal(C.niceScaleDistance(16.6,120),7);
 A.equal(C.niceScaleDistance(44.66,100),2);
 A.equal(C.niceScaleDistance(2000,100),.05);
 A.equal(C.niceScaleDistance(28.34,100,115),4);
});
