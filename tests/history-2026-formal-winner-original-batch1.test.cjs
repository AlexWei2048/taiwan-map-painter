'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js');
const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),snapshot=require('../assets/history-2026.json'),proof=require('../assets/history-2026-winner-notices.json'),variants=require('../sources/history-expansion/research/2026-taipei-council-winner-name-variants/evidence.json');
const evidence={entries:[],verifiedChecks:[]};
const services={evidence,fetcher:async path=>path==='assets/history-2026-winner-notices.json'?{ok:true,json:async()=>proof}:{ok:false}};
test('2026 official notices verify all 1145 elected candidates by county and stable candidate ID',async()=>{
 for(const [office,n,total] of [['mayor',22,22],['council',22,919],['township',17,204]]){
  const options=await C.prepareOptions(snapshot,office,services);
  const result=C.analyze(snapshot,office,norm,options),checks=result.all.verificationChecks.filter(x=>x.kind==='formal_winner_roster');
  assert.equal(checks.length,n);assert.equal(checks.reduce((sum,c)=>sum+c.expected.length,0),total);assert.ok(checks.every(x=>x.passed),JSON.stringify(checks.filter(x=>!x.passed).map(x=>x.county)));
  assert.equal(result.all.verificationStatus,'provisional');assert.equal(result.all.evidenceDimensions.source,false);
 }
});
test('a changed 2026 formal winner vote fails the original roster check',async()=>{
 const options=await C.prepareOptions(snapshot,'mayor',services),id=proof.winnerNotices.find(x=>x.office==='mayor').winners[0].candidateId;
 const data={...snapshot,candidacies:snapshot.candidacies.map(c=>c.candidacy_id===id?{...c,votes:c.votes+1}:c)};
 const result=C.analyze(data,'mayor',norm,options);assert.ok(result.all.verificationChecks.some(x=>x.kind==='formal_winner_roster'&&!x.passed));
});
test('two Taipei name variants retain ballot-specific official identity and both original readings',()=>{
 const ns=proof.winnerNotices.find(x=>x.office==='council'&&x.county==='台北市');
 for(const x of variants.rows){const c=snapshot.candidacies.find(c=>c.candidacy_id===x.candidateId),w=ns.winners.find(w=>w.candidateId===x.candidateId);assert.equal(c.contest_id,x.contestId);assert.equal(Number(c.ballot_number),x.ballot_number);assert.equal(c.candidate_name_official,x.recommendedOfficialDisplay);assert.equal(w.name,x.recommendedOfficialDisplay);assert.equal(w.votes,x.votes);assert.notEqual(x.signedImageVisualReading,x.recommendedOfficialDisplay);}
});
