'use strict';
const policy=require('../config/election-data-requirements.json').sourceVerification;
const primaryIds=Object.keys(policy.primarySources);
const nonblank=v=>typeof v==='string'&&v.trim().length>0;
const valueOk=v=>typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v)||nonblank(v);
const located=o=>o&&nonblank(o.url)&&nonblank(o.locator);
const isRecord=o=>located(o)&&o.state==='record'&&valueOk(o.value);
const noRecord=o=>located(o)&&o.state==='no_record';
const policyRef=()=>({version:policy.policyVersion,method:policy.method,config:'config/election-data-requirements.json#sourceVerification'});
function evaluateSourceReview(review={}){
 const primary=primaryIds.map(id=>[id,review.primary?.[id]]);
 const external=Object.entries(review.external||{}).filter(([id])=>!primaryIds.includes(id));
 const records=[...primary,...external].filter(([,o])=>isRecord(o));
 const values=new Set(records.map(([,o])=>o.value));
 const allAbsent=primary.every(([,o])=>noRecord(o));
 const d=review.adjudication;
 if(d&&valueOk(d.value)&&nonblank(d.reason)&&nonblank(d.reviewer)&&nonblank(d.reviewedAt)&&Array.isArray(d.evidenceIds)&&d.evidenceIds.length&&d.evidenceIds.every(id=>records.some(([key,o])=>key===id&&o.value===d.value)))return {status:'verified',value:d.value,basis:'documented_adjudication'};
 if(primary.every(([,o])=>isRecord(o))&&values.size===1)return {status:'verified',value:records[0][1].value,basis:'three_source_agreement'};
 return {status:values.size>1?'conflict':'unverified',value:null,next:allAbsent?'search_external':'review_evidence'};
}
function auditSourceReview(review,actual){
 const result=evaluateSourceReview(review);
 if(result.status!=='verified')return result;
 if(!valueOk(actual))return {...result,status:'unverified',next:'populate_from_evidence'};
 if(result.value!==actual)return {...result,status:'conflict',next:'reconcile_current_record'};
 return result;
}
module.exports={evaluateSourceReview,auditSourceReview,policyRef};
