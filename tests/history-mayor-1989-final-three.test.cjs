'use strict';
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js');
const r=n=>require('../sources/history-expansion/'+n+'.json');
const proof=r('mayor-1989-final-three-winner-evidence');
const run=(p=proof,local=r('mayor-1989-four-local-winner-evidence'))=>C.earlyLocalCoverage(r('mayor-1989-secondary-staging'),'mayor',undefined,r('taipei-1989-provincial-mayor-bulletin'),r('mayor-kaohsiung-1989-official'),r('mayor-yilan-1989-official'),r('mayor-taipei-1989-official'),r('mayor-1989-provincial-winners-p411'),r('mayor-pingtung-1989-official'),r('mayor-1989-incumbents-review'),r('penghu-mayor-1989-and-1993-review'),local,p);
test('1989 remaining mayor winners close identity coverage only, not historical results or stats',()=>{
 const old=run(null),now=run(),pm=(e,l)=>e.metrics.find(m=>m.label===l);
 a.equal(pm(old.all,'正式当选人').complete,18);a.deepEqual(pm(now.all,'正式当选人'),{group:'identity',label:'正式当选人',complete:21,total:21});
 a.equal(pm(now.all,'地方资料佐证当选人').complete,7);a.equal(now.all.mayorLocalWinnerEvidence.length,7);
 a.equal(now.all.status,'conflict');a.equal(now.all.towns,107);a.equal(pm(now.all,'现任身份').complete,4);
 a.deepEqual(now.all.metrics.filter(m=>!['正式当选人','地方资料佐证当选人'].includes(m.label)),old.all.metrics.filter(m=>!['正式当选人','地方资料佐证当选人'].includes(m.label)));
 a.equal(now.counties.find(e=>e.mayorLocalWinnerEvidence?.some(r=>r.name==='林水木')).mayorLocalWinnerEvidence[0].published_winner_votes,88338);
 a.equal(now.counties.find(e=>e.mayorLocalWinnerEvidence?.some(r=>r.name==='張文英')).mayorLocalWinnerEvidence[0].published_winner_votes,null);
 for(const f of [x=>x.date='1993-11-27',x=>x.records[0].published_winner_votes=92786,x=>x.records[1].county='臺中縣',x=>x.records[2].published_winner_votes=57627]){const bad=structuredClone(proof);f(bad);a.throws(()=>run(bad),/1989三市当选资料/);}
 a.equal(pm(run(proof,null).all,'正式当选人').complete,17);
});
