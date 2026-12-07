'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js');
const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),snapshot=require('../assets/history-2026.json'),proof=require('../reports/2026-12-07-formal-winner-original-batch1.json');
const evidence={entries:[],verifiedChecks:[]};
const services={evidence,fetcher:async path=>path==='reports/2026-12-07-formal-winner-original-batch1.json'?{ok:true,json:async()=>proof}:{ok:false}};
test('2026 original notice first batch verifies 22 mayors and 60 council winner records, keeping one name unresolved',async()=>{
 assert.equal(proof.rows.length,83);assert.equal(proof.rows.filter(x=>!x.nameMatch).length,1);
 for(const [office,n] of [['mayor',22],['council',60]]){
  const options=await C.prepareOptions(snapshot,office,services);
  const result=C.analyze(snapshot,office,norm,options),checks=result.all.verificationChecks.filter(x=>x.kind.startsWith('formal_winner_record:'));
  assert.equal(checks.length,n);assert.ok(checks.every(x=>x.passed));
  assert.equal(result.all.verificationStatus,'provisional');assert.equal(result.all.evidenceDimensions.source,false);
 }
});
test('a changed 2026 formal winner vote fails the original record check',async()=>{
 const options=await C.prepareOptions(snapshot,'mayor',services),id=proof.rows[0].candidacyId;
 const data={...snapshot,candidacies:snapshot.candidacies.map(c=>c.candidacy_id===id?{...c,votes:c.votes+1}:c)};
 const result=C.analyze(data,'mayor',norm,options);assert.ok(result.all.verificationChecks.some(x=>x.kind.startsWith('formal_winner_record:')&&!x.passed));
});
