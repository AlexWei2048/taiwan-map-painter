'use strict';
const fs=require('node:fs'),p=require('node:path'),a=require('node:assert/strict'),h=require('node:crypto');
const root=p.resolve(process.argv[2]), read=f=>JSON.parse(fs.readFileSync(p.join(root,f),'utf8')), local=f=>JSON.parse(fs.readFileSync(p.join(__dirname,f),'utf8'));
const intake=local('atomic-name-intake.json');
const reg=local('registration-proof.json');
function hash(f){return h.createHash('sha256').update(fs.readFileSync(f)).digest('hex');}
a.equal(hash(p.join(__dirname,reg.excerptPath)),reg.excerptSha256);
a.equal(hash(p.join(__dirname,'taipei-winners-original.pdf')),intake.winnerPdfSha256);
if(process.argv[3]) a.equal(hash(process.argv[3]),reg.fullSourceSha256,'Official registration original differs');
const api=require(p.join(root,'history-provincial-council.js'));
(async()=>{
 const data=await api.load(1994,async f=>({ok:true,json:async()=>read(f.split('?')[0])}));
 a.deepEqual(api.validate(data),[]);
 const copy=structuredClone(data), unsafe=structuredClone(data);let bad=0;
 const counts={candidacyIdentityFields:0,districtRows:0,townRows:0};
 const plan=[];
 for(const x of intake.names){
  const i=copy.candidacies.findIndex(z=>z.candidacy_id===x.id);a.ok(i>=0);
  const cand=copy.candidacies[i];
  a.equal(cand.elected_official,true);a.equal(cand.votes,x.votes);
  a.equal(Number(cand.ballot_number),x.ballot);
  a.equal(cand.contest_id,'provincial-council:1994:regional:01|001');
  a.equal(cand.candidate_name,x.expected);a.equal(cand.candidate_name_official,x.expected);
  unsafe.candidacies[i].candidate_name=x.value;
  for(const field of ['candidate_name','candidate_name_official']){
   plan.push({path:'/candidacies/'+i+'/'+field,id:x.id,expected:x.expected,value:x.value});
   cand[field]=x.value;counts.candidacyIdentityFields++;
  }
  const selected=copy.rows.map((r,j)=>[r,j]).filter(([r])=>r.candidacy_id===x.id);
  a.equal(selected.length,30);
  a.equal(selected.filter(([r])=>r.level==='district').length,1);
  a.equal(selected.filter(([r])=>r.level==='town').length,29);
  for(const [r,j] of selected){
    a.equal(r.name,x.expected); a.equal(Number(r.number),x.ballot);a.equal(r.contest_id,cand.contest_id);
    plan.push({path:'/rows/'+j+'/name',id:x.id,expected:x.expected,value:x.value});
    r.name=x.value;counts[r.level==='town'?'townRows':'districtRows']++;
  }
 }
 bad=api.validate(unsafe).length;
 a.ok(bad>=60);
 a.deepEqual(api.validate(copy),[]);
 a.deepEqual(api.coverage(copy),api.coverage(data));
 // Reverse the proposed name edits; hold every other resolved field byte-identical.
 for(const x of plan){
  const [,array,index,k]=x.path.split('/');
  a.equal(copy[array][index][k],x.value);
  copy[array][index][k]=x.expected;
 }
 a.equal(JSON.stringify(copy),JSON.stringify(data));
 console.log(JSON.stringify({oldShallowPatchValidationErrors:bad,atomicEffectiveNameValueCount:plan.length,counts,plan},null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
