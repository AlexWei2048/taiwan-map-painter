'use strict';
const A=require('node:assert/strict'),{test}=require('node:test'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),V=require('../scripts/village-evaluation.cjs');
const read=f=>JSON.parse(fs.readFileSync(f)),sha=b=>crypto.createHash('sha256').update(b).digest('hex'),git=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),dir='sources/history-expansion/research/2026-taichung-indigenous-ris-cec-code/',proof=read(dir+'evidence.json'),registry=read('assets/village-geography.json'),features=read('assets/village-history/2026-11-26-council-canonical/66000.json');
const rawpin=(f,p)=>{const b=fs.readFileSync(f);A.equal(sha(b),p.sha256);A.equal(git(b),p.git)};
test('Taichung contemporaneous RIS, ballot-specific CEC and original TaiwanVotes sources retain exact bytes',()=>{
 for(const [f,p] of [...Object.entries(proof.risArchives),...Object.entries(proof.oldEvidence)])rawpin(f,p);
 rawpin(dir+'raw/directory.json',proof.officialDirectory);
 for(const p of proof.shards){const b=p.ballot==='plains'?'03':'02',role=p.ballot==='plains'?'平地':'山地';rawpin(dir+'raw/scope-'+b+'.json',p.scope);rawpin(dir+'raw/tv-'+role+'.csv',p.tv);}
 A.equal(proof.workbook.sha256,'d6e62ed4176adaf1c61006d09239249cafe8133b2f159565ae55d2b44658a67f');
});
for(const [b,n,ns,ng,checks,oldn,held] of [['plains',543,567,27,64,594,51],['mountain',567,593,13,104,606,39]])test('Taichung '+b+' exact original scope codes preserve every old ticket, result and geographic proof',()=>{
 const p=proof.shards.find(z=>z.ballot===b),s=read(p.path),old=C.taichung2026OfficialCodesPrior(s);
 A.ok(old);A.equal(git(fs.readFileSync(p.path)),p.newBlob);A.equal(sha(fs.readFileSync(p.path)),p.newSHA256);const prev=Buffer.from(JSON.stringify(old)+'\n');A.equal(git(prev),p.oldBlob);A.equal(sha(prev),p.oldSHA256);
 A.deepEqual(C.taichung2026OfficialCodesPrior({...s,file:p.path}),old);A.equal(C.taichung2026OfficialCodesPrior({...s,file:'wrong'}),null);A.equal(s.units.length,oldn);A.equal(p.accepted.length,n);A.equal(p.held.length,held);
 const by=new Map(p.accepted.map(z=>[z.id,z.code]));A.equal(by.size,n);
 A.deepEqual(s.units.map(u=>[u.id,u.sourceCode]),old.units.map(u=>[u.id,by.get(u.id)||null]));
 A.deepEqual(C.validate(s),[]);
 const plan=C.shardGeometrySelection(registry,s),m=C.shardReferenceMatches(s,features),g=C.shardCombinedReferences(s,features);A.deepEqual(plan,C.shardGeometrySelection(registry,old));A.equal(plan.exactElectionDayBoundary,false);
 A.equal(m.size,ns);A.equal(g.size,ng);A.deepEqual(m,C.shardReferenceMatches(old,features));A.deepEqual(g,C.shardCombinedReferences(old,features));A.deepEqual(C.displayLocations(s,plan,features,m,g,registry),C.displayLocations(old,plan,features,m,g,registry));
 A.deepEqual(R.reconcile(s),{checks,issues:[]});A.deepEqual(R.reconcile(s),R.reconcile(old));
 const v=V.evaluate({...s,file:p.path},{issues:[]},[],[]),o=V.evaluate({...old,file:p.path},{issues:[]},[],[]);A.equal(v.missingCodes,held);A.equal(o.missingCodes,oldn);A.deepEqual({...v,missingCodes:o.missingCodes},o);
 for(const mutate of [z=>z.units.find(u=>u.sourceCode).sourceCode='66000000000',z=>z.units.find(u=>u.sourceCode).votes[0][1]++,z=>z.units.find(u=>u.sourceCode).sourceCodeEvidence.risMonths=['11511'],z=>z.units.find(u=>u.sourceCode).statistics.valid_votes++,z=>z.units.find(u=>u.sourceCode).stationIds.push('9999')]){
  const x=structuredClone(s);mutate(x);A.equal(C.taichung2026OfficialCodesPrior(x),null);
 }
 for(const h of p.held)A.equal(s.units.find(u=>u.id===h.id).sourceCode,null);
});
