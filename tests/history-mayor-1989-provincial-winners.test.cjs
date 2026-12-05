'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js');
const read=name=>require('../sources/history-expansion/'+name+'.json');
const m=read('mayor-1989-secondary-staging'),t=read('taipei-1989-provincial-mayor-bulletin'),k=read('mayor-kaohsiung-1989-official'),y=read('mayor-yilan-1989-official'),p=read('mayor-taipei-1989-official'),w=read('mayor-1989-provincial-winners-p411');
const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const run=(proof=w)=>C.earlyLocalCoverage(m,'mayor',norm,t,k,y,p,proof),metric=(x,label)=>x.metrics.find(r=>r.label===label);
test('1989 provincial announcement adds nine official winners without inventing the other page or duplicating earlier data',()=>{
 const r=run(),before=run(null);
 assert.equal(r.all.contests,21);assert.equal(r.all.status,'conflict');
 assert.equal(r.all.candidates,before.all.candidates);assert.equal(r.all.townRows,291);
 assert.deepEqual([metric(r.all,'正式当选人').complete,metric(r.all,'正式当选人').total],[12,21]);
 assert.equal(metric(r.all,'正式当选人').complete-metric(before.all,'正式当选人').complete,9);
 assert.equal(r.all.mayorWinnerProof.winners.length,11);
 assert.equal(r.counties.filter(c=>c.mayorWinnerProof).length,9);
 assert.equal(r.counties.find(c=>c.county==='宜兰县').townRows,36);
 assert.equal(r.counties.find(c=>c.mayorTaipeiTownArchive).townRows,174);
 const tainan=r.counties.find(c=>c.county==='原台南县'),miaoli=r.counties.find(c=>c.county==='苗栗县');
 assert.equal(tainan.status,'conflict');assert.equal(tainan.mayorWinnerProof.winners[0].name,'李雅樵');
 assert.match(tainan.coverageNotes.join(' '),/李宗潘/);assert.doesNotMatch(tainan.coverageNotes.join(' '),/李亚樵：姓名异文/);
 assert.equal(miaoli.status,'conflict');assert.match(miaoli.coverageNotes.join(' '),/14253 \/ 96288/);
});
test('rejects wrong scope or vote and retains verified seat evidence',()=>{
 for(const change of [a=>a.date='1987-07-15',a=>a.source.partial_edition=false,a=>a.winners[4].votes++,a=>a.winners[6].gender='男']){
  const bad=structuredClone(w);change(bad);assert.throws(()=>run(bad),/1989县市长省/);
 }
});
