'use strict';
const test=require('node:test'),a=require('node:assert/strict'),A=require('../history-assembly-1996.js');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const read=p=>JSON.parse(readFileSync(join(__dirname,'..',p),'utf8'));
const load=async()=>{A.clearPending();return A.load(async p=>({ok:true,json:async()=>read(p)}));};
const proof='reports/research-handoffs/20261228-assembly96-taipei-county-green-newcomers5.json',keys=new Set(["03|001|02:5","03|001|03:3","03|001|04:2","03|001|06:2","03|001|07:4"]),ids=new Set([...keys].map(k=>'national-assembly:1996:regional:'+k));
test('1996 exact five contemporaneous newcomers have only five effective non-incumbent fields and 28 display rows changed',async()=>{
 const b=await load(),raw=JSON.stringify(b.regional),old=b.incumbentEvidence.slice(0,14),previous=b.incumbentEvidence.slice(0,15),before=A.workspaceSnapshot({...b,incumbentEvidence:old}),after=A.workspaceSnapshot({...b,incumbentEvidence:previous}),neg=A.nonIncumbentAdjudications(b.regional,b.incumbentEvidence);
 a.equal(old.length,14);a.equal(previous.length,15);a.equal(b.incumbentEvidence.length,16);
 const oldPositive=A.incumbentAdjudications(b.regional,old),previousPositive=A.incumbentAdjudications(b.regional,previous),allPositive=A.incumbentAdjudications(b.regional,b.incumbentEvidence);
 a.equal(oldPositive.size,44);a.equal(previousPositive.size,44);a.equal(allPositive.size,45);
 a.equal(previousPositive.has('03|008|01:1'),false);a.deepEqual(new Map([...allPositive].filter(([k])=>k!=='03|008|01:1')),previousPositive);
 a.equal(neg.size,12);a.deepEqual(new Map([...neg].filter(([k])=>!keys.has(k))),A.nonIncumbentAdjudications(b.regional,old));a.deepEqual(previousPositive,oldPositive);
 for(const r of b.incumbentEvidence[14].records){const id='national-assembly:1996:regional:'+r.districtCode+':'+r.number,be=before.candidacies.find(c=>c.candidacy_id===id),ae=after.candidacies.find(c=>c.candidacy_id===id);a.deepEqual([ae.candidate_name_official,ae.votes,ae.gender,ae.party_name_official,ae.elected_official,be.incumbent_at_election,ae.incumbent_at_election,ae.incumbent_evidence_path],[r.name,r.votes,r.gender,r.party,false,null,false,proof]);}
 const rows=after.rows.filter(r=>ids.has(r.candidacy_id));a.equal(rows.length,28);a.ok(rows.every(r=>r.incumbent===false));
 const restore=(r,field)=>{if(!ids.has(r.candidacy_id))return r;const o={...r,[field]:null,incumbent_verification:'source-conflict'};for(const k of ['incumbent_source','incumbent_evidence','incumbent_evidence_path','incumbent_additional_source'])delete o[k];return o;};
 a.deepEqual(after.candidacies.map(c=>restore(c,'incumbent_at_election')),before.candidacies);a.deepEqual(after.rows.map(c=>restore(c,'incumbent')),before.rows);for(const k of Object.keys(after).filter(k=>!['candidacies','rows'].includes(k)))a.deepEqual(after[k],before[k]);a.equal(JSON.stringify(b.regional),raw);
 const county=after.candidacies.filter(c=>c.contest_id.includes('03|001'));a.deepEqual([county.length,county.filter(c=>c.incumbent_at_election===true).length,county.filter(c=>c.incumbent_at_election===false).length,county.filter(c=>c.incumbent_at_election===null).length],[59,13,5,41]);
 for(const [obj,k,v] of [['records','votes',9734],['records','name','同名異人'],['records','proposedIncumbent',true],['records','nccuRaw','Y'],['documents','sha256','bad'],['contemporary','observed','非新人'],['nccu','sha256','bad']]){let q=structuredClone(b.incumbentEvidence);(obj==='records'||obj==='documents'?q[14][obj][0]:q[14][obj])[k]=v;a.throws(()=>A.nonIncumbentAdjudications(b.regional,q),/五名国代新人证据不符/);}
});
test('public coverage retains original county and national conflict and exact unknown count',async()=>{const C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),o=await C.loadExpansionCoverage('national-assembly',1996,norm,async p=>({ok:true,json:async()=>read(p)}));const c=o.counties.find(x=>x.county==='新北市／台北县'),m=c.metrics.find(x=>x.key==='incumbent_at_election');a.deepEqual([m.complete,m.total,m.auditState,c.status,o.all.status],[18,59,'conflict','conflict','conflict']);a.deepEqual([c.incumbencyAggregateReview.reference,c.incumbencyAggregateReview.afterAdjudication,c.incumbencyAggregateReview.status],[13,13,'reconciled']);a.match(c.sourceConflictNote,/41人.*11人汇总异文保留/);a.ok(c.verificationReports.includes(proof));a.ok(o.all.verificationReports.includes(proof));});

