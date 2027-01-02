'use strict';
const test=require('node:test'), A=require('node:assert/strict'),fs=require('node:fs');
const C=require('../history-village-core.js'),reg=require('../assets/village-geography.json');
const read=f=>JSON.parse(fs.readFileSync(f));
const crypto=require('node:crypto'),sha=b=>crypto.createHash('sha256').update(b).digest('hex'),git=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const codeProofPath='sources/history-expansion/research/2026-taoyuan-indigenous-ris-cec-official-code-1042/evidence.json';
function originalPrintedShard(ballot){
 const proofBytes=fs.readFileSync(codeProofPath);A.equal(git(proofBytes),'41706ace73dd5320476dfef723863408eb9f7a7c');
 const p=JSON.parse(proofBytes).shards.find(x=>x.ballot===ballot),rawPath='assets/village-elections/2026-council-'+ballot+'/68000.json',bytes=fs.readFileSync(rawPath),s=JSON.parse(bytes);
 A.equal(p.new.path,rawPath);A.equal(p.prior.path,rawPath);A.equal(bytes.length,p.new.bytes);A.equal(sha(bytes),p.new.sha256);A.equal(git(bytes),p.new.gitBlob);
 const prior=C.taoyuan2026IndigenousOfficialCodesPrior(s);A.ok(prior,'authenticate complete official-code-only inverse before any original #790 subset');
 const priorBytes=Buffer.from(JSON.stringify(prior)+'\n');A.equal(priorBytes.length,p.prior.bytes);A.equal(sha(priorBytes),p.prior.sha256);A.equal(git(priorBytes),p.prior.gitBlob);
 const n=ballot==='plains'?527:515,byId=new Map(p.acceptedRows.map(r=>[r.id,r]));A.equal(byId.size,n);A.equal(p.acceptedRows.length,n);A.equal(p.held.length,ballot==='plains'?0:1);
 A.equal(s.units.length,prior.units.length);
 for(let i=0;i<s.units.length;i++){const u=s.units[i],old=prior.units[i],q=byId.get(u.id);A.equal(old.id,u.id);if(q){A.equal(u.sourceCode,q.code);A.equal(u.townOfficial,q.town);A.equal(u.nameOfficial,q.name);A.equal(u.sourceCodeStatus,'official_ris_election_period_corroborated');A.deepEqual(u.sourceCodeEvidence,{kind:'official_ris_cec_election_period',proofFile:codeProofPath,risMonths:['11509','11510','11511'],electionDate:'2026-11-28'});A.equal(old.sourceCode,null);}else{A.ok(p.held.some(h=>h.id===u.id));A.equal(u.unitType,'combined');A.equal(u.sourceCode,null);A.deepEqual(u,old);}}
 for(const mutate of [x=>x.units[0].votes[0][1]++,x=>x.units[0].sourceCode='68000000000',x=>x.units[0].sourceCodeEvidence.risMonths=['11511']]){const bad=structuredClone(s);mutate(bad);A.equal(C.taoyuan2026IndigenousOfficialCodesPrior(bad),null);}
 const plan=C.shardGeometrySelection(reg,s),oldPlan=C.shardGeometrySelection(reg,prior),features=plan.files.flatMap(read);A.deepEqual(plan,oldPlan);A.deepEqual(C.shardReferenceMatches(s,features),C.shardReferenceMatches(prior,features));A.deepEqual(C.shardCombinedReferences(s,features),C.shardCombinedReferences(prior,features));
 return prior;
}
test('Only exact matched 2026 Taoyuan Indigenous single villages display dated reference geometry',()=>{
 for(const [ballot,units,shown] of [['plains',527,527],['mountain',516,515]]){
  const s=read('assets/village-elections/2026-council-'+ballot+'/68000.json');
  A.equal(s.units.length,units);
  const g=C.shardGeometrySelection(reg,s);
  A.deepEqual([g.status,g.date,g.exactElectionDayBoundary,g.files],['current_reference','2026-11-26',false,['assets/village-history/2026-11-26-council-canonical/68000.json']]);
  const selected=g.files.flatMap(read).filter(x=>x.county===s.county);const matches=C.shardReferenceMatches(s,selected); A.equal(matches.size,shown);
  A.equal(C.shardCombinedReferences(s,selected).size,ballot==='mountain'?1:0);
  const homonym=structuredClone(s); const u=homonym.units.find(x=>x.unitType==='village');
  const existing=matches.get(u.id); u.town='误接行政区';A.ok(!C.shardReferenceMatches(homonym,selected).has(u.id));
  A.ok(existing);
  const hidden=structuredClone(s);hidden.scopedReference.electionDayLegalBoundary=true;
  A.equal(C.shardGeometrySelection(reg,hidden).status,'boundary_pending');
 }
});


