'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),V=require('../scripts/village-evaluation.cjs'),audit=require('../scripts/council-reporting-pingtung-681-village-audit.cjs');
const path='sources/history-expansion/research/2026-pingtung-indigenous-ris-cec-official-code-509/evidence.json',read=p=>JSON.parse(fs.readFileSync(p)),p=read(path),g=read('assets/village-geography.json'),f=read('assets/village-history/2026-11-26-council-canonical/10013.json');
const hash=j=>crypto.createHash('sha256').update(JSON.stringify(j)+'\n').digest('hex');
test('Pingtung #869 509 exact codes; original reporting, geometry and held units intact',()=>{
 let n=0;
 for(const q of p.shards){
  const s=read(q.path),old=C.pingtung2026OfficialCodesPrior(s);A.ok(old);A.equal(hash(old),q.oldSHA256);A.equal(hash(s),q.newSHA256);
  A.deepEqual(C.pingtung2026OfficialCodesPrior({...s,file:q.path}),old);A.equal(C.pingtung2026OfficialCodesPrior({...s,file:'wrong'}),null);A.equal(C.pingtung2026OfficialCodesPrior({...s,extra:true}),null);
  const good=new Map(q.accepted.map(r=>[r.id,r]));for(const u of s.units){const a=good.get(u.id);if(!a){A.deepEqual(u,old.units.find(x=>x.id===u.id));A.ok(q.held.some(x=>x.id===u.id));continue}
   A.equal(u.sourceCode,a.code);A.deepEqual(u.stationIds,a.stationIds);A.deepEqual(u.sourceCodeEvidence,{kind:'official_ris_cec_election_period',proofFile:path,risMonths:['11509','11510','11511'],electionDate:'2026-11-28'});A.equal(u.sourceCodeStatus,'official_ris_election_period_corroborated');n++;
  }
  A.deepEqual(C.validate(s),[]);A.deepEqual(R.reconcile(s),R.reconcile(old));A.deepEqual(audit.audit(read,s,read('assets/history-2026.json')),audit.audit(read,old,read('assets/history-2026.json')));
  const pg=C.shardGeometrySelection(g,s),op=C.shardGeometrySelection(g,old);A.deepEqual(pg,op);A.equal(pg.exactElectionDayBoundary,false);
  const sm=C.shardReferenceMatches(s,f),om=C.shardReferenceMatches(old,f),sg=C.shardCombinedReferences(s,f),og=C.shardCombinedReferences(old,f);A.deepEqual(sm,om);A.deepEqual(sg,og);A.deepEqual(C.displayLocations(s,pg,f,sm,sg,g),C.displayLocations(old,op,f,om,og,g));
  const x=V.evaluate({...old,file:q.path},{issues:[]},[],[]),y=V.evaluate({...s,file:q.path},{issues:[]},[],[]);A.equal(x.missingCodes-y.missingCodes,q.accepted.length);delete x.missingCodes;delete y.missingCodes;A.deepEqual(x,y);
  for(const alter of [u=>u.sourceCode='10013999999',u=>u.sourceCodeEvidence.proofFile='wrong',u=>u.votes[0][1]++,u=>u.stationIds[0]='9999']){const z=structuredClone(s);alter(z.units.find(u=>good.has(u.id)));A.equal(C.pingtung2026OfficialCodesPrior(z),null);A.throws(()=>audit.audit(read,z,read('assets/history-2026.json')));}
  console.log(q.ballot,q.accepted.length,'remaining',q.held.length,'maps',sm.size,sg.size,'audit',R.reconcile(s).checks);
 }
 A.equal(n,509);
});
