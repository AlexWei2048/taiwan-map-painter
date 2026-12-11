'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {evaluateSourceReview,auditSourceReview,policyRef}=require('../scripts/election_source_review.cjs');
const record=(value)=>({state:'record',value,url:'https://example.org/table',locator:'page 1'});
const absent=()=>({state:'no_record',url:'https://example.org/catalog',locator:'searched exact contest and field'});
const unavailable=()=>({state:'unavailable'});
const review=(n,t,c,external={})=>({primary:{nccu:n,taiwanvotes:t,cec:c},external});
const decision=(value,evidenceIds)=>({value,evidenceIds,reason:'Original signed return and matching scope',reviewer:'Chat',reviewedAt:'2026-12-11'});
test('three comparable matching records default to verified, including real zero and false',()=>{
 for(const value of [0,false,123,'无党籍'])assert.deepEqual(evaluateSourceReview(review(record(value),record(value),record(value))).value,value);
 assert.equal(auditSourceReview(review(record(0),record(0),record(0)),0).status,'verified');
 assert.equal(auditSourceReview(review(record(0),record(0),record(0)),null).status,'unverified');
 assert.equal(auditSourceReview(review(record(0),record(0),record(0)),1).status,'conflict');
});
test('partial and conflicting sources never win by ordering or majority; documented evidence can favor any source',()=>{
 for(const id of ['nccu','taiwanvotes','cec']){const r=review(record(10),record(10),record(10));r.primary[id]=record(11);assert.equal(evaluateSourceReview(r).status,'conflict');r.adjudication=decision(11,[id]);assert.equal(evaluateSourceReview(r).value,11);}
 const r=review(record(10),absent(),record(10));assert.equal(evaluateSourceReview(r).status,'unverified');r.adjudication=decision(10,['cec']);assert.equal(evaluateSourceReview(r).status,'verified');
});
test('three absent sources require external evidence; failed access is not no record',()=>{
 const r=review(absent(),absent(),absent());assert.equal(evaluateSourceReview(r).next,'search_external');r.adjudication=decision(0,['gazette']);assert.equal(evaluateSourceReview(r).status,'unverified');r.external.gazette=record(0);assert.equal(evaluateSourceReview(r).status,'verified');
 assert.equal(evaluateSourceReview(review(absent(),unavailable(),absent())).next,'review_evidence');
});
test('unknown, blank, unsupported decision and unrecorded reason never verify',()=>{
 for(const value of [null,undefined,'',NaN])assert.notEqual(evaluateSourceReview(review(record(value),record(value),record(value))).status,'verified');
 const r=review(record(1),record(2),record(2));r.adjudication=decision(3,['cec']);assert.equal(evaluateSourceReview(r).status,'conflict');r.adjudication=decision(2,['cec']);r.adjudication.reason='';assert.equal(evaluateSourceReview(r).status,'conflict');
});
test('known contradictory external evidence needs adjudication even when three sources agree',()=>{
 const r=review(record(1),record(1),record(1),{gazette:record(2)});assert.equal(evaluateSourceReview(r).status,'conflict');r.adjudication=decision(2,['gazette']);assert.equal(evaluateSourceReview(r).value,2);
});
test('both configurations use same unranked policy; audit honors review rather than stale passed flag',()=>{
 const config=require('../config/election-data-requirements.json'),priority=require('../sources/backfill-priority.json');
 assert.ok(!('sourcePriority' in config)&&!('sourcePriority' in priority));assert.equal(config.sourceVerification.sourceOrdering,'none');assert.equal(priority.sourceVerification.policyVersion,policyRef().version);
 const {scanVerification,render}=require('../scripts/audit_data_completeness_core.cjs');
 const r=review(record(1),record(2),record(2));
 const run=()=>scanVerification({all:{verificationChecks:[{kind:'example',passed:true,actual:2,sourceReview:r}]}},1994,'council','fixture');
 assert.equal(run().issues[0].status,'conflict');
 r.adjudication=decision(2,['cec']);assert.equal(run().issues.length,0);
 assert.equal(JSON.parse(render([run()],'test').json).sourceVerification.version,policyRef().version);
});