test('Bade 47 exact source, zero stations, geometry and old 437 maps remain isolated',()=>{
 const s=originalPrintedShard('plains');s.units=s.units.filter(u=>u.sourceId!=='20261225-taoyuan-pingzhen-plains-exact');delete s.pingzhen2026PlainsReference;const features=C.shardGeometrySelection(reg,s).files.flatMap(read),p=read('reports/research-handoffs/20261225-taoyuan-bade-plains-exact/proof.json'),m=C.shardReferenceMatches(s,features);
 const old=s.units.filter(u=>u.sourceId!=='20261225-taoyuan-bade-plains-exact'),next=s.units.filter(u=>u.sourceId==='20261225-taoyuan-bade-plains-exact');
 A.equal(old.length,437);A.equal(next.length,47);A.equal(m.size,484);
 const base={...s,units:old};delete base.bade2026PlainsReference;const oldmap=C.shardReferenceMatches(base,features);
 A.equal(oldmap.size,437);for(const [k,v] of oldmap)A.deepEqual(m.get(k),v);
 for(const x of p.rows){A.equal(m.get(x.id).id,x.geometry.code);A.deepEqual(s.units.find(u=>u.id===x.id),x.row);}
 for(const bad of [s=>s.units.find(u=>u.sourceId==='20261225-taoyuan-bade-plains-exact').votes[0][1]++,s=>s.bade2026PlainsReference.electionDayLegalBoundary=true,s=>s.bade2026PlainsReference.unitCodes[next[0].id]=['68000080024','大信里']]){
  const t=structuredClone(s);bad(t);const a=C.shardReferenceMatches(t,features);A.equal(a.size,437);A.deepEqual([...a],[...oldmap]);
 }
 A.ok(!s.units.some(u=>u.townOfficial==='八德區'&&u.nameOfficial==='大信里'));
});
test('Pingzhen 43 original full scopes preserve 484 old exact map associations and both disputed villages',()=>{
 const s=originalPrintedShard('plains'),features=C.shardGeometrySelection(reg,s).files.flatMap(read),p=read('reports/research-handoffs/20261225-taoyuan-pingzhen-plains-exact/proof.json'),m=C.shardReferenceMatches(s,features);
 const old=s.units.filter(u=>u.sourceId!=='20261225-taoyuan-pingzhen-plains-exact'),next=s.units.filter(u=>u.sourceId==='20261225-taoyuan-pingzhen-plains-exact');
 A.equal(old.length,484);A.equal(next.length,43);A.equal(m.size,527);
 const base={...s,units:old};delete base.pingzhen2026PlainsReference;const oldmap=C.shardReferenceMatches(base,features);
 A.equal(oldmap.size,484);for(const [k,v] of oldmap)A.deepEqual(m.get(k),v);
 for(const x of p.rows){A.equal(m.get(x.id).id,x.geometry.code);A.deepEqual(s.units.find(u=>u.id===x.id),x.row);}
 for(const bad of [s=>s.units.find(u=>u.sourceId==='20261225-taoyuan-pingzhen-plains-exact').votes[0][1]++,s=>s.pingzhen2026PlainsReference.electionDayLegalBoundary=true,s=>s.pingzhen2026PlainsReference.unitCodes[next[0].id]=['68000100021','東社里']]){
  const t=structuredClone(s);bad(t);const a=C.shardReferenceMatches(t,features);A.equal(a.size,484);A.deepEqual([...a],[...oldmap]);
 }
 A.ok(!s.units.some(u=>u.townOfficial==='平鎮區'&&u.nameOfficial==='東社里'));
 A.ok(!s.units.some(u=>u.townOfficial==='八德區'&&u.nameOfficial==='大信里'));
});
test('Mountain 137 exact original villages retain all 378 old individual matches and whole original Dayuan group',()=>{
 const s=originalPrintedShard('mountain'),features=C.shardGeometrySelection(reg,s).files.flatMap(read),p=read('reports/research-handoffs/20261225-taoyuan-mountain-137-exact/proof.json'),m=C.shardReferenceMatches(s,features),combined=C.shardCombinedReferences(s,features);
 const old=s.units.filter(u=>u.sourceId!=='20261225-taoyuan-mountain-137-exact'),next=s.units.filter(u=>u.sourceId==='20261225-taoyuan-mountain-137-exact');
 A.equal(old.length,379);A.equal(next.length,137);A.equal(m.size,515);A.equal(combined.size,1);
 const base={...s,units:old};delete base.mountain137Reference;const oldmap=C.shardReferenceMatches(base,features),oldgroup=C.shardCombinedReferences(base,features);
 A.equal(oldmap.size,378);A.equal(oldgroup.size,1);for(const [k,v] of oldmap)A.deepEqual(m.get(k),v);A.deepEqual([...combined],[...oldgroup]);
 for(const x of p.rows){A.equal(m.get(x.id).id,x.geometry.code);A.deepEqual(s.units.find(u=>u.id===x.id),x.row);}
 for(const bad of [s=>s.units.find(u=>u.sourceId==='20261225-taoyuan-mountain-137-exact').votes[0][1]++,s=>s.mountain137Reference.electionDayLegalBoundary=true,s=>s.mountain137Reference.unitCodes[next[0].id]=['68000060008','大海里']]){
  const t=structuredClone(s);bad(t);const a=C.shardReferenceMatches(t,features);A.equal(a.size,378);A.deepEqual([...a],[...oldmap]);A.deepEqual([...C.shardCombinedReferences(t,features)],[...oldgroup]);
 }
 for(const q of p.held)A.ok(!s.units.some(u=>u.townOfficial===q.town&&u.nameOfficial===q.name));
});