test('independent Nantou Wu two-term evidence changes only one positive adjudication and eight display rows',async()=>{
 const b=await load(),old=b.incumbentEvidence.slice(0,15),raw=JSON.stringify(b.regional),key='03|008|01:1',id='national-assembly:1996:regional:'+key,p='reports/research-handoffs/20261228-assembly96-nantou-wu-two-terms.json',q=b.incumbentEvidence[15];
 a.equal(A.incumbentEvidencePaths[15],p);
 const rawDistrict=b.regional.districts.find(r=>r.code==='03|008|01'),rawCandidate=rawDistrict.candidates.find(r=>r.number===1);
 a.deepEqual([rawDistrict.county,rawCandidate.name,rawCandidate.gender,rawCandidate.party,rawCandidate.votes,rawCandidate.elected,rawCandidate.incumbent],['南投縣','吳國重','男','中國國民黨',36456,true,false]);
 a.deepEqual(q.record,{districtCode:'03|008|01',number:1,name:'吳國重',gender:'男',party:'中國國民黨',votes:36456,elected:true,rawIncumbent:false,priorEffectiveIncumbent:null,nccuRaw:'Y',proposedIncumbent:true});
 a.deepEqual([q.document.sha256,q.laterOriginal.sha256,q.termStart.termStart,q.termEnd.termEnd],['278d993b60ffa7ec820b6877d9e455526c6c74c2cccd964fafbff0cc0068dee2','098d6966b7ff4b4dc4bf34a159dce661390f093592f1e7c6f926cd507678099e','1992-01-01','1996-05-19']);
 const oldPos=A.incumbentAdjudications(b.regional,old),newPos=A.incumbentAdjudications(b.regional,b.incumbentEvidence);
 a.equal(oldPos.size,44);a.equal(newPos.size,45);a.equal(oldPos.has(key),false);
 a.deepEqual(new Map([...newPos].filter(([k])=>k!==key)),oldPos);
 const meta=newPos.get(key);
 a.deepEqual([meta.incumbent_source_variant,meta.incumbent_nccu_variant,meta.incumbent_evidence_path,meta.incumbent_source,meta.incumbent_additional_source],[false,'Y',p,q.document.url,q.laterOriginal.url]);
 a.deepEqual(A.nonIncumbentAdjudications(b.regional,b.incumbentEvidence),A.nonIncumbentAdjudications(b.regional,old));
 const before=A.workspaceSnapshot({...b,incumbentEvidence:old}),after=A.workspaceSnapshot(b);
 const be=before.candidacies.find(c=>c.candidacy_id===id),ae=after.candidacies.find(c=>c.candidacy_id===id);
 a.deepEqual([be.candidate_name_official,be.votes,be.elected_official,be.incumbent_at_election,be.incumbent_source_variant,ae.candidate_name_official,ae.votes,ae.elected_official,ae.incumbent_at_election,ae.incumbent_nccu_variant,ae.incumbent_evidence_path],['吳國重',36456,true,null,false,'吳國重',36456,true,true,'Y',p]);
 const rows=after.rows.filter(r=>r.candidacy_id===id);
 a.equal(rows.length,8);a.ok(rows.every(r=>r.incumbent===true&&r.incumbent_evidence_path===p&&r.elected===true));
 a.deepEqual(rows.map(r=>r.votes),[36456,19038,3371,2121,5179,2364,2743,1640]);
 const restore=(r,field)=>{if(r.candidacy_id!==id)return r;const o={...r,[field]:null,incumbent_verification:'source-conflict'};for(const k of ['incumbent_source','incumbent_evidence','incumbent_evidence_path','incumbent_additional_source','incumbent_nccu_variant'])delete o[k];return o;};
 a.deepEqual(after.candidacies.map(c=>restore(c,'incumbent_at_election')),before.candidacies);
 a.deepEqual(after.rows.map(r=>restore(r,'incumbent')),before.rows);
 a.ok(after.notes[1].includes('现任冲突按逐人证据裁定 45 人'));a.ok(before.notes[1].includes('现任冲突按逐人证据裁定 44 人'));
 a.deepEqual(after.notes.map(n=>n.replace('现任冲突按逐人证据裁定 45 人','现任冲突按逐人证据裁定 44 人')),before.notes);
 for(const k of Object.keys(after).filter(k=>!['candidacies','rows','notes'].includes(k)))a.deepEqual(after[k],before[k]);
 a.equal(JSON.stringify(b.regional),raw);
 for(const [obj,k,v] of [['record','votes',36455],['record','name','同名異人'],['record','nccuRaw','N'],['record','rawIncumbent',true],['document','sha256','bad'],['laterOriginal','sha256','bad'],['termEnd','termEnd','1995-05-19']]){
  const bad=structuredClone(b.incumbentEvidence);bad[15][obj][k]=v;
  a.throws(()=>A.incumbentAdjudications(b.regional,bad),/1996南投吴国重二三届正式任期证据不符/);
 }
});
