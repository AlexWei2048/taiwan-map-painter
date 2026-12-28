'use strict';
const test=require('node:test'),a=require('node:assert/strict'),A=require('../history-assembly-1996.js');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const read=p=>JSON.parse(readFileSync(join(__dirname,'..',p),'utf8'));
const load=async()=>{A.clearPending();return A.load(async p=>({ok:true,json:async()=>read(p)}));};
const id='national-assembly:1996:regional:03|001|02:4',proof='reports/research-handoffs/20261227-assembly96-taipei-county-lin-service.json';
test('1996 former Taipei County Lin Hung-chi only changes the exact one election-day incumbent field and two display rows',async()=>{
 const b=await load();b.incumbentEvidence=b.incumbentEvidence.slice(0,14);const raw=JSON.stringify(b.regional),old=b.incumbentEvidence.slice(0,13),before=A.workspaceSnapshot({...b,incumbentEvidence:old}),after=A.workspaceSnapshot(b);
 const known=A.incumbentAdjudications(b.regional,b.incumbentEvidence);a.equal(known.size,44);a.deepEqual(new Map([...known].filter(([k])=>k!=='03|001|02:4')),A.incumbentAdjudications(b.regional,old));a.deepEqual(A.nonIncumbentAdjudications(b.regional,b.incumbentEvidence),A.nonIncumbentAdjudications(b.regional,old));
 const x=before.candidacies.find(c=>c.candidacy_id===id),y=after.candidacies.find(c=>c.candidacy_id===id);
 a.deepEqual([y.candidate_name_official,y.votes,y.elected_official,y.gender,y.party_name_official],['林鴻池',53516,true,'男','中國國民黨']);a.deepEqual([x.incumbent_at_election,y.incumbent_at_election,y.incumbent_source_variant,y.incumbent_nccu_variant],[null,true,false,'N']);
 const rows=after.rows.filter(x=>x.candidacy_id===id);a.deepEqual(rows.map(r=>r.votes),[53516,53516]);a.ok(rows.every(x=>x.incumbent===true));
 const restore=(r,field)=>{if(r.candidacy_id!==id)return r;const o={...r,[field]:null,incumbent_verification:'source-conflict'};for(const k of ['incumbent_source','incumbent_evidence','incumbent_evidence_path','incumbent_additional_source','incumbent_nccu_variant'])delete o[k];return o;};
 a.deepEqual(after.candidacies.map(c=>restore(c,'incumbent_at_election')),before.candidacies);a.deepEqual(after.rows.map(c=>restore(c,'incumbent')),before.rows);
 for(const k of Object.keys(after).filter(k=>!['candidacies','rows','notes'].includes(k)))a.deepEqual(after[k],before[k]);a.deepEqual(after.notes.map(v=>v.replace('逐人证据裁定 44 人','逐人证据裁定 43 人')),before.notes);a.equal(JSON.stringify(b.regional),raw);
 const county=after.candidacies.filter(c=>c.contest_id.includes('03|001'));a.deepEqual([county.length,county.filter(c=>c.incumbent_at_election===true).length,county.filter(c=>c.incumbent_at_election===null).length],[59,13,46]);
 for(const [obj,key,val] of [['records','votes',53515],['records','originalExperience','前任'],['document','sha256','bad'],['nccu','raw','Y'],['termEnd','termEnd','1996-03-22'],['officialArchive','date','1996-07-04'],['legislativeBiography','text','第三屆國大代表']]){const bad=structuredClone(b.incumbentEvidence);(obj==='records'?bad[13][obj][0]:bad[13][obj])[key]=val;a.throws(()=>A.incumbentAdjudications(b.regional,bad),/林鸿池当届任期证据不符/);}
});
test('1996 Lin public coverage preserves 41 individual unknowns after five separately checked non-incumbents and source contradiction despite elected aggregate closure',async()=>{
 const C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});const o=await C.loadExpansionCoverage('national-assembly',1996,norm,async p=>({ok:true,json:async()=>read(p)}));
 const c=o.counties.find(x=>x.county==='新北市／台北县'),m=c.metrics.find(x=>x.key==='incumbent_at_election');
 a.deepEqual([m.complete,m.total,m.auditState,c.status,o.all.status],[18,59,'conflict','conflict','conflict']);a.deepEqual([c.incumbencyAggregateReview.reference,c.incumbencyAggregateReview.afterAdjudication,c.incumbencyAggregateReview.status],[13,13,'reconciled']);a.match(c.sourceConflictNote,/政大逐人N异文保留[\s\S]*41人/);a.ok(c.verificationReports.includes(proof));a.ok(o.all.verificationReports.includes(proof));a.ok(c.verificationReports.includes('reports/research-handoffs/20261228-assembly96-taipei-county-green-newcomers5.json'));
});
