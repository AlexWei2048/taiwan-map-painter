'use strict';
// Read-only: node replay-incumbency-receipt.cjs <pinned-main-or-Pages-root> <originals>
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]), originals=path.resolve(process.argv[3]);
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const e=JSON.parse(fs.readFileSync(path.join(__dirname,'candidate-evidence.json'),'utf8'));
const digest=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const expected={'cec_北':'cec_北.pdf','cec_南':'cec_南.pdf',nccu_candidate:'nccu_candidate.html'};
for (const [key,name] of Object.entries(expected)) assert.equal(digest(path.join(originals,name)),e.sources[key].sha256);
const adapterPath='history-assembly-1996.js',adapter=require(path.join(root,adapterPath));
const rawPath='sources/history-expansion/national-assembly-1996-regional-raw-reconciled.json';
const taskId='95071c69f6749ae75fde728a';
(async()=>{
 const b=await adapter.load(async p=>({ok:true,json:async()=>read(p)})),snapshot=adapter.workspaceSnapshot(b);
 const cs=snapshot.contests.filter(c=>c.county_name==='高雄市'&&c.electorate==='regional');
 const districtIds=new Set(cs.map(c=>c.contest_id));
 const current=snapshot.candidacies.filter(c=>districtIds.has(c.contest_id));
 assert.equal(current.length,29);assert.equal(current.filter(c=>c.elected_official).length,15);
 let recommendationBlanks=0;
 const candidates=e.records.map(r=>{
  const id='national-assembly:1996:regional:'+r.district_code+':'+r.number;
  const [c]=current.filter(x=>x.candidacy_id===id);
  const [d]=b.regional.districts.filter(x=>x.code===r.district_code);
  const [raw]=d.candidates.filter(x=>x.number===r.number);
  assert.equal(c.candidate_name_official,r.name);assert.equal(c.gender,r.gender);
  assert.equal(c.party_name_official,r.bulletin_party_raw??'無');
  assert.equal(c.votes,raw.votes);
  assert.equal(c.elected_official,r.existing_elected);
  assert.equal(raw.incumbent,r.existing_incumbent);
  if(r.bulletin_party_raw===null)recommendationBlanks++;
  const proposed=r.incumbency_evidence_status==='confirmed_current'?true:null;
  if(proposed===true || r.status==='existing_only_conflict_unresolved') assert.equal(c.incumbent_at_election,null);
  if(proposed===true) assert.equal(r.nccu_incumbent_raw,'Y');
  return {candidacyId:id,contestId:c.contest_id,districtCode:r.district_code,number:r.number,name:r.name,
   elected:c.elected_official,votes:c.votes,rawIncumbent:raw.incumbent,effectiveIncumbent:c.incumbent_at_election,
   nccuIncumbent:r.nccu_incumbent_raw==='Y',proposedIncumbent:proposed,status:r.incumbency_evidence_status,
   source:{...e.sources[r.source_key],page:r.source_pdf_page},locator:r.incumbency_evidence};
 });
 const review=candidates.filter(r=>r.proposedIncumbent===true);
 assert.equal(recommendationBlanks,8);assert.equal(review.length,3);assert.equal(review.filter(r=>r.elected).length,2);
 assert.deepEqual(review.map(x=>x.name),['顏明聖','周信男','劉貞祥']);
 assert.equal(candidates.find(x=>x.name==='謝仲瑜').proposedIncumbent,null);
 assert.deepEqual(candidates.filter(r=>r.effectiveIncumbent===true).map(r=>r.name),['劉憲同']);
 const output={status:'evidence_verified_needs_effective_field_routing',taskId,
  relatedConflictTaskId:'14130cecac8d9396690fe631',electionDate:'1996-03-23',office:'national-assembly',electorate:'regional',historicalCounty:'高雄市',
  effectiveField:'incumbent_at_election',rawPath,rawSha256:digest(path.join(root,rawPath)),adapterPath,adapterSha256:digest(path.join(root,adapterPath)),
  evidenceSources:e.sources,candidateChanges:review,alreadyAdopted:candidates.filter(r=>r.effectiveIncumbent===true).map(r=>({...r,adoptedEvidencePath:'reports/research-handoffs/20261207-assembly96-incumbency-34.json'})),
  held:candidates.filter(r=>r.effectiveIncumbent===null&&r.proposedIncumbent===null&&r.status!=='not_independently_adjudicated'),
  productionUpdates:[]};
 console.log(JSON.stringify(output,null,2));
})().catch(err=>{console.error(err);process.exitCode=1;});
