'use strict';
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js');
const r=n=>require('../sources/history-expansion/'+n+'.json');
const p=r('mayor-1989-incumbents-review'),snapshot=r('mayor-1989-secondary-staging');
const run=(proof=p,base=snapshot)=>C.earlyLocalCoverage(base,'mayor',undefined,r('taipei-1989-provincial-mayor-bulletin'),r('mayor-kaohsiung-1989-official'),r('mayor-yilan-1989-official'),r('mayor-taipei-1989-official'),r('mayor-1989-provincial-winners-p411'),r('mayor-pingtung-1989-official'),proof);
const metric=(e,l)=>e.metrics.find(m=>m.label===l);
test('1989 incumbent proof counts only four named candidates, preserving votes and report scope',()=>{
 const ref=run(null),after=run();
 a.deepEqual(metric(ref.all,'现任身份'),{group:'identity',label:'现任身份',complete:0,total:69});
 a.deepEqual(metric(after.all,'现任身份'),{group:'identity',label:'现任身份',complete:4,total:69});
 a.deepEqual(after.all.metrics.filter(m=>m.label!=='现任身份'),ref.all.metrics.filter(m=>m.label!=='现任身份'));
 a.equal(after.all.towns,101); a.equal(after.all.townRows,357);
 const changed=after.counties.filter(e=>e.mayorIncumbentProof);
 a.equal(changed.length,4);
 for(const e of changed) {
  a.equal(metric(e,'现任身份').complete,1);
  a.equal(e.status,ref.counties.find(q=>q.county===e.county).status);
 }
 a.equal(metric(after.counties.find(e=>e.mayorPingtungTownArchive),'现任身份').complete,0);
});
test('1989 incumbency rejects unrelated names, election dates, false flags and pre-existing conflicts',()=>{
 for(const f of [x=>x.date='1993-11-27',x=>x.incumbents[0].name='余陳月英',x=>x.incumbents[1].incumbent=false,x=>x.incumbents[2].county='澎湖縣']) {
  const wrong=structuredClone(p); f(wrong);
  a.throws(()=>run(wrong),/1989县市长现任身份/);
 }
 const wrong=structuredClone(snapshot); wrong.contests.find(c=>c.county==='嘉義縣').candidates.find(c=>c.name==='何嘉榮').incumbent=false;
 a.throws(()=>run(p,wrong),/1989县市长现任身份/);
});
