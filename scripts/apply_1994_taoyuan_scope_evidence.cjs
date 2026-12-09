'use strict';
// Read the reviewed official gazette transcription; never infer candidate fields.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),report='reports/1994-taoyuan-council-scope-evidence-20261202.json';
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const normalize=s=>norm(s).replaceAll('臺','台');
function apply(archive,evidence,proof){
 const a=structuredClone(archive),e=structuredClone(evidence);
 assert.equal(proof.election_date,'1994-01-29');
 assert.equal(proof.source_sha256,'7ea7c6938808b1f14667e7ad158fca414f83158cabd654b5b3d4bc4e7f7884a9');
 const ds=a.districts.filter(d=>d.county===proof.county);
 assert.equal(ds.length,12);assert.equal(ds.reduce((n,d)=>n+d.candidates.length,0),137);
 for(const change of proof.changes){
  const d=ds.find(d=>d.number===change.number);assert.ok(d);
  assert.deepEqual(d.candidates,change.candidates,'candidate values must match reviewed baseline');
  assert.equal(d.valid_votes,change.valid_votes);assert.equal(d.candidates.length,change.candidate_count);
  const actual=Object.fromEntries(['electorate','scope','scope_names'].map(k=>[k,d[k]]));
  assert.ok(JSON.stringify(actual)===JSON.stringify(change.before)||JSON.stringify(actual)===JSON.stringify(change.after),'refuse later conflicting scope');
  Object.assign(d,change.after,{scope_source:proof.source_url+'#page=283',scope_source_locator:proof.source_locator,
   scope_geometry_note:change.number===5?'区域选区含复兴乡非山地少数民族选民；地图按乡镇范围示意，不能将选区票数全部记为大溪镇。':'全县该类少数民族选民选区；地图按当届乡镇行政范围示意，不代表乡镇全体选民，不能将选区票数全部记为复兴乡。'});
 }
 const cs=ds.flatMap(d=>d.candidates.map(c=>({d,c}))),checks=[],unmatched=[];
 assert.equal(proof.winner_rows.length,60);assert.equal(new Set(proof.winner_rows.map(r=>r.name)).size,60);
 for(const row of proof.winner_rows){
  const matches=cs.filter(({c})=>normalize(c[1])===normalize(row.name));
  if(!matches.length){assert.ok(proof.withheld_name_variants.some(v=>v.sequence===row.sequence&&v.gazette===row.name));unmatched.push(row.name);continue;}
  assert.equal(matches.length,1,'ambiguous candidate identity');const {d,c}=matches[0];assert.equal(c[5],true);
  checks.push({year:1994,office:'council',county:'桃园县',kind:'candidate_elected:'+normalize(c[1]),expected:true,
   electorate:d.electorate,contest_id:'1994-council-counties:桃园县:'+d.electorate+':第'+d.number+'选举区',ballotNumber:c[0],
   source:proof.source_url+'#page='+row.pdf_page,report,
   label:normalize(c[1])+'：官方县志表6-15当选姓名一致',originalName:row.name,sourceRow:row.sequence,
   note:'县志为事后编修史料；只核当选姓名，不独立确认完整候选名录、得票、推荐政党或投票日现任；表内编号不是号次、乡镇不是选区。'});
 }
 assert.equal(checks.length,59);assert.deepEqual(unmatched,['王唯任']);
 // Preserve existing evidence order, including order established by other importers.
 const pending=new Map(checks.map(c=>[c.sourceRow,c]));
 e.verifiedChecks=e.verifiedChecks.map(c=>{
  if(c.report!==report)return c;
  assert.ok(pending.has(c.sourceRow),'duplicate or obsolete reviewed check');
  const replacement=pending.get(c.sourceRow);pending.delete(c.sourceRow);return replacement;
 });
 e.verifiedChecks.push(...pending.values());
 // Other existing references to the corrected contest must keep the same identity.
 const map=id=>typeof id==='string'?id.replace(/^1994-council-counties:桃园县:regional:第12选举区(?=:|$)/,'1994-council-counties:桃园县:mountain:第12选举区'):id;
 for(const entry of e.entries){if(entry.year!==1994||entry.office!=='council'||normalize(entry.county)!=='桃园县')continue;
  for(const key of ['contestIds','candidateIds'])if(entry[key])entry[key]=entry[key].map(map);
 }
 for(const check of e.verifiedChecks)if(check.contest_id)check.contest_id=map(check.contest_id);
 const index={county:proof.county,election_date:proof.election_date,office:'council',status:'official_gazette_scope_and_elected_names_only',report,source_url:proof.source_url,source_locator:proof.source_locator,source_sha256:proof.source_sha256,verified:{scopes:3,elected_names:59},unmatched_names:unmatched,limitation:proof.limits.join('；')};
 // Replace the reviewed index in place, preserving subsequent independent evidence.
 const existingIndex=a.independent_source_checks.findIndex(c=>c.report===report);
 assert.ok(a.independent_source_checks.filter(c=>c.report===report).length<=1,'duplicate reviewed index');
 if(existingIndex<0)a.independent_source_checks.push(index);else a.independent_source_checks[existingIndex]=index;
 // Verify every non-geographic candidate/statistic field is preserved.
 for(let i=0;i<archive.districts.length;i++){
  const before=structuredClone(archive.districts[i]),after=structuredClone(a.districts[i]);
  for(const key of ['electorate','scope','scope_names','scope_source','scope_source_locator','scope_geometry_note']){delete before[key];delete after[key];}
  assert.deepEqual(after,before);
 }
 return {archive:a,evidence:e,summary:{correctedScopes:3,correctedElectorates:1,winnerChecks:59,unmatchedNames:1,newCandidateValues:0}};
}
if(require.main===module){
 const files=['assets/history-local-1994-council.json','reports/coverage-evidence-v2.json'];
 const result=apply(...files.map(read),read(report));
 for(const [i,key] of ['archive','evidence'].entries()){
  const value=JSON.stringify(result[key],null,2)+'\n',p=path.join(root,files[i]);
  if(fs.readFileSync(p,'utf8')!==value)fs.writeFileSync(p,value);
 }
 console.log('TAOYUAN_SCOPE '+JSON.stringify(result.summary));
}
module.exports={apply};
