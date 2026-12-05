'use strict';
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js'),r=n=>require('../sources/history-expansion/'+n+'.json');
const hs=r('nantou-1990-council-review'),ch=r('changhua-1989-1990-yearbook-review');
const coverage=(x=hs)=>C.council1990Coverage(r('council-yilan-1990-official'),r('council-taipei-1990-turnout'),undefined,r('council-kaohsiung-1990-official'),r('council-taipei-1990-official'),r('penghu-1990-review'),r('keelung-1989-1990-profiles-review'),r('tainan-1989-and-1990-yearbook-review'),r('keelung-1990-council-winners-review'),r('taitung-1990-local-winners-review'),r('tainan-1990-council-term-roster-review'),ch,null,null,null,x);
test('Nantou name, gender, and district roster reconcile without inventing candidature or votes',()=>{
 const o=coverage(),b=coverage(null),row=o.counties.find(c=>c.county==='南投县'),r=row.nantou1990Council;
 a.equal(row.status,'partial_verified');a.equal(row.rosterVerified,false);
 a.deepEqual(row.metrics.map(m=>[m.complete,m.total]),[[37,37],[37,37],[7,7]]);
 a.deepEqual(r.aggregate_as_printed,{members:37,male:29,female:8,newly_elected:20,reelected:17});
 a.equal(r.archive.oath.members_sworn_in_recorded_ceremony,18);
 a.deepEqual(r.districts.map(d=>d.names_as_printed.length),[9,7,5,6,8,1,1]);
 a.equal(o.all.candidates,b.all.candidates);a.equal(o.all.contests,b.all.contests);
});
test('Reject duplicate people and unsupported results or individual nominations',()=>{
 for(const fn of [x=>x.districts[0].names_as_printed[0]=x.districts[0].names_as_printed[1],
    x=>x.members[0].party='中國國民黨',x=>x.members[0].printed_sex='女',
    x=>x.valid_votes=123456,x=>x.archive.oath.members_sworn_in_recorded_ceremony=37]){
  const r=structuredClone(hs);fn(r);a.throws(()=>coverage(r),/南投县1990年议员原始名册核验失败/);
 }
});
test('Exclude jurisdictions with a different actual polling cycle, not actual 1990 gaps',()=>{
 const o=coverage();
 for(const county of ['台北市','原高雄市','金门县','连江县']) {
  a.equal(C.matrixEntry(o,county,1990,'council').status,'na');
  a.notEqual(C.matrixEntry(null,county,1994,'council').status,'na');
 }
 for(const county of ['桃园县','花莲县'])a.equal(C.matrixEntry(o,county,1990,'council').status,'unknown');
 a.equal(C.matrixEntry(o,'南投县',1990,'council').status,'partial_verified');
});
