'use strict';
const test=require('node:test'),a=require('node:assert/strict'),By=require('../history-by-election-core.js');
const manifest=By.activeManifest(require('../assets/history-by-elections.json')),gazette=require('../sources/history-by-election-gazette-returns.json'),ledger=require('../sources/by-election-backfill-research-ledger.json'),e=require('../sources/history-expansion/research/20261208-penghu1993-electorate/evidence.json');
const key='by:mayor:1993-02-27:澎湖县:all';
test('1993 Penghu county denominator corroboration is isolated from the unresolved six-town denominator',()=>{
 a.deepEqual(By.validate(manifest),[]);
 const row=manifest.contests.find(c=>c.id===key),p=row.partial_turnout,v=p.countyLevelReview;
 a.equal(row.turnout,null);a.equal(p.electorate,null);a.equal(p.reportedTurnoutPercent,null);
 a.equal(v.electorate,e.countyObservation.registeredVoters);a.equal(v.reportedTurnoutPercent,e.countyObservation.reportedTurnoutPercent);
 a.deepEqual([v.electorate,v.reportedTurnoutPercent],[63902,64.22]);a.equal(Math.round(10000*p.ballots/v.electorate)/100,64.22);
 a.deepEqual(p.electorateConflict,{countyAsPrinted:63902,townSum:64172});
 const original=structuredClone(p);
 a.deepEqual(v.independentReview,{date:'2026-12-27',evidenceReport:'reports/research-handoffs/20261227-open-pr-423-561-664-original-replay.json',originalsVerified:3,printedRowsVerified:107,printedCandidateVoteObservations:214,countyTownElectorateDiscrepancy:270,officialSignedReturnLocated:false,scope:'original newspaper and county gazetteer exact retained fingerprints; no denominator or candidate-vote promotion'});
 delete original.countyLevelReview.independentReview;
 a.deepEqual(gazette[key].partial_turnout,original);a.deepEqual(gazette[key].partial_town_results,row.partial_town_results);
 a.equal(By.completeness(manifest).records.find(c=>c.id===key).status,'conflict');
 for(const id of e.taskIds){a.equal(ledger.tasks[id].state,'pending');a.equal(ledger.tasks[id].evidenceReport,v.evidenceReport);}
 for(const mutate of [q=>q.electorate++,q=>q.reportedTurnoutPercent=63.95,q=>q.source='https://example.org/']){const clone=structuredClone(manifest);mutate(clone.contests.find(c=>c.id===key).partial_turnout.countyLevelReview);a.ok(By.validate(clone).some(x=>x.includes(key)));}
});
