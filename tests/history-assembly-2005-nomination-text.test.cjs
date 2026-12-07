'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js'),d=require('../assets/history-national-assembly-2005.json'),r=require('../sources/history-expansion/national-assembly-2005-nomination-text-staging.json');
test('2005 nomination text preserves official winners and avoids final rank claims',()=>{
 const legacy=structuredClone(d);delete legacy.nominationRosterStatus;for(const l of legacy.lists)delete l.nominees;
 const out=C.analyze(legacy,'national-assembly'),before=JSON.stringify(out.counties),result=C.assembly2005NominationCoverage(out,r,legacy);
 assert.equal(result.all.metrics.find(m=>m.label==='完整提名名录及提名顺序').total,686);
 assert.equal(result.all.metrics.find(m=>m.label==='完整提名名录及提名顺序').complete,0);
 assert.equal(result.all.metrics.find(m=>m.label==='正式公告当选人名录').complete,300);
 assert.equal(result.all.stagedNomination.exactAnnouncementMatches,297);
 assert.equal(JSON.stringify(result.counties),before);
 const bad=structuredClone(r);bad.groups[0].nominees[0].nominationRank=1;assert.throws(()=>C.assembly2005NominationCoverage(out,bad,legacy));
 const bad2=structuredClone(r);bad2.groups[0].nominees[0].personalVotes=10;assert.throws(()=>C.assembly2005NominationCoverage(out,bad2,legacy));
});

test('verified final nomination roster is not downgraded by earlier staging evidence',()=>{const out=C.analyze(d,'national-assembly'),before=JSON.stringify(out.counties),result=C.assembly2005NominationCoverage(out,r,d);assert.equal(result.all.rosterVerified,true);assert.equal(result.all.metrics.find(m=>m.label==='完整提名名录及提名顺序').complete,686);assert.equal(result.all.metrics.find(m=>m.label==='正式公告当选人名录').complete,300);assert.equal(JSON.stringify(result.counties),before);assert.equal(result.all.status,'core');});
