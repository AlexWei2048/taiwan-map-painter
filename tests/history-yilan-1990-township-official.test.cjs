'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js'),L=require('../history-local.js');
const y=require('../sources/history-expansion/township-yilan-1990-official.json'),t=require('../sources/history-expansion/township-taipei-1990-official.json');
test('1990 township archives keep each county and source party-column definition separate',()=>{
 const r=C.township1990Coverage(t,y),e=C.matrixEntry(r,'宜兰县',1990,'township'),tp=C.matrixEntry(r,'台北县',1990,'township');
 assert.deepEqual([r.all.contests,r.all.candidates,e.contests,e.candidates,tp.contests,tp.candidates],[41,111,12,33,29,78]);
 assert.equal(r.all.status,'partial');assert.equal(e.status,'partial_verified');assert.equal(e.archiveDisplay.party,'推荐政党');
 assert.equal(tp.archiveTownships[0].candidates[1].affiliation_as_printed,'無');
 assert.equal(e.archiveTownships[0].candidates[0].nomination_as_printed,null);
 assert.equal(e.archiveTownships[6].candidates[0].gender,null);
 assert.equal(e.archiveTownships[11].candidates[0].gender,'男');
 assert.equal(L.years('township',true).includes(1990),false);
 const metric=Object.fromEntries(e.metrics.map(m=>[m.label,[m.complete,m.total]]));
 assert.deepEqual(metric['性别'],[32,33]);assert.deepEqual(metric['现任身份'],[3,33]);assert.deepEqual(metric['明示推荐政党'],[12,33]);assert.deepEqual(metric['四项独立投票统计'],[0,12]);
});
test('1990 Yilan township statistics cannot be conflated with same-day council district 4',()=>{
 const r=C.yilanTownship1990Coverage(y), ro=y.towns[1];
 assert.equal(ro.candidate_vote_sum,23286);assert.equal(ro.candidates.find(c=>c.elected).name,'陳國賢');
 assert(r.coverageNotes.some(n=>n.includes('39,499')&&n.includes('24,172')&&n.includes('61.20%')));
 for(const modify of [a=>{a.luodong_chronicle.ballots_cast=24498},a=>{a.luodong_chronicle.invalid_votes=886},
  a=>{a.towns[6].candidates[0].gender='女'},a=>{a.towns[6].candidates[0].nomination_as_printed='無'},
  a=>{a.towns[11].candidates[0].pdf_page=1},a=>{a.date='1986-02-01'}]){
  const a=structuredClone(y);modify(a);assert.throws(()=>C.yilanTownship1990Coverage(a));
 }
});

test('Luodong 1990 incumbent fields use exact historical term and three unchanged official rows',()=>{
 const A=require('../history-early-local-archive.js'), e=C.yilanTownship1990Coverage(y), rows=A.records({office:'township',year:1990,counties:[e]}), target=rows.filter(x=>/^[羅罗]东镇$/.test(x.district));
 assert.equal(rows.length,33);assert.equal(target.length,3);assert.deepEqual(target.map(x=>x.votes),[5493,9245,8548]);assert(target.every(x=>x.incumbent===false&&x.incumbentSource.officeholder==='黃義聯'));assert.equal(rows.filter(x=>x.incumbent!==null).length,3);
 const copy=structuredClone(y);copy.luodong_chronicle.incumbent_review.officeholder='陳國賢';assert.throws(()=>C.yilanTownship1990Coverage(copy));
});
