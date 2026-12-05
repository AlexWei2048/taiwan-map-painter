'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),Coverage=require('../history-coverage.js'),d=require('../assets/history-provincial-council-1994.json'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
test('provincial council coverage includes minority seats once and reports partial geography',()=>{
 const c=Coverage.analyze(d,'provincial-council',norm);
 assert.equal(c.all.contests,24);assert.equal(c.all.candidates,176);assert.equal(c.all.towns,336);assert.equal(c.all.townRows,3168);assert.equal(c.all.status,'partial');assert.equal(c.all.dataStatus,'partial');assert.equal(c.all.verificationStatus,'partial');const taipei=Coverage.matrixEntry(c,'新北市／台北县',1994,'provincial-council');assert.equal(taipei.status,'core');assert.equal(taipei.rosterVerified,true);assert(taipei.coverageNotes.some(n=>n.includes('180票')&&n.includes('1,526,644')));
 assert.equal(c.counties.length,21);assert.equal(c.counties.reduce((n,x)=>n+x.contests,0),21);assert.equal(c.counties.reduce((n,x)=>n+x.candidates,0),166);
 assert.equal(Coverage.matrixEntry(c,'金门县',1994,'provincial-council').status,'na');
 assert.equal(Coverage.matrixEntry(c,'原高雄市',1994,'provincial-council').status,'na');
 assert.equal(Coverage.matrixEntry(c,'原高雄县',1994,'provincial-council').status,'core');
 assert.equal(c.all.metrics.find(m=>m.label==='选区范围及乡镇候选人得票').complete,21);
 assert.equal(c.all.metrics.find(m=>m.label==='选区范围及乡镇候选人得票').total,24);
});
