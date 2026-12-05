'use strict';
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js');
const r=n=>require('../sources/history-expansion/'+n+'.json'),keelung=r('keelung-1989-1990-profiles-review'),book=r('tainan-1989-and-1990-yearbook-review');
const mayor=(b=book)=>C.earlyLocalCoverage(r('mayor-1989-secondary-staging'),'mayor',undefined,r('taipei-1989-provincial-mayor-bulletin'),r('mayor-kaohsiung-1989-official'),r('mayor-yilan-1989-official'),r('mayor-taipei-1989-official'),r('mayor-1989-provincial-winners-p411'),r('mayor-pingtung-1989-official'),r('mayor-1989-incumbents-review'),r('penghu-mayor-1989-and-1993-review'),r('mayor-1989-four-local-winner-evidence'),r('mayor-1989-final-three-winner-evidence'),keelung,b);
const council=(b=book)=>C.council1990Coverage(r('council-yilan-1990-official'),r('council-taipei-1990-turnout'),undefined,r('council-kaohsiung-1990-official'),r('council-taipei-1990-official'),r('penghu-1990-review'),keelung,b);
const metric=(e,l)=>e.metrics.find(x=>x.label===l);
const city=x=>x.counties.find(c=>c.county==='原台南市');
test('Original Tainan mayor profiles supplement existing candidate votes without merging later geography',()=>{
 const prev=mayor(null),after=mayor(),k=city(after);
 a.equal(after.all.candidates,prev.all.candidates);
 a.equal(after.all.towns,prev.all.towns);
 a.equal(metric(after.all,'正式当选人').complete,21);
 a.equal(metric(after.all,'县市完整投票统计').complete,metric(prev.all,'县市完整投票统计').complete+1);
 const profiles=after.counties.filter(x=>x.tainanEarlyProfile);
 a.deepEqual(profiles,[k]);a.equal(k.candidates,4);
 a.equal(metric(k,'原台南市市长年报四项投票统计').complete,4);
 a.deepEqual(Object.values(k.tainanEarlyProfile.archive.profile),[417636,313869,302371,11498,6,'75.15']);
});
test('Original Tainan council totals keep vote-date and rate evidence distinct and add no nominee rows',()=>{
 const prev=council(null),after=council(),k=city(after);
 for(const f of ['contests','candidates','towns','townRows']){a.equal(prev.all[f],after.all[f]);a.equal(k[f],0);}
 a.equal(after.counties.filter(x=>x.tainanEarlyProfile).length,1);
 a.equal(k.status,'partial_verified');
 a.equal(metric(k,'原台南市议员年报四项投票统计').complete,4);
 a.deepEqual(Object.values(k.tainanEarlyProfile.archive.profile),[418597,304176,298328,5848,1,'72.67']);
 a.equal(metric(k,'年报列参选人数（非候选人名录）').complete,91);
 a.equal(metric(k,'年报列当选人数（非姓名或席额）').complete,40);
 a.equal(k.tainanEarlyProfile.archive.date,'1990-01-20');
 a.deepEqual(k.tainanEarlyProfile.archive.source_pages,[109,110]);
 a.deepEqual(k.tainanEarlyProfile.archive.printed_pages,[94,95]);
 a.deepEqual(k.tainanEarlyProfile.archive.date_as_printed,[79,2,20]);
 a.equal(k.tainanEarlyProfile.archive.chronicle.approximated_turnout_percent,'73.01');
});
test('Original Tainan evidence fails closed on population, wrong period, source date or denominator drift',()=>{
 for(const [run,mutate] of [[mayor,x=>x.geography='current-city'],[mayor,x=>x.mayor.profile.ballots_cast+=6],
    [council,x=>x.council.date='1990-02-20'],[council,x=>x.council.chronicle.date='1990-02-20'],[council,x=>x.council.profile.published_turnout_percent='73.01']]){
  const x=structuredClone(book);mutate(x);a.throws(()=>run(x),/原台南市历史年报范围或对账有误/);
 }
});
