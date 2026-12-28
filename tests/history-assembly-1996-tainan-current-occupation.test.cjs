'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),A=require('../history-assembly-1996.js');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const read=p=>JSON.parse(readFileSync(join(__dirname,'..',p),'utf8'));
const load=async()=>{A.clearPending();return A.load(async p=>({ok:true,json:async()=>read(p)}));};
const id='national-assembly:1996:regional:03|021|01:5';
test('1996 original Tainan city current-occupation proof resolves exactly one candidate and five display rows',async()=>{
 const b=await load();b.incumbentEvidence=b.incumbentEvidence.slice(0,13);const raw=JSON.stringify(b.regional),old=b.incumbentEvidence.slice(0,12),before=A.workspaceSnapshot({...b,incumbentEvidence:old}),after=A.workspaceSnapshot(b);
 assert.equal(A.incumbentAdjudications(b.regional,b.incumbentEvidence).size,43);
 assert.deepEqual(new Map([...A.incumbentAdjudications(b.regional,b.incumbentEvidence)].filter(([k])=>k!=='03|021|01:5')),A.incumbentAdjudications(b.regional,old));
 assert.deepEqual(A.nonIncumbentAdjudications(b.regional,b.incumbentEvidence),A.nonIncumbentAdjudications(b.regional,old));
 const a=before.candidacies.find(c=>c.candidacy_id===id),t=after.candidacies.find(c=>c.candidacy_id===id);
 assert.deepEqual([t.candidate_name_official,t.votes,t.elected_official,t.gender,t.party_name_official],['唐碧娥',29496,true,'女','民主進步黨']);
 assert.deepEqual([a.incumbent_at_election,t.incumbent_at_election,t.incumbent_source_variant,t.incumbent_nccu_variant],[null,true,false,'N']);
 const rows=after.rows.filter(x=>x.candidacy_id===id);assert.deepEqual(rows.map(r=>r.votes),[29496,11280,11940,3690,2586]);assert(rows.every(x=>x.incumbent===true));
 const restore=(row,field)=>{if(row.candidacy_id!==id)return row;const o={...row,[field]:null,incumbent_verification:'source-conflict'};for(const k of ['incumbent_source','incumbent_evidence','incumbent_evidence_path','incumbent_additional_source','incumbent_nccu_variant'])delete o[k];return o;};
 assert.deepEqual(after.candidacies.map(c=>restore(c,'incumbent_at_election')),before.candidacies);
 assert.deepEqual(after.rows.map(c=>restore(c,'incumbent')),before.rows);
 for(const k of Object.keys(after).filter(k=>!['candidacies','rows','notes'].includes(k)))assert.deepEqual(after[k],before[k]);assert.deepEqual(after.notes.map(v=>v.replace('逐人证据裁定 43 人','逐人证据裁定 42 人')),before.notes);
 assert.equal(JSON.stringify(b.regional),raw);
 const county=after.candidacies.filter(c=>c.contest_id.includes('03|021'));assert.deepEqual([county.length,county.filter(c=>c.incumbent_at_election===true).length,county.filter(c=>c.incumbent_at_election===false).length,county.filter(c=>c.incumbent_at_election===null).length],[15,1,1,13]);
});
test('1996 Tang adjudication rejects an altered original hash, candidate occupation, votes, NCCU contradiction, or later biography',async()=>{
 const b=await load();
 for(const [obj,key,val] of [['records','votes',29495],['records','originalOccupation','商'],['document','sha256','bad'],['nccu','raw','Y'],['legislativeBiography','text','第三屆國民大會代表。']]){
 const bad=structuredClone(b.incumbentEvidence);(obj==='records'?bad[12][obj][0]:bad[12][obj])[key]=val;assert.throws(()=>A.incumbentAdjudications(b.regional,bad),/原台南市唐碧娥/);}
});
test('1996 original Tainan public coverage updates one field without converting county or national conflict to core',async()=>{
 const C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
 const result=await C.loadExpansionCoverage('national-assembly',1996,norm,async p=>({ok:true,json:async()=>read(p)}));
 const c=result.counties.find(x=>x.county==='原台南市'),m=c.metrics.find(x=>x.key==='incumbent_at_election');
 assert.deepEqual([m.complete,m.total,m.auditState,c.status,result.all.status],[2,15,'conflict','conflict','conflict']);
 assert(c.verificationReports.includes('reports/research-handoffs/20261227-assembly96-tainan-current-occupation.json'));assert(result.all.verificationReports.includes('reports/research-handoffs/20261227-assembly96-tainan-current-occupation.json'));
});
