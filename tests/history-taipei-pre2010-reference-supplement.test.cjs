
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),V=require('../history-village-core.js');
const bytes=f=>fs.readFileSync(path.join(__dirname,'..',f)),read=f=>JSON.parse(bytes(f)),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const R=read('assets/village-geography.json'),P=read('reports/research-handoffs/20261223-taipei-pre2010-reference-supplement/proof.json'),D=P.geometry;
test('Taipei 2002–2008 official 2010 adjustment evidence preserves original map and vote fields',()=>{
 const old=read(D.old),full=read(D.source2012),ext=read(D.extended);assert.equal(sha(bytes(D.old)),D.oldSHA256);assert.equal(sha(bytes(D.source2012)),D.source2012SHA256);assert.equal(sha(bytes(D.extended)),D.extendedSHA256);assert.deepEqual(ext.slice(0,353),old);assert.equal(ext.length,443);
 const u=ext.filter(x=>x.historicalReferenceKind==='official_2010_split_union_reference');assert.equal(u.length,6);assert.equal(P.unionProof.length,6);
 for(const g of u){const q=P.unionProof.find(x=>x.id===g.id);assert.deepEqual(g.memberIds,q.memberIds);assert.equal(g.nameOfficial,q.parent);assert.ok(g.id.endsWith('-pre2010'));assert.ok(q.symmetricDifference<1e-8);assert.ok(Math.abs(q.sourceArea-q.unionArea)<1e-8);assert.ok(g.memberIds.every(id=>!ext.some(x=>x.id===id)));assert.ok(!P.heldMinorAdjustmentNames.includes(g.nameOfficial));}
 for(const g of ext.slice(353).filter(x=>!x.historicalReferenceKind)){const q=full.find(f=>f.id===g.id);assert.equal(g.d,q.d);assert.equal(g.nameOfficial,q.nameOfficial);}
 let count=0,positive=0,gray=0;for(const [key,p] of Object.entries(P.datasets)){
  const s=read('assets/village-elections/'+key+'/63000.json');assert.equal(sha(JSON.stringify(s.units)),p.unitsSHA256);assert.equal(sha(JSON.stringify(s.candidates)),p.candidatesSHA256);assert.deepEqual(V.validate(s),[]);
  const prior={...s};delete prior.taipeiPre2010ReferenceSupplement;const initial=V.shardGeometrySelection(R,prior),before=V.shardReferenceMatches(prior,initial.files.flatMap(read)),plan=V.shardGeometrySelection(R,s),after=V.shardReferenceMatches(s,plan.files.flatMap(read));
  assert.equal(plan.taipeiPre2010ReferenceSupplement,true);assert.equal(plan.date,'2011-01-01');assert.equal(plan.exactElectionDayBoundary,false);assert.deepEqual(plan.files,[D.extended]);
  assert.equal(before.size,p.old);assert.equal(after.size,before.size+p.mapCount);for(const [id,g] of before)assert.deepEqual(after.get(id),g);
  assert.deepEqual(Object.fromEntries([...after].filter(([id])=>!before.has(id)).map(([id,g])=>[id,g.id])),p.links);
  for(const q of p.held)assert.ok(!after.has(q.id));
  for(const q of s.units.filter(q=>p.links[q.id])){const g=after.get(q.id);assert.equal(g.nameOfficial,q.nameOfficial);assert.equal(g.townId,q.townCode);assert.ok(!P.heldMinorAdjustmentNames.includes(q.nameOfficial));if(q.statistics.valid_votes>0)positive++;else gray++;}
  for(const mut of [x=>x.electionDate='2010-11-27',x=>x.units[0].nameOfficial='不存在',x=>x.taipeiPre2010ReferenceSupplement.unitCodes[Object.keys(x.taipeiPre2010ReferenceSupplement.unitCodes)[0]]='wrong']){const x=structuredClone(s);mut(x);assert.notEqual(V.shardGeometrySelection(R,x).taipeiPre2010ReferenceSupplement,true);}
  const registry=structuredClone(R);registry.taipeiPre2010ReferenceSupplement.extendedSHA256='0'.repeat(64);assert.deepEqual(V.shardGeometrySelection(registry,s),initial);
  count+=p.mapCount;
 }
 assert.equal(count,2052);assert.equal(positive,2041);assert.equal(gray,11);assert.equal(Object.keys(P.datasets).length,12);
});
