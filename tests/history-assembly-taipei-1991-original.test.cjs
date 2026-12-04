'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const basis=require('../sources/history-expansion/national-assembly-1991-seat-distribution-staging.json');
const y=require('../sources/history-expansion/national-assembly-yilan-1991-1996-official.json');
const t=require('../sources/history-expansion/national-assembly-taipei-1991-official.json');
const base=()=>C.earlyAssemblyOfficialCoverage(basis,y,norm),stat=(c,k)=>c.metrics.find(x=>x.label===k),count=(ds,k)=>ds.reduce((n,d)=>n+d.towns.reduce((s,t)=>s+t[k].length,0),0);
test('1991 Taipei County independently adds seven verified regional districts without changing 219 national regional seats',()=>{
 const c=C.earlyAssemblyTaipei1991Coverage(basis,t,base(),norm);
 const tai=C.matrixEntry(c,'新北市／台北县',1991,'national-assembly'),yl=C.matrixEntry(c,'宜兰县',1991,'national-assembly');
 assert.deepEqual([tai.status,tai.contests,tai.candidates,tai.towns,tai.townRows],['core',7,64,29,225]);
 assert.deepEqual([t.countyRegionalStatistics.registered_voters,t.countyRegionalStatistics.ballots_cast,t.countyRegionalStatistics.valid_votes,t.countyRegionalStatistics.invalid_votes,t.countyRegionalStatistics.received_not_cast],[1883958,1293625,1262475,31150,27]);
 assert.equal(stat(tai,'区域席次汇总').complete,31);assert.equal(stat(tai,'正式推荐政党').complete,60);assert.equal(stat(tai,'选举时现任').complete,0);
 assert.equal(stat(c.all,'区域席次汇总').complete,219);assert.equal(stat(c.all,'区域候选人完整票表').complete,9);assert.equal(stat(c.all,'区域选区投票统计').complete,7);
 assert.equal(c.all.status,'conflict');assert.equal(yl.status,'conflict');assert.equal(yl.townRows,66);
 assert.equal(tai.verificationReports.filter(f=>f.includes('taipei-1991')).length,1);
 assert.equal(yl.verificationReports.filter(f=>f.includes('taipei-1991')).length,0);
 assert.deepEqual(t.districts.flatMap(d=>d.candidates.filter(c=>c.winnerNote).map(c=>c.name)),['江惠貞','陳悅']);
});
test('1991 Taipei minority actual ballots close in all 58 township groups and add no winners or seats',()=>{
 const c=C.earlyAssemblyTaipei1991Coverage(basis,t,base(),norm);
 const tai=C.matrixEntry(c,'新北市／台北县',1991,'national-assembly');
 assert.equal(count(t.minorityLocalBreakdowns,'votes'),261);
 assert.equal(count(t.districts,'votes')+count(t.minorityLocalBreakdowns,'votes'),486);
 assert.equal(stat(tai,'少数民族乡镇投票统计（仅台北县）').complete,58);
 assert.deepEqual(t.minorityLocalBreakdowns.map(g=>[g.statistics.registered_voters,g.statistics.ballots_cast,g.statistics.valid_votes,g.statistics.invalid_votes,g.statistics.received_not_cast]),[[7417,2870,2729,141,2],[2222,978,936,42,0]]);
 const sh=t.minorityLocalBreakdowns[0].towns.find(x=>x.town==='石碇鄉');
 assert.equal(sh.statistics.registered_voters,0);assert(sh.votes.every(v=>v===0));
 assert.equal(stat(c.all,'少数民族及旧制不分区／侨选席次').complete,106);
 assert(!t.minorityLocalBreakdowns.some(g=>g.candidates.some(c=>'elected' in c)||'seats' in g));
});
test('Taipei archival validator rejects wrong votes, invented recommendations and minority seats',()=>{
 for(const change of [a=>{a.districts[0].towns[0].votes[0]++;},a=>{a.districts[0].candidates[0].bulletinPartyText='中國國民黨';},a=>{a.minorityLocalBreakdowns[0].seats=3;}]){
  const a=structuredClone(t);change(a);assert.throws(()=>C.earlyAssemblyTaipei1991Coverage(basis,a,base(),norm));
 }
});
test('1991 Taipei official nomination bulletin is separate from party, votes and incumbency',()=>{
 const result=C.earlyAssemblyTaipei1991Coverage(basis,t,base(),norm);
 const tai=C.matrixEntry(result,'新北市／台北县',1991,'national-assembly');
 assert.equal(stat(tai,'少数民族候选人公报正式推荐').complete,8);
 const cs=[...t.districts,...t.minorityLocalBreakdowns].flatMap(g=>g.candidates);
 assert.equal(cs.filter(c=>c.bulletinPartyText==='').length,5);
 for(const c of cs.filter(c=>c.bulletinPartyText==='')){
  assert.equal(c.printedParty,'無');assert.equal(c.recommendedParty,null);
 }
 assert.equal(t.districts[5].candidates[6].bulletinPartyText,'中國青年黨推薦');
 for(const mutate of [
  a=>a.sources.candidateBulletin[0].pdfPage=2,
  a=>a.sources.candidateBulletin[0].regionalDistricts=[1,2],
  a=>a.districts[2].candidates[4].recommendedParty='中國國民黨',
  a=>a.minorityLocalBreakdowns[0].candidates[0].bulletinPartyText='無'
 ]){
  const a=structuredClone(t);mutate(a);assert.throws(()=>C.earlyAssemblyTaipei1991Coverage(basis,a,base(),norm));
 }
});
