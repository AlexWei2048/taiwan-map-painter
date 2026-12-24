'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const staging=require('../sources/history-expansion/national-assembly-by-elections-staging.json');
const coverage=require('../history-coverage.js');
test('Hsinchu 1998 archive states official result evidence and derived totals without closing gaps',()=>{
 const archive=coverage.assemblyByElectionCoverage(staging);
 const [r]=archive.records.filter(x=>x.date==='1998-04-25'&&x.county==='新竹市');
 a.equal(r.officialReturnEvidence.status,'primary-original-independent-replay-verified');
 a.equal(r.officialReturnEvidence.researchPR,502);
 a.deepEqual(r.candidates.map(({name,votes,elected})=>({name,votes,elected})),[
  {name:'李榮勝',votes:22363,elected:true},{name:'魏秀珍',votes:12162,elected:true}
 ]);
 a.deepEqual(r.statistics,{registered_voters:234589,ballots_cast:35240,valid_votes:34525,invalid_votes:715});
 a.equal(r.officialReturnEvidence.directStatistics.registered_voters,234589);
 a.equal(r.officialReturnEvidence.directStatistics.ballots_cast,35240);
 a.equal(r.officialReturnEvidence.calculatedStatistics.valid_votes.value,34525);
 a.equal(r.officialReturnEvidence.calculatedStatistics.invalid_votes.value,715);
 a.equal(r.archiveOnly,true);a.equal(r.tickets,'verified');a.equal(r.town,'pending');a.equal(r.sourceReview,'pending');
 a.equal(r.towns,null);a.equal(r.townVotes,null);a.equal(r.candidates[0].gender,null);
 a.ok(r.candidates.every(x=>x.incumbent===null));
 a.deepEqual(r.officialReturnEvidence.remaining,['ballot_number','party','gender','incumbent','townVotes']);
 a.equal(staging.status,'source-staging-not-public');
 const [year]=archive.results.filter(y=>y.all.byRecords.some(r=>r.date==='1998-04-25'));
 const [entry]=year.counties.filter(x=>x.county==='新竹市');
 a.equal(entry.status,'partial');
 a.equal(entry.metrics.find(x=>x.label==='官方得票及当选已核场次').complete,1);
 a.equal(entry.metrics.find(x=>x.label==='分乡镇候选人票表').complete,0);
 a.equal(entry.metrics.find(x=>x.label==='选举时现任').complete,0);
 for(const note of entry.coverageNotes)a.doesNotMatch(note,/1998年票表与统计为次级来源/);
 a.ok(entry.coverageNotes.some(x=>x.includes('1998年候选票、当选及选举人数、实投已核官方原件，有效与无效票为对账计算')));
});
