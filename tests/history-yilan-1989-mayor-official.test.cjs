'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js');
const base='../sources/history-expansion/';
const m=require(base+'mayor-1989-secondary-staging.json'),y=require(base+'mayor-yilan-1989-official.json'),k=require(base+'mayor-kaohsiung-1989-official.json'),t=require(base+'taipei-1989-provincial-mayor-bulletin.json');
const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),metric=(e,name)=>e.metrics.find(r=>r.label===name);
const run=(a=y)=>C.earlyLocalCoverage(m,'mayor',norm,t,k,a);
test('1989 Yilan town returns do not double-count county roster or existing Kaohsiung data',()=>{
 const r=run(),before=run(null),county=C.matrixEntry(r,'宜兰县',1989,'mayor');
 assert.equal(r.all.contests,21);assert.equal(r.all.candidates,before.all.candidates);assert.equal(r.all.status,'conflict');
 assert.equal(r.all.towns,39);assert.equal(r.all.townRows,117);
 assert.equal(C.matrixEntry(r,'原高雄县',1989,'mayor').townRows,81);
 assert.equal(county.status,'partial_verified');assert.equal(county.candidates,3);assert.equal(county.townRows,36);
 assert.equal(metric(county,'性别').complete,3);assert.equal(metric(county,'正式当选人').complete,1);
 assert.deepEqual([metric(county,'县市完整投票统计').complete,metric(county,'分乡镇票表').complete],[0,12]);
 assert.deepEqual(county.mayorYilanTownArchive.towns[7].votes,[300,6589,17703]);
 assert.deepEqual(county.mayorYilanTownArchive.towns[7].pdf_pages,[1,1,2]);
 assert.equal(county.mayorYilanTownArchive.town_partial_statistics.invalid_votes,null);
 assert.equal(m.contests.find(c=>c.county==='宜蘭縣').candidates[2].elected,null);
});
test('1989 Yilan validator refuses pre-cutoff and inconsistent evidence',()=>{
 for(const corrupt of [p=>p.date='1987-07-15',p=>p.towns[7].votes[2]--,p=>p.towns[7].pdf_pages[2]=1,p=>p.town_partial_statistics.invalid_votes=340,p=>p.candidates[0].elected=true]){
  const p=structuredClone(y);corrupt(p);assert.throws(()=>run(p),/宜兰县1989/);
 }
});
