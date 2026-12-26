'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),A=require('../history-assembly-1996.js');
const read=p=>require('../'+p),load=async()=>{A.clearPending();return A.load(async p=>({ok:true,json:async()=>read(p)}));};
const id='national-assembly:1996:regional:02|000|01:3';
test('1996 Kaohsiung City single term changes exactly one unknown incumbent to false; prior positive and negative findings retained',async()=>{
 const b=await load();b.incumbentEvidence=b.incumbentEvidence.slice(0,10);const source=JSON.stringify(b.regional),base=A.workspaceSnapshot({...b,incumbentEvidence:b.incumbentEvidence.slice(0,9)}),after=A.workspaceSnapshot(b);
 assert.equal(A.incumbentAdjudications(b.regional,b.incumbentEvidence).size,42);
 assert.deepEqual(A.incumbentAdjudications(b.regional,b.incumbentEvidence),A.incumbentAdjudications(b.regional,b.incumbentEvidence.slice(0,9)));
 const neg=A.nonIncumbentAdjudications(b.regional,b.incumbentEvidence);assert.equal(neg.size,5);
 assert.deepEqual(new Map([...neg].filter(([k])=>k!=='02|000|01:3')),A.nonIncumbentAdjudications(b.regional,b.incumbentEvidence.slice(0,9)));
 const be=base.candidacies.find(x=>x.candidacy_id===id),ae=after.candidacies.find(x=>x.candidacy_id===id);
 assert.deepEqual([ae.candidate_name_official,ae.votes,ae.elected_official,ae.gender,ae.party_name_official],['李昆澤',41501,true,'男','民主進步黨']);
 assert.equal(be.incumbent_at_election,null);assert.equal(ae.incumbent_at_election,false);assert.equal(ae.incumbent_source_variant,false);
 assert.ok(after.rows.filter(x=>x.candidacy_id===id).every(x=>x.incumbent===false));
 const restore=(row,field)=>{if(row.candidacy_id!==id)return row;const o={...row,[field]:null,incumbent_verification:'source-conflict'};for(const k of ['incumbent_source','incumbent_evidence','incumbent_evidence_path','incumbent_additional_source'])delete o[k];return o;};
 assert.deepEqual(after.candidacies.map(x=>restore(x,'incumbent_at_election')),base.candidacies);assert.deepEqual(after.rows.map(x=>restore(x,'incumbent')),base.rows);
 for(const k of ['contests','elections','townProfiles','listGroups','regionalNational','geography'])assert.deepEqual(after[k],base[k]);
 assert.equal(JSON.stringify(b.regional),source);
});

test('Reject changed sources, vote or ambiguous evidence',async()=>{
 const b=await load(),q=b.incumbentEvidence[9],e=read(q.registration);
 assert.deepEqual(e.sources.cec_北,q.officialBulletin);assert.deepEqual(e.sources.nccu_candidate,q.nccuSource);
 const row=e.records.find(x=>x.district_code===q.district&&x.number===q.number);
 assert.deepEqual([row.name,row.nccu_incumbent_raw,row.existing_incumbent],[q.name,'N',false]);
 for(const [k,v] of Object.entries({name:'李',number:2,votes:41500,proposedIncumbent:true,terms:'',profile:'',nccu:'Y',registration:'bad',officialBulletin:{},nccuSource:{},taskId:'bad',relatedConflictTaskId:'bad'})){
  const bad=structuredClone(b.incumbentEvidence);bad[9][k]=v;
  assert.throws(()=>A.nonIncumbentAdjudications(b.regional,bad),/单届任职/);
 }
});
