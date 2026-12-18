'use strict';
const {test}=require('node:test'), a=require('node:assert/strict');
const fs=require('node:fs'), crypto=require('node:crypto'), path=require('node:path');
const api=require('../history-provincial-council.js');
const raw=require('../assets/history-provincial-council-1994.json');
const proof=require('../assets/history-provincial-council-1994-adjudications.json');
const evidence=require('../reports/pr-backlog/20261219-pr343-regional-name-adjudication.json');
test('two provincial display names agree with bulletin and pinned official spelling without mutating votes or raw snapshot',async()=>{
 a.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'../assets/history-provincial-council-1994.json'))).digest('hex'),'83ffeb852fc8a2ef827f24bbbcd8777c4408ab352d6e075a151f9bf7a12d4cb3');
 a.deepEqual(proof.regionalNameCorrections.names,evidence.cases);
 api.clearPending();
 const d=await api.load(1994,async p=>({ok:true,json:async()=>p.includes('adjudications')?proof:raw}));
 a.deepEqual(api.validate(d),[]);
 for(const e of evidence.cases){
  const old=raw.candidacies.find(c=>c.candidacy_id===e.id), fixed=d.candidacies.find(c=>c.candidacy_id===e.id);
  a.deepEqual(fixed,{...old,candidate_name:e.value});a.equal(old.candidate_name,e.oldName);a.equal(old.candidate_name_official,e.value);
  const oldRows=raw.rows.filter(r=>r.candidacy_id===e.id);
  a.deepEqual(d.rows.filter(r=>r.candidacy_id===e.id),oldRows.map(r=>({...r,name:e.value})));
 }
 api.clearPending();
});
test('regional correction rejects wrong fingerprint, vote total, scope and input spelling',()=>{
 for(const mutate of [
  p=>p.regionalNameCorrections.names[0].sha256='0'.repeat(64),
  p=>p.regionalNameCorrections.names[1].votes++,
  p=>p.regionalNameCorrections.names[1].id=p.regionalNameCorrections.names[0].id,
  p=>p.regionalNameCorrections.names[1].oldName='李庭增',
  p=>delete p.regionalNameCorrections,
 ]){
  const bad=structuredClone(proof);mutate(bad);a.throws(()=>api.adjudicate(raw,bad),/桃园及新竹省议员姓名/);
 }
});
