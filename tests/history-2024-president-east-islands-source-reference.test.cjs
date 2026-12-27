'use strict';
const test=require('node:test'),A=require('node:assert/strict'),crypto=require('node:crypto');
const V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),E=require('../scripts/village-evaluation.cjs'),repair=require('../village-geometry-repair.js'),proof=require('../reports/research-handoffs/20261226-2024-president-taitung-kinmen-lienchiang-source-reference-replay.json'),formal=require('../assets/history-president-2024.json'),registry=require('../assets/village-geography.json'),pack=require('../assets/village-dated-geometry-repairs.json');
const read=p=>require('../'+p),blob=s=>{const b=Buffer.from(JSON.stringify(s)+'\n');return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob '+b.length+'\0'),b])).digest('hex')};
test('2024 three counties nine exact candidate references and scoped NCCU reporting statistics preserve every original data cell and map',()=>{
 let tally=[0,0,0,0,0,0,0];
 for(const q of proof.formalRuntime){
  const file='assets/village-elections/2024-president-regional/'+q.code+'.json',s=read(file),e=proof.countyEvidence[q.code],prior=structuredClone(s);
  prior.candidates.forEach((c,i)=>c.candidacyRef=e.oldRefs[i]);prior.verification.nccu={status:'unchecked'};
  A.equal(blob(prior),e.oldShard);A.deepEqual(s.units,prior.units);A.deepEqual(V.validate(s),[]);
  A.deepEqual(s.candidates.map(c=>c.candidacyRef),e.newRefs);
  for(const c of s.candidates){const f=formal.candidacies.find(x=>x.candidacy_id===c.candidacyRef);A.ok(f&&f.contest_id==='president:2024:'+s.county);A.equal(f.votes,s.units.reduce((n,u)=>n+u.votes.find(v=>v[0]===c.id)[1],0))}
  A.deepEqual(R.reconcile(s),R.reconcile(prior));A.equal(R.reconcile(s).checks,q.checks);A.deepEqual(R.reconcile(s).issues,[]);
  const old=E.evaluate({...prior,file},{issues:[]},[],[],null),cur=E.evaluate({...s,file},{issues:[]},[],[],null);
  A.equal(cur.source.nccu,'record');A.equal(old.source.nccu,'unchecked');A.deepEqual({...cur,source:old.source},old);
  A.equal(cur.status.sources,'partial_verified');A.equal(cur.status.boundary,'unknown');A.equal(s.verification.nccu.villageCandidateVotesCrosschecked,false);A.equal(s.verification.nccu.countyCandidateVotesCrosschecked,true);
  A.equal(e.nccu.printedStatisticCells+e.nccu.arithmeticallyCorroborated,s.units.length*4);
  const plan=V.shardGeometrySelection(registry,s),f=plan.files[0],g=repair.apply(f,read(f),pack),matches=V.shardReferenceMatches(s,g),combined=V.shardCombinedReferences(s,g);
  A.deepEqual(plan,V.shardGeometrySelection(registry,prior));A.deepEqual(matches,V.shardReferenceMatches(prior,g));A.deepEqual(combined,V.shardCombinedReferences(prior,g));
  A.equal(matches.size,q.maps);A.equal(combined.size,q.combined);A.ok(s.units.filter(u=>u.unitType==='combined').every(u=>!matches.has(u.id)));
  tally=tally.map((n,i)=>n+[s.units.length,s.units.flatMap(u=>u.votes).length,s.units.length*4,e.nccu.literalPrintedStatisticCells,e.nccu.variantPrintedStatisticCells,e.nccu.arithmeticallyCorroborated,s.candidates.length][i]);
 }
 A.deepEqual(tally,[185,555,740,715,20,5,9]);
});
