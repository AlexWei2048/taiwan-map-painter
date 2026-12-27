'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),P=require('../history-provincial-council.js'),raw=require('../assets/history-provincial-council-1994.json'),proof=require('../assets/history-provincial-council-1994-adjudications.json'),roster=require('../reports/research-handoffs/20261207-provincial94-regional-roster-341-343.json');
const root=path.resolve(__dirname,'..','sources/history-expansion/research/1994-provincial-final-nine-rosters/');
test('two name corrections preserve raw, votes, counts and unrelated fields',async()=>{
 const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex');
 const registration=require(path.join(root,'registration-proof.json')),reconciliation=require(path.join(root,'atomic-name-reconciliation.json')),intake=require(path.join(root,'atomic-name-intake.json'));
 a.equal(hash('taipei-winners-original.pdf'),proof.nameCorrections.noticeSha256);
 a.equal(hash(registration.excerptPath),registration.excerptSha256);
 a.equal(registration.fullSourceSha256,proof.nameCorrections.registrationSha256);
 a.deepEqual(proof.nameCorrections.names,intake.names);
 const before=JSON.stringify(raw),legacyProof=structuredClone(proof);delete legacyProof.continuityDecisions;const legacy=P.adjudicate(raw,legacyProof),d=P.adjudicate(raw,proof);
 a.deepEqual(P.validate(d),[]);a.deepEqual(P.coverage(d),P.coverage(raw));a.equal(JSON.stringify(raw),before);
 const changes=reconciliation.plan;a.equal(changes.length,64);a.equal(new Set(changes.map(x=>x.path)).size,64);
 const reversed=structuredClone(d);
 const ids=['provincial-council:1994:regional:01|020:1','provincial-council:1994:regional:01|021:1'];a.deepEqual(proof.continuityDecisions.map(x=>[x.id,x.name,x.votes,x.rows]),[[ids[0],'黃永欽',49361,3],[ids[1],'蔡介雄',68812,8]]);a.deepEqual(reversed.continuityAdjudications,proof.continuityDecisions);delete reversed.continuityAdjudications;
 for(const x of proof.continuityDecisions){const c=reversed.candidacies.find(y=>y.candidacy_id===x.id);a.equal(c.incumbent_at_election,true);a.equal(c.incumbent_source_variant,false);a.equal(c.incumbent_verification,'continuous-service-adjudicated');a.equal(c.identity_adjudication_source,x.source);a.equal(c.votes,x.votes);c.incumbent_at_election=false;delete c.incumbent_source_variant;delete c.incumbent_verification;delete c.identity_adjudication_source;const rr=reversed.rows.filter(y=>y.candidacy_id===x.id);a.equal(rr.length,x.rows);for(const r of rr){a.equal(r.incumbent,true);a.equal(r.incumbent_source_variant,false);a.equal(r.incumbent_verification,'continuous-service-adjudicated');r.incumbent=false;delete r.incumbent_source_variant;delete r.incumbent_verification;}}
 a.deepEqual(reversed,legacy);
 for(const x of changes){const [,table,i,key]=x.path.split('/');a.equal(raw[table][i][key],x.expected);a.equal(d[table][i][key],x.value);a.equal(d[table][i].candidacy_id,x.id);reversed[table][i][key]=x.expected;}
  for(const [i,c] of reversed.candidacies.entries()){
   const x=proof.regionalNameCorrections.names.find(n=>n.id===c.candidacy_id);
   if(x){a.equal(raw.candidacies[i].candidate_name,x.oldName);a.equal(c.candidate_name,x.value);c.candidate_name=x.oldName;}
  }
  for(const [i,r] of reversed.rows.entries()){
   const x=proof.regionalNameCorrections.names.find(n=>n.id===r.candidacy_id);
   if(x){a.equal(raw.rows[i].name,x.oldName);a.equal(r.name,x.value);r.name=x.oldName;}
  }
 for(const table of ['candidacies','rows']){
  const earlier=new Set(proof.decisions.map(x=>x.id));
  for(let i=0;i<raw[table].length;i++)if(!earlier.has(raw[table][i].candidacy_id))a.deepEqual(reversed[table][i],raw[table][i]);
 }
 a.deepEqual(d.townProfiles,raw.townProfiles);a.deepEqual(d.contests,raw.contests);
 for(const x of intake.names){a.ok(roster.winners.some(w=>w.number===x.ballot&&w.name===x.value&&w.votes===x.votes));a.equal(d.candidacies.find(c=>c.candidacy_id===x.id).candidate_name,x.value);}
 for(const x of intake.held){const c=d.candidacies.find(c=>c.ballot_number===String(x.key)&&c.votes===x.votes);a.equal(raw.candidacies.find(y=>y.candidacy_id===c.candidacy_id).candidate_name,x.nccu);a.equal(c.candidate_name,proof.regionalNameCorrections.names.find(y=>y.id===c.candidacy_id).value);}
 const bad=structuredClone(proof);bad.nameCorrections.names[0].votes++;a.throws(()=>P.adjudicate(raw,bad),/姓名原件纠错档案不符/);const badContinuity=structuredClone(proof);badContinuity.continuityDecisions[0].sha256='0'.repeat(64);a.throws(()=>P.adjudicate(raw,badContinuity),/连续任职裁定档案不符/);
 P.clearPending();try{const runtime=await P.load(1994,async f=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',f.split('?')[0]),'utf8'))}));a.deepEqual(runtime,d);const county=runtime.rows.find(r=>r.candidacy_id===intake.names[0].id&&r.level==='district').county;const csv=P.exportSelection(runtime,{scope:'county',county});a.ok(csv.includes('周錫瑋'));a.ok(csv.includes('林錫耀'));a.ok(!csv.includes('周鍚瑋'));a.ok(!csv.includes('林鍚耀'));const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});const localized=P.exportSelection(runtime,{scope:'county',county:norm(county)},norm);a.ok(localized.includes(norm('周錫瑋')));a.ok(localized.includes(norm('林錫耀')));}finally{P.clearPending();}
});
