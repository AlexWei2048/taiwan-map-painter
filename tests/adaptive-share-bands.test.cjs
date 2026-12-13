const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../election-core.js');
const hue='#008800';
test('share ceiling follows visible data without treating missing as zero',()=>{
 assert.equal(C.shareCeiling([null,NaN,0,12.3]),15);
 assert.equal(C.shareCeiling([2.1,3.4]),4);
 assert.equal(C.shareCeiling([55.1]),60);
 assert.equal(C.shareCeiling([100]),100);
 assert.equal(C.shareCeiling([null,NaN,0]),5);
});
test('low share bands use absolute percentage-point cuts and distinct zero/missing',()=>{
 const rows=C.bands(hue,0,15,'share');
 assert.deepEqual(rows.map(r=>r.start),[0,0,5,10]);
 assert.equal(C.band(hue,5,0,15,'share').start,5);
 assert.equal(C.band(hue,10,0,15,'share').start,10);
 assert.notEqual(C.shade(hue,2,0,15,'share'),C.shade(hue,12,0,15,'share'));
 assert.notEqual(C.shade(hue,0,0,15,'share'),C.shade(hue,null,0,15,'share'));
 assert.equal(C.band(hue,1,0,1,'share').label,'>0%');
});
test('cross-election full range has common fixed thresholds',()=>{
 assert.deepEqual(C.bands(hue,0,100,'share').map(r=>r.start),[0,0,10,20,30,40,50,60,70,80,90]);
 assert.equal(C.band(hue,45,0,100,'share').start,40);
});
