'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),V=require('../scripts/village-evaluation.cjs'),read=p=>JSON.parse(fs.readFileSync(p));
const proofPath='sources/history-expansion/research/2026-kaohsiung-indigenous-ris-cec-official-code-1346/evidence.json',P=read(proofPath),g=read('assets/village-geography.json'),f=read('assets/village-history/2026-11-26-council-canonical/64000.json'),parent=read('assets/history-2026.json');
const hash=(j,suffix)=>crypto.createHash('sha256').update(JSON.stringify(j)+suffix).digest('hex');
test('Kaohsiung 1346 official RIS codes only; original raw, old maps, audits, all scope holds intact',()=>{
 let n=0;
 for(const q of P.shards){
  const audit=require('../scripts/council-reporting-kaohsiung-803-'+q.ballot+'-audit.cjs'),s=read(q.path),old=C.kaohsiung2026OfficialCodesPrior(s);A.ok(old);A.equal(hash(old,q.suffix),q.oldSHA256);A.equal(hash(s,q.suffix),q.newSHA256);
  A.deepEqual(C.kaohsiung2026OfficialCodesPrior({...s,file:q.path}),old);A.equal(C.kaohsiung2026OfficialCodesPrior({...s,file:'wrong'}),null);A.equal(C.kaohsiung2026OfficialCodesPrior({...s,unexpected:true}),null);
  const good=new Map(q.accepted.map(r=>[r.id,r]));for(const u of s.units){const a=good.get(u.id);if(!a){A.deepEqual(u,old.units.find(x=>x.id===u.id));A.ok(q.held.some(x=>x.id===u.id));continue}
   const prev=old.units.find(x=>x.id===u.id);A.equal(prev.sourceCode,null);A.equal(prev.sourceCodeStatus,'not_in_source_pending');A.equal(u.sourceCode,a.code);A.equal(u.unitType,'village');A.ok(u.statistics.registered_voters>0);A.deepEqual(u.stationIds,a.stationIds);A.deepEqual(u.sourceCodeEvidence,{kind:'official_ris_cec_election_period',proofFile:proofPath,risMonths:['11509','11510','11511'],electionDate:'2026-11-28'});A.equal(u.sourceCodeStatus,'official_ris_election_period_corroborated');n++;
  }
  A.deepEqual(C.validate(s),[]);const rr=R.reconcile(s);A.deepEqual(rr,R.reconcile(old));A.deepEqual(rr.issues,[]);
  const oa=audit.audit(read,old,parent),na=audit.audit(read,s,parent);A.deepEqual(oa,na);A.deepEqual(audit.audit(read,{...s,file:q.path},parent),oa);
  const op=C.shardGeometrySelection(g,old),np=C.shardGeometrySelection(g,s);A.deepEqual(op,np);A.equal(np.exactElectionDayBoundary,false);
  const om=C.shardReferenceMatches(old,f),nm=C.shardReferenceMatches(s,f),og=C.shardCombinedReferences(old,f),ng=C.shardCombinedReferences(s,f);A.deepEqual(om,nm);A.deepEqual(og,ng);
  A.deepEqual(C.displayLocations(old,op,f,om,og,g),C.displayLocations(s,np,f,nm,ng,g));
  A.deepEqual([nm.size,ng.size],q.ballot==='plains'?[747,34]:[748,40]);
  const x=V.evaluate({...old,file:q.path},{issues:[]},[],[]),y=V.evaluate({...s,file:q.path},{issues:[]},[],[]);A.equal(x.missingCodes-y.missingCodes,q.accepted.length);delete x.missingCodes;delete y.missingCodes;A.deepEqual(x,y);
  for(const alter of [u=>u.sourceCode='64000999999',u=>u.sourceCodeEvidence.proofFile='bad',u=>u.votes[0][1]++,u=>u.stationIds[0]='9999']){const d=structuredClone(s);alter(d.units.find(u=>good.has(u.id)));A.equal(C.kaohsiung2026OfficialCodesPrior(d),null);A.throws(()=>audit.audit(read,d,parent))}
  console.log(q.ballot,q.accepted.length,'remaining',q.held.length,'maps',nm.size,ng.size,'reconcile',rr.checks,'audit',na.checks);
 }
 A.equal(n,1346);
});
