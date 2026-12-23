const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path'),V=require('../history-village-core.js');
const read=f=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',f))),sha=f=>crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'..',f))).digest('hex');
const R=read('assets/village-geography.json'),P=read('reports/research-handoffs/20261224-penghu-shili-alias/proof.json'),D=P.geometry;
test('Penghu 2011 original code restores 25 verified Shili maps without rewriting votes or coloring merger villages',()=>{
 const f=read(D.file),old=read(D.old);A.equal(sha(D.file),D.sha256);A.equal(sha(D.old),D.oldSHA256);A.deepEqual(f.slice(0,-1),old);A.equal(f.length,94);A.equal(f.at(-1).id,'10016010031');A.equal(f.at(-1).geoNameOfficial,'?裡里');
 let n=0,votes=0,zero=0;
 for(const [ds,p] of Object.entries(P.datasets)){
  const s=read('assets/village-elections/'+ds+'/10016.json');const baseline=structuredClone(s);delete baseline.penghuShiliReferenceSupplement;
  const bp=V.shardGeometrySelection(R,baseline);const before=V.shardReferenceMatches(baseline,bp.files.flatMap(read));const plan=V.shardGeometrySelection(R,s);
  A.equal(plan.exactElectionDayBoundary,false);A.equal(plan.penghuShiliReferenceSupplement,true);A.deepEqual(plan.files,[D.file]);A.equal(plan.sha256,D.sha256);
  const after=V.shardReferenceMatches(s,plan.files.flatMap(read));A.equal(after.size,before.size+1,ds);A.equal(before.size,p.oldCount,ds);A.deepEqual([...after].filter(([k])=>!before.has(k)).map(([k,g])=>[k,g.id]),[[p.originalUnit.id,'10016010031']]);for(const [k,g] of before)A.deepEqual(after.get(k),g);
  const u=s.units.find(u=>u.id===p.originalUnit.id);A.deepEqual(u,p.originalUnit);A.deepEqual(V.validate(s),[]);A.ok(s.units.filter(u=>['新復里','復興里','長安里'].includes(u.nameOfficial)).every(u=>!after.has(u.id)));
  votes+=u.votes.length;if(!u.statistics.registered_voters)zero++;n++;
 }
 A.deepEqual([n,votes,zero],[25,143,2]);
});
test('Shili reference rejects modified vote, alias, source geometry and illegal scope',()=>{
 const s=read('assets/village-elections/1992-legislative-regional/10016.json'),old=read(D.old),f=read(D.file),base=structuredClone(s);delete base.penghuShiliReferenceSupplement;const before=V.shardReferenceMatches(base,old);
 for(const mutate of [x=>x.penghuShiliReferenceSupplement.mapId='10016010030',x=>x.units.find(u=>u.id===x.penghuShiliReferenceSupplement.unitId).votes[0][1]++,x=>x.units.find(u=>u.id===x.penghuShiliReferenceSupplement.unitId).nameOfficial='新復里',x=>x.electionDate='1992-12-20']){
  const x=structuredClone(s);mutate(x);A.notEqual(V.shardGeometrySelection(R,x).penghuShiliReferenceSupplement,true);A.notEqual(V.shardReferenceMatches(x,f).get(s.penghuShiliReferenceSupplement.unitId)?.id,'10016010031');
 }
 const r=structuredClone(R);r.penghuShiliReferenceSupplement.sourceSHA256='0'.repeat(64);A.notEqual(V.shardGeometrySelection(r,s).penghuShiliReferenceSupplement,true);
 const changed=structuredClone(f);changed.at(-1).d='M0,0L1,1Z';A.deepEqual(V.shardReferenceMatches(s,changed),before);
});
