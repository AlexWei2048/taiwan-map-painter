'use strict';
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js'),r=n=>require('../sources/history-expansion/'+n+'.json');
const hs=r('chiayi-city-1990-council-review'),ch=r('changhua-1989-1990-yearbook-review');
const coverage=(x=hs)=>C.council1990Coverage(r('council-yilan-1990-official'),r('council-taipei-1990-turnout'),undefined,r('council-kaohsiung-1990-official'),r('council-taipei-1990-official'),r('penghu-1990-review'),r('keelung-1989-1990-profiles-review'),r('tainan-1989-and-1990-yearbook-review'),r('keelung-1990-council-winners-review'),r('taitung-1990-local-winners-review'),r('tainan-1990-council-term-roster-review'),ch,null,null,x);
test('Chiayi contemporaneous biographies resolve the missing name without adding candidate returns',()=>{
 const o=coverage(),b=coverage(null),x=o.counties.find(c=>c.county==='嘉义市');
 a.equal(x.status,'partial_verified');a.equal(x.rosterVerified,false);
 a.deepEqual(x.metrics.map(m=>[m.complete,m.total]),[[22,22],[22,22]]);
 a.deepEqual(hs.members.filter(x=>x.printed_sex==='女').map(x=>x.name),['鄭秀英','郭美玲','張說']);
 a.equal(hs.members.find(x=>x.name==='呂金山').printed_page,9);
 a.equal(o.all.candidates,b.all.candidates);a.equal(o.all.contests,b.all.contests);
});
test('Do not count names twice or accept inferred fields or wrong page provenance',()=>{
 for(const mutate of [x=>x.members[5].printed_page=8,x=>x.members[5].votes=123,
   x=>x.members[5].name=x.members[4].name,x=>x.members[5].printed_sex='女']){
  const r=structuredClone(hs);mutate(r);a.throws(()=>coverage(r),/嘉义市1990年议员原始名册验证失败/);
 }
});
