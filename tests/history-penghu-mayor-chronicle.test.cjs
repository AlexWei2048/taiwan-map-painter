'use strict';
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js'),By=require('../history-by-election-core.js');
const r=n=>require('../sources/history-expansion/'+n+'.json'),proof=r('penghu-mayor-1989-and-1993-review');
const mayor=(p=proof)=>C.earlyLocalCoverage(r('mayor-1989-secondary-staging'),'mayor',undefined,r('taipei-1989-provincial-mayor-bulletin'),r('mayor-kaohsiung-1989-official'),r('mayor-yilan-1989-official'),r('mayor-taipei-1989-official'),r('mayor-1989-provincial-winners-p411'),r('mayor-pingtung-1989-official'),r('mayor-1989-incumbents-review'),p);
const manifest=By.activeManifest(require('../assets/history-by-elections.json')),key='by:mayor:1993-02-27:澎湖县:all';
test('Penghu 1989 original chronicle adds six towns and preserves the existing county vote total',()=>{
 const old=mayor(null),now=mayor(),p=now.counties.find(x=>x.mayorPenghuArchive);
 a.equal(now.all.towns,107);a.equal(now.all.townRows,363);a.equal(p.towns,6);
 a.equal(now.all.candidates,old.all.candidates);
 a.equal(now.all.metrics.find(m=>m.label==='正式当选人').complete,14);
 a.equal(now.all.metrics.find(m=>m.label==='现任身份').complete,4);
 a.equal(p.metrics.find(m=>m.label==='推荐政党').complete,0);
 a.deepEqual(p.mayorPenghuArchive.election.county_stats_as_printed,{registered_voters:62314,valid_votes:34788,invalid_votes:5817,ballots_cast:40605,received_not_cast:2});
 const altered=structuredClone(proof);altered.elections[0].towns[0].stats_as_printed.ballots_cast++;
 a.throws(()=>mayor(altered),/1989澎湖县长县志/);
});
test('Penghu 1993 adds 12 reconciled votes without treating conflicting eligible totals as verified',()=>{
 a.deepEqual(By.validate(manifest),[]);
 const row=manifest.contests.find(x=>x.id===key),report=By.completeness(manifest),record=report.records.find(x=>x.id===key);
 a.equal(row.turnout,null);a.equal(row.partial_turnout.electorate,null);a.equal(row.partial_turnout.reportedTurnoutPercent,null);
 a.equal(row.partial_turnout.ballots,41035);a.equal(row.partial_turnout.valid,40384);a.equal(row.partial_turnout.invalid,651);
 a.deepEqual(row.partial_town_results.map(t=>t.candidates.map(c=>c.votes)),[[8908,14292],[2414,3842],[2411,1790],[1575,2526],[815,606],[831,374]]);
 a.deepEqual(record.electorateConflict,{countyAsPrinted:63902,townSum:64172});a.equal(record.partialTownVoteRecords,12);
 a.equal(record.sourceReview,'pending');a.equal(record.status,'conflict');a.equal(record.town,'pending');
 const c=C.byElectionMatrix(report,manifest,'mayor').results.flatMap(r=>r.counties).find(c=>c.byRecords.some(e=>e.id===key));
 a.equal(c.status,'conflict');a.equal(c.metrics.find(m=>m.label==='有分母冲突但已对账的分乡镇得票笔数').complete,12);
 for(const f of [r=>r.partial_turnout.electorate=63902,r=>r.partial_turnout.electorateConflict.townSum=63902,r=>r.partial_town_results[0].candidates[0].votes++,r=>r.partial_town_results[0].turnout.electorate++]) {
  const clone=structuredClone(manifest);f(clone.contests.find(c=>c.id===key));a.ok(By.validate(clone).some(x=>x.includes(key)));
 }
});
