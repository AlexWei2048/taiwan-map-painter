'use strict';
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js'),r=n=>require('../sources/history-expansion/'+n+'.json'),ch=r('changhua-1989-1990-yearbook-review'), mi=r('miaoli-1989-1990-primary-records');
const mayor=(b=mi)=>C.earlyLocalCoverage(r('mayor-1989-secondary-staging'),'mayor',undefined,r('taipei-1989-provincial-mayor-bulletin'),r('mayor-kaohsiung-1989-official'),r('mayor-yilan-1989-official'),r('mayor-taipei-1989-official'),r('mayor-1989-provincial-winners-p411'),r('mayor-pingtung-1989-official'),r('mayor-1989-incumbents-review'),r('penghu-mayor-1989-and-1993-review'),r('mayor-1989-four-local-winner-evidence'),r('mayor-1989-final-three-winner-evidence'),r('keelung-1989-1990-profiles-review'),r('tainan-1989-and-1990-yearbook-review'),ch,b);
const council=(b=mi)=>C.council1990Coverage(r('council-yilan-1990-official'),r('council-taipei-1990-turnout'),undefined,r('council-kaohsiung-1990-official'),r('council-taipei-1990-official'),r('penghu-1990-review'),r('keelung-1989-1990-profiles-review'),r('tainan-1989-and-1990-yearbook-review'),r('keelung-1990-council-winners-review'),r('taitung-1990-local-winners-review'),r('tainan-1990-council-term-roster-review'),ch,b);
const township=(b=mi)=>C.township1990Coverage(r('township-taipei-1990-official'),r('township-yilan-1990-official'),undefined,r('penghu-1990-review'),r('taitung-1990-local-winners-review'),ch,b);
const county=o=>o.counties.find(x=>x.county==='苗栗县'),field=(o,label)=>o.metrics.find(x=>x.label===label);
test('Miaoli mayor official county totals and contemporary returns settle one conflict without certifying a full original return',()=>{
 const x=mayor(),before=mayor(null),row=county(x),p=row.miaoliEarlyEvidence.profile;
 a.equal(p.valid_votes+p.invalid_votes,p.ballots_cast);a.equal(p.valid_votes,249646);a.equal(row.status,'partial_verified');a.equal(row.rosterVerified??false,false);a.equal(county(before).status,'conflict');
 a.equal(field(x.all,'县市完整投票统计').complete,1+field(before.all,'县市完整投票统计').complete);
 a.equal(x.all.candidates,before.all.candidates);a.match(row.coverageNotes.join(' '),/14,253票；96,288票异文/);a.equal(row.earlyAuditGaps.length,0);a.equal(x.all.status,'conflict');
});
test('Miaoli district evidence and 34 personal fields are not counted as vote returns or formal nominations',()=>{
 const x=council(),b=council(null),row=county(x),r=row.miaoliEarlyEvidence.roster;
 a.deepEqual(r.districts.map(d=>d.names_as_printed.length),[9,3,6,8,7,3,1,1]);
 a.equal(r.biographies.find(v=>v.name==='洪木貴').printed_page,20);a.equal(r.comparison.printed_district_name,'洪木桂');
 a.deepEqual(row.metrics.map(m=>[m.complete,m.total]),[[38,38],[8,8],[34,38],[34,38],[2,4]]);
 a.equal(x.all.candidates,b.all.candidates);a.equal(x.all.contests,b.all.contests);a.equal(row.rosterVerified,false);
});
test('Miaoli township aggregate records neither artificial totals nor turnout by town',()=>{
 const x=township(),b=township(null),p=county(x).miaoliEarlyEvidence.profile;
 a.equal(p.registered_voters,343902);a.equal(p.ballots_cast,257560);a.equal(p.valid_votes,undefined);
 a.equal(x.all.townRows,b.all.townRows);a.equal(x.all.candidates,b.all.candidates);
});
test('Reject mis-scoped county tables, duplicate identities, padded fields and inferred votes',()=>{
 for(const [f,alter] of [[mayor,r=>r.profiles.mayor.valid_votes++],[council,r=>r.profiles.council.valid_votes=1],
   [council,r=>r.council_archive.districts[0].names_as_printed[0]=r.council_archive.districts[0].names_as_printed[1]],
   [council,r=>r.council_archive.biographies[0].nomination='中國國民黨'],[township,r=>r.profiles.township.date='1994-01-29']]){
  const x=structuredClone(mi);alter(x);a.throws(()=>f(x),/苗栗早期选举原表或名册核验失败|苗栗1989县长得票裁定证据不符/);
 }
});
