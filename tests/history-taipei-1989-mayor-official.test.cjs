'use strict';
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js');
const base='../sources/history-expansion/';
const snapshot=require(base+'mayor-1989-secondary-staging.json'),k=require(base+'mayor-kaohsiung-1989-official.json'),y=require(base+'mayor-yilan-1989-official.json'),b=require(base+'taipei-1989-provincial-mayor-bulletin.json'),t=require(base+'mayor-taipei-1989-official.json');
const run=(a=t)=>C.earlyLocalCoverage(snapshot,'mayor',undefined,b,k,y,a);
test('1989 Taipei mayor in-scope returns cover 29 towns and preserve previously verified counties',()=>{
 const r=run(),old=run(null),entry=r.counties.find(x=>x.mayorTaipeiTownArchive),archive=entry.mayorTaipeiTownArchive;
 const metric=(x,label)=>x.metrics.find(m=>m.label===label);
 a.equal(r.all.towns,68);a.equal(r.all.townRows,291);a.equal(r.all.candidates,old.all.candidates);a.equal(r.all.status,'conflict');
 a.equal(archive.towns.length,29);a.equal(entry.townRows,174);a.equal(metric(entry,'县市完整投票统计').complete,1);a.equal(metric(entry,'正式当选人').complete,1);
 a.deepEqual(archive.candidates.map(c=>c.elected),[false,false,false,false,false,true]);
 a.equal(archive.candidates[5].name,'尤清');a.equal(archive.candidates[5].votes,626333);
 a.deepEqual(Object.values(archive.county_statistics),[1771296,1319949,1284441,35508,46]);
 a.equal(archive.towns[13].profiles_page,437);a.equal(archive.towns[14].profiles_page,438);
});
test('1989 Taipei mayor validator rejects every cross-source boundary',()=>{
 for(const fail of [p=>p.date='1987-07-15',p=>p.towns[0].votes[5]++,p=>p.county_statistics.ballots_cast+=46,p=>p.candidates[5].elected=false,p=>p.towns[14].profiles_page=437]){
  const a=structuredClone(t);fail(a);require('node:assert/strict').throws(()=>run(a),/1989县长/);
 }
});
