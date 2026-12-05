'use strict';
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js'),r=n=>require('../sources/history-expansion/'+n+'.json'),ch=r('changhua-1989-1990-yearbook-review');
const mayor=(b=ch)=>C.earlyLocalCoverage(r('mayor-1989-secondary-staging'),'mayor',undefined,r('taipei-1989-provincial-mayor-bulletin'),r('mayor-kaohsiung-1989-official'),r('mayor-yilan-1989-official'),r('mayor-taipei-1989-official'),r('mayor-1989-provincial-winners-p411'),r('mayor-pingtung-1989-official'),r('mayor-1989-incumbents-review'),r('penghu-mayor-1989-and-1993-review'),r('mayor-1989-four-local-winner-evidence'),r('mayor-1989-final-three-winner-evidence'),r('keelung-1989-1990-profiles-review'),r('tainan-1989-and-1990-yearbook-review'),b);
const council=(b=ch)=>C.council1990Coverage(r('council-yilan-1990-official'),r('council-taipei-1990-turnout'),undefined,r('council-kaohsiung-1990-official'),r('council-taipei-1990-official'),r('penghu-1990-review'),r('keelung-1989-1990-profiles-review'),r('tainan-1989-and-1990-yearbook-review'),r('keelung-1990-council-winners-review'),r('taitung-1990-local-winners-review'),r('tainan-1990-council-term-roster-review'),b);
const township=(b=ch)=>C.township1990Coverage(r('township-taipei-1990-official'),r('township-yilan-1990-official'),undefined,r('penghu-1990-review'),r('taitung-1990-local-winners-review'),b);
const county=o=>o.counties.find(x=>x.county==='彰化县'),field=(o,label)=>o.metrics.find(x=>x.label===label);
test('Changhua adds mayor turnout without replacing the dated three-person candidate tally or inventing valid votes',()=>{
 const x=mayor(),b=mayor(null),p=county(x).changhuaEarlyEvidence.archive;
 a.equal(p.ballots_cast,626613);a.equal(p.registered_voters,760886);a.equal(p.valid_votes,undefined);a.equal(p.invalid_votes,undefined);
 a.deepEqual(field(x.all,'正式当选人'),field(b.all,'正式当选人'));a.deepEqual(field(x.all,'县市完整投票统计'),field(b.all,'县市完整投票统计'));
 a.equal(x.all.candidates,b.all.candidates);
});
test('Changhua council names/sex and electorate-wide turnout do not assign named people to districts',()=>{
 const o=council(),p=county(o).changhuaEarlyEvidence.archive,b=council(null);
 a.equal(p.term_roster.length,53);a.equal(p.term_roster.filter(x=>x.printed_sex==='女').length,9);a.equal(p.ballots_cast,591684);
 a.deepEqual(p.winner_groups,[12,7,5,8,5,5,5,6]);a.equal(p.term_roster.find(x=>x.name==='陳杰').source_name,'陳　杰');
 a.equal(county(o).rosterVerified,false);a.equal(o.all.candidates,b.all.candidates);a.equal(o.all.contests,b.all.contests);
 a.deepEqual(o.counties.find(x=>x.county==='原台南市'),b.counties.find(x=>x.county==='原台南市'));
});
test('Changhua 26 township profiles reconcile and neither enlarge candidate nor valid-vote coverage',()=>{
 const o=township(),b=township(null),p=county(o).changhuaEarlyEvidence.archive;
 a.equal(p.towns.length,26);a.equal(p.towns.reduce((n,t)=>n+t.ballots_cast,0),585553);a.equal(p.towns.reduce((n,t)=>n+t.registered_voters,0),750950);
 a.deepEqual(p.towns[3],{source_town:'北斗鄉',town:'北斗鎮',registered_voters:19137,ballots_cast:14543,candidate_count:2,candidate_male_count:2,candidate_female_count:0,one_winner_sex_as_aggregate:'男'});
 a.equal(o.all.candidates,b.all.candidates);a.equal(o.all.contests,b.all.contests);a.equal(o.all.townRows,b.all.townRows);
});
test('Reject inflated votes, unsupported nominal districts and silent township or office drift',()=>{
 for(const [f,fn] of [[mayor,x=>x.mayor.valid_votes=602083],[council,x=>x.council.date='1994-01-29'],[council,x=>x.council.term_roster[0].district='彰化市'],
 [township,x=>x.township.towns[3].town='北斗鄉'],[township,x=>x.township.towns[0].ballots_cast+=1]]){
  const b=structuredClone(ch);fn(b);a.throws(()=>f(b),/彰化年报早期选举范围或对账错误/);
 }
});
