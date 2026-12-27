'use strict';
const test=require('node:test'),A=require('node:assert/strict'),crypto=require('node:crypto'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),manifest=require('../assets/village-elections/manifest.json'),formal=require('../assets/history-president-2024.json'),P=require('../reports/research-handoffs/20261226-2024-president-national-county-reference-replay.json');
const blob=s=>{const b=Buffer.from(JSON.stringify(s)+'\n');return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob '+b.length+'\0'),b])).digest('hex')};
test('2024 presidential nationwide all 22 original reporting scopes preserve source bytes and 66 true county candidate references',()=>{
 const d=manifest.datasets.find(x=>x.id==='2024-president-regional');A.equal(d.counties.length,22);
 const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'],national=Object.fromEntries(fields.map(k=>[k,0])),votes=[0,0,0];let count=0,combined=0,cells=0,stats=0,checks=0,refCorrections=0,sourceUpdates=0;
 for(const r of P.details){
  const entry=d.counties.find(e=>e.code===r.code),s=require('../'+entry.file),old=structuredClone(s);
  if(r.refCorrections)for(const c of old.candidates)c.candidacyRef=c.candidacyRef.replace(s.county,'南投县');
  if(r.oldSource!==r.newSource){old.verification.nccu={status:'unchecked'};sourceUpdates++}
  if(r.allowedDecisionAppend)old.verification.decision=r.allowedDecisionAppend.oldDecision;
  A.equal(blob(old),r.oldSha,'restore exact prior data bytes '+r.code);A.deepEqual(V.validate(s),[]);A.deepEqual(R.reconcile(s),R.reconcile(old));A.equal(R.reconcile(s).checks,r.checks);A.deepEqual(R.reconcile(s).issues,[]);
  for(const c of s.candidates){const q=formal.candidacies.find(x=>x.candidacy_id===c.candidacyRef);A.ok(q&&q.contest_id==='president:2024:'+s.county);const total=s.units.reduce((n,u)=>n+u.votes.find(x=>x[0]===c.id)[1],0);A.equal(q.votes,total);votes[Number(c.number)-1]+=total}
  for(const k of fields)national[k]+=s.units.reduce((n,u)=>n+u.statistics[k],0);
  count+=s.units.length;combined+=s.units.filter(u=>u.unitType==='combined').length;cells+=s.units.flatMap(u=>u.votes).length;stats+=s.units.length*4;checks+=r.checks;refCorrections+=r.refCorrections;
 }
 A.deepEqual([count,combined,cells,stats,checks,refCorrections,sourceUpdates],[7738,11,23214,30952,2730,60,6]);
 A.deepEqual(national,Object.fromEntries(fields.map(k=>[k,formal.national[k]])));A.deepEqual(votes,[1,2,3].map(n=>formal.national.candidate_totals.find(x=>Number(x.number)===n).votes));
});
