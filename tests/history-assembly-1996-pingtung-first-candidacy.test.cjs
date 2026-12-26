'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),A=require('../history-assembly-1996.js');
const read=p=>require('../'+p),load=async()=>{A.clearPending();return A.load(async p=>({ok:true,json:async()=>read(p)}));};
const id='national-assembly:1996:regional:03|013|01:4';
test('1996 Pingtung County first candidacy changes exactly one unknown incumbent to false; prior positive and negative findings retained',async()=>{
 const b=await load();b.incumbentEvidence=b.incumbentEvidence.slice(0,9);const source=JSON.stringify(b.regional),base=A.workspaceSnapshot({...b,incumbentEvidence:b.incumbentEvidence.slice(0,8)}),after=A.workspaceSnapshot(b);
 assert.equal(A.incumbentAdjudications(b.regional,b.incumbentEvidence).size,42);
 assert.deepEqual(A.incumbentAdjudications(b.regional,b.incumbentEvidence),A.incumbentAdjudications(b.regional,b.incumbentEvidence.slice(0,8)));
 const neg=A.nonIncumbentAdjudications(b.regional,b.incumbentEvidence);assert.equal(neg.size,4);
 assert.deepEqual(new Map([...neg].filter(([k])=>k!=='03|013|01:4')),A.nonIncumbentAdjudications(b.regional,b.incumbentEvidence.slice(0,8)));
 const be=base.candidacies.find(x=>x.candidacy_id===id),ae=after.candidacies.find(x=>x.candidacy_id===id);
 assert.deepEqual([ae.candidate_name_official,ae.votes,ae.elected_official,ae.gender,ae.party_name_official],['邱議瑩',38620,true,'女','民主進步黨']);
 assert.equal(be.incumbent_at_election,null);assert.equal(ae.incumbent_at_election,false);assert.equal(ae.incumbent_source_variant,false);
 assert.ok(after.rows.filter(x=>x.candidacy_id===id).every(x=>x.incumbent===false));
 const restore=(row,field)=>{if(row.candidacy_id!==id)return row;const o={...row,[field]:null,incumbent_verification:'source-conflict'};for(const k of ['incumbent_source','incumbent_evidence','incumbent_evidence_path','incumbent_additional_source'])delete o[k];return o;};
 assert.deepEqual(after.candidacies.map(x=>restore(x,'incumbent_at_election')),base.candidacies);assert.deepEqual(after.rows.map(x=>restore(x,'incumbent')),base.rows);
 for(const k of ['contests','elections','townProfiles','listGroups','regionalNational','geography'])assert.deepEqual(after[k],base[k]);
 assert.equal(JSON.stringify(b.regional),source);
});
test('1996 Pingtung County negative evidence rejects altered identity, vote, retirement claim, source and affirmative determination',async()=>{
 const b=await load();for(const [field,value] of [['votes',38619],['name','邱議瀅'],['number',3],['originalOccupation','國大代表'],['proposedIncumbent',true]]){const bad=structuredClone(b.incumbentEvidence);bad[8].records[0][field]=value;assert.throws(()=>A.nonIncumbentAdjudications(b.regional,bad),/屏东县首次参选逐人裁定不符/);}
 for(const [obj,field,value] of [['document','sha256','0'.repeat(64)],['nccu','observed',[]],['participant','observed','再次參選'],['earlyInterview','observed','再次參選'],['legal','observed','另屆登記'],['birth','observed','第二屆國大代表']]){const bad=structuredClone(b.incumbentEvidence);bad[8][obj][field]=value;assert.throws(()=>A.nonIncumbentAdjudications(b.regional,bad),/屏东县首次参选逐人裁定不符/);}
});
test('1996 Pingtung County coverage reports verified non-incumbent without changing incumbent aggregate',async()=>{
 const C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
 const result=await C.loadExpansionCoverage('national-assembly',1996,norm,async p=>({ok:true,json:async()=>read(p)}));
 const county=result.counties.find(x=>x.county==='屏东县'),m=county.metrics.find(x=>x.key==='incumbent_at_election');
 assert.deepEqual([m.complete,m.total],[2,16]);assert.equal(county.incumbencyAggregateReview.afterAdjudication,1);assert.equal(county.incumbencyAggregateReview.status,'reconciled');
});
