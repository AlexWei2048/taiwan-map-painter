'use strict';
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js');
const r=n=>require('../sources/history-expansion/'+n+'.json');
const p=r('mayor-pingtung-1989-official');
const run=(x=p)=>C.earlyLocalCoverage(r('mayor-1989-secondary-staging'),'mayor',undefined,r('taipei-1989-provincial-mayor-bulletin'),r('mayor-kaohsiung-1989-official'),r('mayor-yilan-1989-official'),r('mayor-taipei-1989-official'),r('mayor-1989-provincial-winners-p411'),x);
test('Pingtung 1989 returns add 66 votes and 33 profiles without double counting the county roster',()=>{
 const result=run(),before=run(null),c=result.counties.find(x=>x.mayorPingtungTownArchive);
 a.equal(result.all.towns,101);a.equal(result.all.townRows,357);a.equal(result.all.candidates,before.all.candidates);
 a.equal(result.all.metrics.find(m=>m.label==='正式当选人').complete,13);
 a.deepEqual(Object.values(c.mayorPingtungTownArchive.county_statistics),[575413,431078,420961,10117,86]);
 a.equal(c.towns,33);a.equal(c.townRows,66);
 a.equal(p.towns[25].name,'三地鄉');a.equal(p.towns[25].name_as_printed,'三地門鄉');
 a.equal(p.towns[6].uncast_source_cell,'-');a.equal(p.towns[6].statistics.received_not_cast,0);
});
test('Pingtung archival guards reject wrong date, geographic aliases and ballot arithmetic',()=>{
 for(const f of [x=>x.date='1987-07-15',x=>x.towns[0].votes[0]++,x=>x.towns[25].name='三地門鄉',x=>x.county_statistics.ballots_cast+=86]){
  const x=structuredClone(p);f(x);a.throws(()=>run(x),/屏东县1989县长/);
 }
});
