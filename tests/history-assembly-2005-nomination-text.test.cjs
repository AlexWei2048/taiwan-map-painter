'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js'),d=require('../assets/history-national-assembly-2005.json'),r=require('../sources/history-expansion/national-assembly-2005-nomination-text-staging.json');
test('2005 nomination text preserves official winners and avoids final rank claims',()=>{
 const out=C.analyze(d,'national-assembly'),before=JSON.stringify(out.counties),result=C.assembly2005NominationCoverage(out,r,d);
 assert.equal(result.all.metrics.find(m=>m.label==='完整提名名录及提名顺序').total,686);
 assert.equal(result.all.metrics.find(m=>m.label==='完整提名名录及提名顺序').complete,0);
 assert.equal(result.all.metrics.find(m=>m.label==='正式公告当选人名录').complete,300);
 assert.equal(result.all.stagedNomination.exactAnnouncementMatches,297);
 assert.equal(JSON.stringify(result.counties),before);
 const bad=structuredClone(r);bad.groups[0].nominees[0].nominationRank=1;assert.throws(()=>C.assembly2005NominationCoverage(out,bad,d));
 const bad2=structuredClone(r);bad2.groups[0].nominees[0].personalVotes=10;assert.throws(()=>C.assembly2005NominationCoverage(out,bad2,d));
});
