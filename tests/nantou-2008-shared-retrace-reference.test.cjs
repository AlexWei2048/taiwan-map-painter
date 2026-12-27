const {test}=require('node:test'),a=require('node:assert/strict'),V=require('../history-village-core.js'),reg=require('../assets/village-geography.json'),fs=require('node:fs'),crypto=require('node:crypto');
const proof=require('../reports/research-handoffs/20261225-nantou2008-shared-retrace/proof.json'),q=proof.sourceGeometry,read=p=>require('../'+p),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(require.resolve('../'+p))).digest('hex');
test('2008 Xinyi original five ballot scopes and same-source arc-136 retrace preserve all valid areas',()=>{
 a.equal(hash(q.oldAcceptedFile),q.oldSHA256);a.equal(hash(q.newAsset),q.newSHA256);a.equal(hash(q.oldAcceptedProof),q.oldAcceptedProofSHA256);
 const old=read(q.oldAcceptedFile),fresh=read(q.newAsset),f=[...old,...fresh];a.equal(old.length,257);a.equal(fresh.length,2);a.equal(new Set(f.map(x=>x.id)).size,259);a.ok(!f.some(g=>g.id==='10008100006'));
 a.deepEqual(q.retrace,[[73271,18649],[73274,18657],[73271,18649]]);a.equal(q.arcPointsBefore-q.arcPointsAfter,2);a.equal(q.exactElectionDayBoundary,false);
 for(const x of Object.values(q.geometryEvidence)){a.equal(x.symmetricDifferenceDegree2,0);a.equal(x.originalAreaDegree2,x.cleanAreaDegree2);a.equal(x.rawOriginalValid,false);a.equal(x.cleanValid,true);a.deepEqual(x.rawAreaOverlaps,[]);a.deepEqual(x.renderOverlap,[]);a.deepEqual(x.rawInvalidNeighbors,[]);a.deepEqual(x.renderInvalidNeighbors,[]);a.ok(x.renderRelativeDifference<1e-5);}
 for(const [k,p] of Object.entries(proof.cases)){
  const current=read('assets/village-elections/2008-'+k+'/10008.json'),s={...current,centralGlyph2008Reference:undefined},plan=V.shardGeometrySelection(reg,s);
  a.deepEqual(V.validate(s),[]);a.equal(plan.exactElectionDayBoundary,false);a.equal(plan.date,'2011-01-01');a.deepEqual(plan.files,[q.oldAcceptedFile,q.newAsset]);a.equal(plan.scopedReferenceSHA256,q.newSHA256);
  a.deepEqual(s.units.filter(u=>u.townOfficial==='信義鄉').map(u=>({id:u.id,nameOfficial:u.nameOfficial,geometry:s.historicalReferenceScope.unitCodes[u.id]||null})),p.roster);
  const base=V.shardReferenceMatches(s,old),next=V.shardReferenceMatches(s,f);a.equal(base.size,257);a.equal(next.size,259);a.equal(V.shardCombinedReferences(s,old).size,V.shardCombinedReferences(s,f).size);
  for(const [id,x] of base)a.deepEqual(next.get(id),x,id);
  for(const r of p.rows){const u=s.units.find(u=>u.id===r.unit.id);a.deepEqual(u,r.unit);a.equal(next.get(u.id).id,r.geoId);a.ok(!base.has(u.id));a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));if(k==='legislative-plains'&&u.nameOfficial==='雙龍村'){a.equal(u.statistics.registered_voters,2);a.equal(u.statistics.valid_votes,0);a.equal(V.result(u,s.candidates).leaders.length,0);}}
  for(const change of [g=>g.at(-1).d+='Z',g=>g.at(-1).id=g.at(-2).id,g=>g.pop()]){const bad=structuredClone(f);change(bad);a.equal(V.shardReferenceMatches(s,bad).size,p.oldSingles);}
  for(const [idx,change] of [x=>x.units.find(u=>u.id===p.rows[0].unit.id).votes[0][1]++,x=>x.units.find(u=>u.id===p.rows[0].unit.id).unitType='combined',x=>x.units.find(u=>u.id===p.rows[0].unit.id).originalReportingKey='0000'].entries()){const bad=structuredClone(s);change(bad);a.equal(V.shardGeometrySelection(reg,bad).files.length,idx===2?0:1);a.ok(!V.shardReferenceMatches(bad,f).has(p.rows[0].unit.id));}
 }
});
