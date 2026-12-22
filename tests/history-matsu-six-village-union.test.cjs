const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),G=require('../assets/village-geography.json'),E=require('../reports/research-handoffs/20261223-lienchiang-2011-whole-group-union/scope-pins.json'),proof=require('../reports/research-handoffs/20261223-lienchiang-2011-whole-group-union/union-verification.json');
const f=require('../'+E.descriptor.file),old=require('../assets/village-history/2011-01-01/09007-2001-legislative-reference.json'),sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
test('2011 original geometry only releases one intact six-village union, all sibling geometries corroborated',()=>{
 a.equal(sha(E.descriptor.file),E.descriptor.sha256);a.equal(sha('reports/research-handoffs/20261223-lienchiang-2011-whole-group-union/union-verification.json'),E.sourceEvidenceSHA256);
 a.deepEqual([proof.rawUnionValid,proof.projectionValid,proof.rawOutsideOverlapMax,proof.projectedOutsideOverlapMax,proof.materialOverlapPairs.length,proof.precision],[true,true,0,0,0,8]);
 a.equal(new Set(f.map(q=>q.id)).size,17);const u=f.find(q=>q.wholeGroupOnly);a.deepEqual(u.memberIds,proof.members);a.equal(f.filter(q=>u.memberIds.includes(q.id)).length,0);a.equal(u.exactElectionDayBoundary,false);a.equal(u.historicalReferenceDate,'2011-01-01');
 a.deepEqual(f.filter(q=>!q.wholeGroupOnly).map(q=>q.id).sort(),old.map(q=>q.id).sort());a.ok(proof.maxSiblingAreaChange<1e-6);
});
for(const [key,p] of Object.entries(E.cases))test(key+' keeps original reporting grain and adds only the pinned six-village union',()=>{
 const s=require('../assets/village-elections/'+key+'/09007.json'),plan=C.shardGeometrySelection(G,s),b=C.shardCombinedReferences(s,f),m=C.shardReferenceMatches(s,f),u=b.get(p.unit);
 a.deepEqual(C.validate(s),[]);a.deepEqual(R.reconcile(s).issues,[]);a.equal(plan.wholeGroupOnlyReference,true);a.equal(plan.exactElectionDayBoundary,false);a.equal(plan.version,p.version);a.deepEqual(plan.files,[E.descriptor.file]);a.equal(m.size,p.oldSingles);a.equal(b.size,p.oldCombined+1);
 a.equal(u.wholeGroupOnly,true);a.equal(u.id,p.unit);a.deepEqual([...u.memberIds].sort(),[...p.codes].sort());a.ok(!m.has(p.unit));a.equal(C.shardCombinedReferences(s,old).size,p.oldCombined);
 const altered=structuredClone(s);altered.units.find(u=>u.id===p.unit).historicalHouseholdMemberCodes.pop();a.equal(C.shardCombinedReferences(altered,f).has(p.unit),false);
 const alteredShape=structuredClone(f);alteredShape.find(x=>x.wholeGroupOnly).d+='M0,0Z';a.equal(C.shardCombinedReferences(s,alteredShape).has(p.unit),false);
 const wrong=structuredClone(G);wrong.lienchiang2011WholeGroupUnion.sha256='bad';a.equal(C.shardGeometrySelection(wrong,s).wholeGroupOnlyReference,undefined);
 a.equal(C.shardGeometrySelection(G,{...s,electionDate:'2026-11-28'}).wholeGroupOnlyReference,undefined);
});
