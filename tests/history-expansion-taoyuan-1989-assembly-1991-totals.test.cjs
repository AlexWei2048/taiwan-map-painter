'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js'),a=require('../sources/history-expansion/provincial-council-1989-taoyuan-town-secondary.json'),b=require('../sources/history-expansion/provincial-council-1989-secondary-staging.json'),r=require('../reports/history-expansion-national-assembly-1991-aggregate-reconciliation.json');
test('1989 Taoyuan academic township votes preserve official metrics',()=>{
 const sum=a=>a.reduce((n,x)=>n+x,0),d=b.contests.find(x=>x.county==='桃園縣'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
 for(const c of a.candidates){const p=d.candidates.find(x=>x.number===c.number);assert.equal(c.name,p.name);assert.equal(c.countyVotesReference,p.votes);assert.equal(sum(c.townVotes),c.publishedSubsetTotal);}
 assert.equal(sum(a.towns.map(t=>t.candidateVoteSum)),305604);
 const county=C.countyKey(norm('桃園縣'),1989),out={office:'provincial-council',year:1989,all:{coverageNotes:[],verificationReports:[],townRows:72},counties:[{county,coverageNotes:[],verificationReports:[],townRows:0}]};
 C.provincialCouncil1989TaoyuanCoverage(out,a,norm);assert.equal(out.all.townRows,72);assert.equal(out.counties[0].townRows,0);const bad=structuredClone(a);bad.towns[0].valid_votes=117454;assert.throws(()=>C.provincialCouncil1989TaoyuanCoverage(out,bad,norm));
});
test('1991 assembly candidate and party totals close',()=>{
 const sum=a=>a.reduce((n,x)=>n+x,0),p=r.aggregate.secondarySummaryComparison.partyTotals;assert.equal(p.length,18);assert.equal(sum(p.map(x=>x.directVotes)),8758879);assert.equal(sum(p.map(x=>x.directSeats)),225);assert.equal(sum(p.map(x=>x.totalSeats)),325);assert.equal(r.aggregate.reportedDirectEligibleCandidates+r.nationalList.nomineeTotal+r.nationalList.overseasNomineeTotal,627);assert.equal(r.nationalList.officialElectionRoster,null);
});
