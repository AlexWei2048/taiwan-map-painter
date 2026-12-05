'use strict';
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js');
const r=n=>require('../sources/history-expansion/'+n+'.json'),book=r('keelung-1989-1990-profiles-review');
const mayor=(b=book)=>C.earlyLocalCoverage(r('mayor-1989-secondary-staging'),'mayor',undefined,r('taipei-1989-provincial-mayor-bulletin'),r('mayor-kaohsiung-1989-official'),r('mayor-yilan-1989-official'),r('mayor-taipei-1989-official'),r('mayor-1989-provincial-winners-p411'),r('mayor-pingtung-1989-official'),r('mayor-1989-incumbents-review'),r('penghu-mayor-1989-and-1993-review'),r('mayor-1989-four-local-winner-evidence'),r('mayor-1989-final-three-winner-evidence'),b);
const council=(b=book)=>C.council1990Coverage(r('council-yilan-1990-official'),r('council-taipei-1990-turnout'),undefined,r('council-kaohsiung-1990-official'),r('council-taipei-1990-official'),r('penghu-1990-review'),b);
const m=(e,l)=>e.metrics.find(x=>x.label===l);
test('Keelung 1989 statistics reconcile to the existing three candidates without changing winner or vote coverage',()=>{
 const prev=mayor(null),after=mayor(),k=after.counties.find(c=>c.keelungEarlyProfile);
 a.equal(after.all.candidates,prev.all.candidates);a.equal(after.all.towns,107);a.equal(m(after.all,'正式当选人').complete,21);
 a.equal(m(after.all,'县市完整投票统计').complete,m(prev.all,'县市完整投票统计').complete+1);
 a.equal(m(k,'基隆市长年报四项投票统计').complete,4);a.equal(k.keelungEarlyProfile.archive.profile.received_not_cast,9);
 for(const f of [x=>x.mayor.profile.ballots_cast+=9,x=>x.mayor.candidate_votes_verified_elsewhere[0]='王拓:66000',x=>x.mayor.date='1993-11-27']){const q=structuredClone(book);f(q);a.throws(()=>mayor(q),/基隆市统计年报对账错误/);}
});
test('Keelung 1990 profiles are explicitly city totals, without manufacturing districts, roster or nominees',()=>{
 const prev=council(null),after=council(),k=after.counties.find(c=>c.keelungEarlyProfile);
 a.equal(after.all.candidates,prev.all.candidates);a.equal(after.all.contests,prev.all.contests);
 a.equal(k.contests,0);a.equal(k.candidates,0);a.equal(k.towns,0);
 a.equal(m(k,'年报列参选人数（非候选人名录）').complete,58);
 a.equal(m(k,'年报列当选人数（非姓名或席额）').complete,28);
 a.equal(k.keelungEarlyProfile.archive.profile.valid_votes,130475);
 for(const f of [x=>x.council.source_pages=[31,32],x=>x.council.winners_female_count=2,x=>x.council.profile.invalid_votes=2630]){const q=structuredClone(book);f(q);a.throws(()=>council(q),/基隆市统计年报对账错误/);}
});
