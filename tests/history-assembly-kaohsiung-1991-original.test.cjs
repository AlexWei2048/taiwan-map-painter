'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const c=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const b=require('../sources/history-expansion/national-assembly-1991-seat-distribution-staging.json');
const k=require('../sources/history-expansion/national-assembly-kaohsiung-1991-official.json');
const t=require('../sources/history-expansion/national-assembly-taipei-1991-official.json');
const y=require('../sources/history-expansion/national-assembly-yilan-1991-1996-official.json');
const start=()=>c.earlyAssemblyTaipei1991Coverage(b,t,c.earlyAssemblyOfficialCoverage(b,y,norm),norm);
const stat=(e,label)=>e.metrics.find(m=>m.label===label).complete;
test('only former Kaohsiung County gains 27 town profiles and 172 candidate vote cells',()=>{
 const base=start(),r=c.earlyAssemblyKaohsiung1991Coverage(b,k,base,norm);
 const county=c.matrixEntry(r,'高雄县',1991,'national-assembly');
 const city=c.matrixEntry(r,'原高雄市',1991,'national-assembly');
 assert.equal(county.status,'core');assert.deepEqual([county.contests,county.candidates,county.towns,county.townRows],[4,25,27,172]);
 assert.equal(city.candidates,0);assert(city.verificationReports.every(p=>!p.includes('kaohsiung-1991')));
 assert.deepEqual(k.countyRegionalStatistics,{valid_votes:512774,invalid_votes:8843,ballots_cast:521617,registered_voters:713756,received_not_cast:26});
 assert.equal(stat(county,'正式推荐政党'),21);assert.equal(stat(r.all,'区域席次汇总'),219);assert.equal(stat(r.all,'区域候选人完整票表'),13);
 assert.equal(stat(r.all,'少数民族及旧制不分区／侨选席次'),106);assert.equal(r.all.status,'conflict');
 assert.equal(c.matrixEntry(r,'新北市／台北县',1991,'national-assembly').townRows,225);
 assert.deepEqual(k.minorityCountyRosterOnly[1].nameVariant,{number:4,printedRoster:'謝正德',printedBulletin:'謝正福',status:'source-variant-kept',sourcePage:1,sourceBulletin:1});
});
test('Kaohsiung audit rejects scope leakage, manufactured evidence or miscounted ballots',()=>{
 for(const f of [
  a=>a.county='高雄市',
  a=>a.districts[0].towns[0].votes[0]++,
  a=>a.districts[1].towns[0].statistics.ballots_cast+=5,
  a=>a.districts[2].candidates[5].recommendedParty='中國國民黨',
  a=>a.minorityCountyRosterOnly[1].seats=3
 ]){
  const a=structuredClone(k);f(a);assert.throws(()=>c.earlyAssemblyKaohsiung1991Coverage(b,a,start(),norm));
 }
});
