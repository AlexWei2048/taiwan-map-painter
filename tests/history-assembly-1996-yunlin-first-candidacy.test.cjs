'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),A=require('../history-assembly-1996.js');
const read=p=>require('../'+p),load=async()=>{A.clearPending();return A.load(async p=>({ok:true,json:async()=>read(p)}));};
const id='national-assembly:1996:regional:03|009|02:1';
test('1996 Yunlin first political candidacy changes exactly one unknown incumbent field and 12 display rows',async()=>{
 const b=await load();b.incumbentEvidence=b.incumbentEvidence.slice(0,11);const before=A.workspaceSnapshot({...b,incumbentEvidence:b.incumbentEvidence.slice(0,10)}),after=A.workspaceSnapshot(b),source=JSON.stringify(b.regional);
 const neg=A.nonIncumbentAdjudications(b.regional,b.incumbentEvidence);
 assert.equal(neg.size,6);assert.equal(A.incumbentAdjudications(b.regional,b.incumbentEvidence).size,42);
 assert.deepEqual(new Map([...neg].filter(([k])=>k!=='03|009|02:1')),A.nonIncumbentAdjudications(b.regional,b.incumbentEvidence.slice(0,10)));
 const be=before.candidacies.find(x=>x.candidacy_id===id),ae=after.candidacies.find(x=>x.candidacy_id===id);
 assert.deepEqual([ae.candidate_name_official,ae.votes,ae.elected_official,ae.gender,ae.party_name_official],['蔡永常',37056,true,'男','中國國民黨']);
 assert.equal(be.incumbent_at_election,null);assert.equal(ae.incumbent_at_election,false);
 const rows=after.rows.filter(x=>x.candidacy_id===id);assert.equal(rows.length,12);assert.ok(rows.every(x=>x.incumbent===false));
 const restore=(row,field)=>{if(row.candidacy_id!==id)return row;const o={...row,[field]:null,incumbent_verification:'source-conflict'};for(const k of ['incumbent_source','incumbent_evidence','incumbent_evidence_path','incumbent_additional_source'])delete o[k];return o;};
 assert.deepEqual(after.candidacies.map(x=>restore(x,'incumbent_at_election')),before.candidacies);assert.deepEqual(after.rows.map(x=>restore(x,'incumbent')),before.rows);
 for(const k of Object.keys(after).filter(k=>!['candidacies','rows'].includes(k)))assert.deepEqual(after[k],before[k]);
 assert.equal(JSON.stringify(b.regional),source);
 const county=after.candidacies.filter(c=>c.contest_id.includes('03|009'));assert.deepEqual([county.length,county.filter(c=>c.incumbent_at_election===true).length,county.filter(c=>c.incumbent_at_election===false).length,county.filter(c=>c.incumbent_at_election===null).length],[16,1,1,14]);
});
test('Yunlin first candidacy fails closed on altered primary and corroborating evidence',async()=>{
 const b=await load();for(const [obj,key,val] of [['records','votes',37055],['document','sha256','bad'],['careerStart','observed','再度參選'],['nccu','observed',[]],['birthVariant','nccuYear',1948]]){
  const bad=structuredClone(b.incumbentEvidence);(obj==='records'?bad[10][obj][0]:bad[10][obj])[key]=val;
  assert.throws(()=>A.nonIncumbentAdjudications(b.regional,bad),/云林首次从政/);
 }
});
test('1996 Yunlin public coverage counts two verified incumbent fields while preserving source conflict',async()=>{
 const C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
 const result=await C.loadExpansionCoverage('national-assembly',1996,norm,async p=>({ok:true,json:async()=>read(p)}));
 const county=result.counties.find(x=>x.county==='云林县'),m=county.metrics.find(x=>x.key==='incumbent_at_election');
 assert.deepEqual([m.complete,m.total,m.auditState],[2,16,'unverified']);
 assert(county.verificationReports.includes('reports/research-handoffs/20261227-assembly96-yunlin-first-candidacy.json'));assert(result.all.verificationReports.includes('reports/research-handoffs/20261227-assembly96-yunlin-first-candidacy.json'));
});
