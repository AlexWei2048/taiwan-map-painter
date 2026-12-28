'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path');
const A=require('../history-assembly-1996.js');
const read=p=>JSON.parse(readFileSync(join(__dirname,'..',p),'utf8'));
const load=async()=>{A.clearPending();return A.load(async p=>({ok:true,json:async()=>read(p)}));};
const wanted=new Map([['02|000|01:11',['顏明聖',25147,true]],['02|000|01:14',['周信男',22149,false]],['02|000|02:2',['劉貞祥',49208,true]]]);
const id=key=>'national-assembly:1996:regional:'+key;
test('#88: the official current-term evidence changes only three effective fields',async()=>{
 const b=await load(), prior=JSON.stringify(b.regional);
 const base=A.workspaceSnapshot({...b,incumbentEvidence:b.incumbentEvidence.slice(0,3)}), current=A.workspaceSnapshot({...b,incumbentEvidence:b.incumbentEvidence.slice(0,4)});
 const fixed=new Set([...wanted.keys()].map(id));
 for(const [key,expected] of wanted){
  const before=base.candidacies.find(x=>x.candidacy_id===id(key)), after=current.candidacies.find(x=>x.candidacy_id===id(key));
  assert.deepEqual([after.candidate_name_official,after.votes,after.elected_official],expected);
  assert.equal(before.incumbent_at_election,null);
  assert.equal(after.incumbent_at_election,true);
  assert.equal(after.incumbent_source_variant,false);
  assert.match(after.incumbent_source,/^https:\/\/bulletin\.cec\.gov\.tw\//);
  const rows=current.rows.filter(x=>x.candidacy_id===id(key)); assert.ok(rows.length>1); assert.ok(rows.every(x=>x.incumbent===true));
 }
 current.evidence=base.evidence; current.notes=base.notes;
 for (const k of ['contests','elections','townProfiles','listGroups','regionalNational','geography']) assert.deepEqual(current[k],base[k]);
 const keep=(row,isRow)=>{
  if(!fixed.has(row.candidacy_id))return row;
  const o={...row}; o[isRow?'incumbent':'incumbent_at_election']=null;
  o.incumbent_verification='source-conflict';
  for(const k of ['incumbent_source','incumbent_evidence','incumbent_evidence_path','incumbent_additional_source'])delete o[k];
  return o;
 };
 assert.deepEqual(current.candidacies.map(x=>keep(x,false)),base.candidacies);
 assert.deepEqual(current.rows.map(x=>keep(x,true)),base.rows);
 assert.equal(JSON.stringify(b.regional),prior);
});
test('#88: stale vote or wrong candidate identity is rejected instead of applied',async()=>{
 const b=await load(); const allProof=b.incumbentEvidence,proof=allProof.slice(0,15);
 assert.equal(proof.length,15);
 assert.equal(allProof.length,16);
 const oldPositive=A.incumbentAdjudications(b.regional,proof),newPositive=A.incumbentAdjudications(b.regional,allProof);
 assert.equal(oldPositive.size,44);assert.equal(newPositive.size,45);
 assert.equal(oldPositive.has('03|008|01:1'),false);
 assert.equal(newPositive.get('03|008|01:1').incumbent_evidence_path,'reports/research-handoffs/20261228-assembly96-nantou-wu-two-terms.json');
 assert.deepEqual(new Map([...newPositive].filter(([key])=>key!=='03|008|01:1')),oldPositive);
 assert.equal(A.incumbentEvidencePaths.length,16);
 assert.equal(A.incumbentEvidencePaths[15],'reports/research-handoffs/20261228-assembly96-nantou-wu-two-terms.json');
 assert.equal(A.incumbentEvidencePaths[14],'reports/research-handoffs/20261228-assembly96-taipei-county-green-newcomers5.json');
 assert.equal(A.incumbentEvidencePaths[5],'reports/research-handoffs/20261226-assembly96-tainan-first-candidacy.json');
 assert.equal(A.incumbentEvidencePaths[6],'reports/research-handoffs/20261226-assembly96-tainan-county-first-candidacy.json');
 assert.equal(A.incumbentEvidencePaths[7],'reports/research-handoffs/20261226-assembly96-taichung-county-first-candidacy.json');
 assert.equal(A.incumbentEvidencePaths[8],'reports/research-handoffs/20261226-assembly96-pingtung-first-candidacy.json');
 assert.equal(A.incumbentEvidencePaths[9],'reports/research-handoffs/20261226-assembly96-kaohsiung-single-term.json');
 assert.equal(A.incumbentEvidencePaths[10],'reports/research-handoffs/20261227-assembly96-yunlin-first-candidacy.json');
 assert.equal(A.incumbentEvidencePaths[11],'reports/research-handoffs/20261227-assembly96-nantou-single-term.json');
 assert.equal(A.incumbentEvidencePaths[13],'reports/research-handoffs/20261227-assembly96-taipei-county-lin-service.json');
 for(const [field,value] of [['votes',0],['name','同名异人']]){
  for(const evidence of [proof,allProof]){
   const bad=structuredClone(evidence);bad[3].candidateChanges[0][field]=value;
   assert.throws(()=>A.incumbentAdjudications(b.regional,bad),/高雄市现任逐人裁定不符/);
  }
 }
});
test('#88: the public coverage path counts 5 of 29 without treating a matched aggregate as verified people',async()=>{
 const C=require('../history-coverage.js'), norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
 const result=await C.loadExpansionCoverage('national-assembly',1996,norm,async p=>({ok:true,json:async()=>read(p)}));
 const city=result.counties.find(x=>x.county==='原高雄市');
 const m=city.metrics.find(x=>x.key==='incumbent_at_election');
 assert.deepEqual([m.complete,m.total,m.auditState],[5,29,'unverified']);
 assert.deepEqual([city.incumbencyAggregateReview.reference,city.incumbencyAggregateReview.status],[4,'reconciled']);
});
