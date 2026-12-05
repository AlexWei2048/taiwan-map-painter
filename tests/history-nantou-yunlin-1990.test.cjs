'use strict';
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js'),r=n=>require('../sources/history-expansion/'+n+'.json');
const n=r('research/1990-nantou-yunlin/nantou-1990-council'),y=r('research/1990-nantou-yunlin/yunlin-1990-council-and-kouhu'),s=r('research/1990-nantou-yunlin/council-1990-applicability');
const council=(nt=n,yl=y)=>C.council1990Coverage(r('council-yilan-1990-official'),r('council-taipei-1990-turnout'),undefined,...Array(13).fill(null),nt,yl);
const town=(yl=y)=>C.township1990Coverage(r('township-taipei-1990-official'),r('township-yilan-1990-official'),undefined,null,null,null,null,yl);
test('Nantou and Yunlin term rosters add evidence without false candidate returns',()=>{
 const c=council(),b=council(null,null),nt=c.counties.find(x=>x.county==='南投县'),yl=c.counties.find(x=>x.county==='云林县');
 a.deepEqual(nt.metrics.map(x=>[x.complete,x.total]),[[37,37],[37,37],[7,7]]);a.deepEqual(yl.metrics.map(x=>[x.complete,x.total]),[[43,43]]);
 for(const x of [nt,yl]){a.equal(x.status,'partial_verified');a.equal(x.rosterVerified,false);a.equal(x.candidates,0);}
 a.equal(c.all.candidates,b.all.candidates);a.equal(c.all.contests,b.all.contests);
});
test('Kouhu profile remains township-only and not a complete result',()=>{
 const c=town(),b=town(null),x=c.counties.find(x=>x.county==='云林县');
 a.equal(x.earlyResearch.kind,'kouhu');a.deepEqual(x.metrics.map(m=>[m.complete,m.total]),[[4,4],[1,1]]);
 a.equal(x.rosterVerified,false);a.equal(c.all.candidates,b.all.candidates);a.equal(c.all.contests,b.all.contests);
});
test('Reject corrupted source or added inferred candidate fields',()=>{
 for(const mutate of [x=>x.members[0].votes=7,x=>x.members[0].printed_sex='女',x=>x.districts[0].names_as_printed[0]=x.districts[1].names_as_printed[0]]){const x=structuredClone(n);mutate(x);a.throws(()=>council(x),/研究证据核验失败/);}
 for(const mutate of [x=>x.council.seating_names[1]=x.council.seating_names[0],x=>x.council.members_as_printed=45]){const x=structuredClone(y);mutate(x);a.throws(()=>council(n,x),/研究证据核验失败/);}
 const x=structuredClone(y);x.kouhu.invalid_votes++;a.throws(()=>town(x),/研究证据核验失败/);
});
test('Four 1990 council cells are not applicable only to that date',()=>{
 a.equal(s.batch_date,'1990-01-20');a.equal(s.records.length,4);
 for(const name of ['台北市','原高雄市','金门县','连江县']){
  a.equal(C.matrixEntry({counties:[]},name,1990,'council').status,'na');a.equal(C.matrixEntry({counties:[]},name,1994,'council').status,'unknown');
 }
 a.equal(C.matrixEntry({counties:[]},'南投县',1990,'council').status,'unknown');
});
