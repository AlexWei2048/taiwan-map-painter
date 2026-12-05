'use strict';
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js');
const r=n=>require('../sources/history-expansion/'+n+'.json'),book=r('keelung-1989-1990-profiles-review'),roll=r('keelung-1990-council-winners-review');
const run=(w=roll,b=book)=>C.council1990Coverage(r('council-yilan-1990-official'),r('council-taipei-1990-turnout'),undefined,r('council-kaohsiung-1990-official'),r('council-taipei-1990-official'),r('penghu-1990-review'),b,r('tainan-1989-and-1990-yearbook-review'),w);
const city=(o,k)=>o.counties.find(x=>x.county===k), label='基隆市志记载的当选人姓名';
const metric=(row,name)=>row.metrics.find(x=>x.label===name);
test('Keelung city annals add 28 names in eight historical groups, no invented candidates or aggregates',()=>{
 const before=run(null),after=run(),b=city(before,'基隆市'),k=city(after,'基隆市');
 a.equal(k.status,'partial_verified');a.equal(k.rosterVerified,false);
 for(const f of ['contests','candidates','towns','townRows']){
  a.equal(k[f],b[f]);a.equal(after.all[f],before.all[f]);
 }
 a.equal(k.keelungEarlyProfile.archive.profile.valid_votes,130475);
 a.equal(metric(k,'基隆市议员年报四项投票统计').complete,4);
 a.deepEqual(metric(k,label),{group:'identity',label,complete:28,total:28});
 a.deepEqual(metric(after.all,label),metric(k,label));
 const groups=k.keelungCouncilWinnerChronicle.groups;
 a.deepEqual(groups.map(g=>g.winners.length),[5,4,2,5,4,4,3,1]);
 a.equal(groups[7].kind,'plain_indigenous');
 a.deepEqual(groups[5].winners[0],{name:'杜卻',source_name:'社卻'});
 a.deepEqual(city(after,'原台南市'),city(before,'原台南市'));
});
test('Missing yearbook, date, original alias, duplicate and inference attempts fail closed',()=>{
 a.throws(()=>run(roll,null),/缺年报/);
 for(const fn of [x=>x.date='1994-01-29',x=>x.groups[7].kind='regional',x=>x.groups[0].winners[1].name=x.groups[0].winners[0].name,
  x=>x.groups[5].winners[0].source_name='杜却',x=>x.groups[0].winners[0].votes=0,x=>x.groups[0].winners[0].gender='男',x=>x.chronicle_turnout_percent='59.08']){
  const x=structuredClone(roll);fn(x);a.throws(()=>run(x),/市志当选名单对账错误/);
 }
});
