'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),A=require('../history-assembly-1996.js');
const read=p=>require('../'+p),load=async()=>{A.clearPending();return A.load(async p=>({ok:true,json:async()=>read(p)}));};
const id='national-assembly:1996:regional:03|021|01:4';
test('1996 Tainan first candidacy changes exactly one unknown incumbent to false; old positive evidence retained',async()=>{
 const b=await load(),source=JSON.stringify(b.regional),base=A.workspaceSnapshot({...b,incumbentEvidence:b.incumbentEvidence.slice(0,5)}),after=A.workspaceSnapshot({...b,incumbentEvidence:b.incumbentEvidence.slice(0,6)});
 assert.equal(A.incumbentAdjudications(b.regional,b.incumbentEvidence.slice(0,12)).size,42);
 assert.deepEqual(A.incumbentAdjudications(b.regional,b.incumbentEvidence.slice(0,12)),A.incumbentAdjudications(b.regional,b.incumbentEvidence.slice(0,5)));
 assert.equal(A.nonIncumbentAdjudications(b.regional,b.incumbentEvidence.slice(0,6)).size,1);
 const be=base.candidacies.find(x=>x.candidacy_id===id),ae=after.candidacies.find(x=>x.candidacy_id===id);
 assert.deepEqual([ae.candidate_name_official,ae.votes,ae.elected_official,ae.gender,ae.party_name_official],['賴清德',41083,true,'男','民主進步黨']);
 assert.equal(be.incumbent_at_election,null);assert.equal(ae.incumbent_at_election,false);assert.equal(ae.incumbent_source_variant,false);
 assert.ok(after.rows.filter(x=>x.candidacy_id===id).every(x=>x.incumbent===false));
 const restore=(row,field)=>{if(row.candidacy_id!==id)return row;const o={...row,[field]:null,incumbent_verification:'source-conflict'};for(const k of ['incumbent_source','incumbent_evidence','incumbent_evidence_path','incumbent_additional_source'])delete o[k];return o;};
 assert.deepEqual(after.candidacies.map(x=>restore(x,'incumbent_at_election')),base.candidacies);assert.deepEqual(after.rows.map(x=>restore(x,'incumbent')),base.rows);
 for(const k of ['contests','elections','townProfiles','listGroups','regionalNational','geography'])assert.deepEqual(after[k],base[k]);
 assert.equal(JSON.stringify(b.regional),source);
});
test('1996 Tainan negative evidence rejects altered identity, vote, occupation, official bio, interview or affirmative determination',async()=>{
 const b=await load();for(const [field,value] of [['votes',41082],['name','賴清成'],['number',5],['originalOccupation','國大代表'],['proposedIncumbent',true]]){const bad=structuredClone(b.incumbentEvidence);bad[5].records[0][field]=value;assert.throws(()=>A.nonIncumbentAdjudications(b.regional,bad),/台南首次参选逐人裁定不符/);}
 for(const [obj,field,value] of [['document','sha256','0'.repeat(64)],['nccu','sha256','0'.repeat(64)],['officialBiography','observed','1996年參選'],['participantInterview','observed','再次參選'],['colleagueInterview','observed','再次參選']]){const bad=structuredClone(b.incumbentEvidence);bad[5][obj][field]=value;assert.throws(()=>A.nonIncumbentAdjudications(b.regional,bad),/台南首次参选逐人裁定不符/);}
});
test('1996 Tainan public coverage retains non-incumbent and new incumbent while county conflict remains',async()=>{
 const C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
 const result=await C.loadExpansionCoverage('national-assembly',1996,norm,async p=>({ok:true,json:async()=>read(p)}));
 const county=result.counties.find(x=>x.county==='原台南市'),m=county.metrics.find(x=>x.key==='incumbent_at_election');
 assert.deepEqual([m.complete,m.total],[2,15]);assert.equal(m.auditState,'conflict');assert.equal(county.incumbencyAggregateReview.status,'reconciled');assert.equal(county.incumbencyAggregateReview.afterAdjudication,1);
});
