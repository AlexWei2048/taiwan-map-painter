const {test}=require('node:test'),a=require('node:assert/strict'),V=require('../history-village-core.js'),reg=require('../assets/village-geography.json'),fs=require('node:fs'),crypto=require('node:crypto');
const proof=require('../reports/research-handoffs/20261225-2012-same-source-retrace/proof.json'),read=p=>require('../'+p),bytes=p=>fs.readFileSync(require.resolve('../'+p)),hash=p=>crypto.createHash('sha256').update(bytes(p)).digest('hex'),blob=p=>{const b=bytes(p);return crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')};
test('2012 four same-source historical references: independent ballot keys, exact same projection, no new votes or geometric changes',()=>{
 a.equal(blob(proof.source2012MapPreflight),proof.source2012MapPreflightBlob);a.equal(blob(proof.source2012GeometryProof),proof.source2012GeometryProofBlob);
 const raw=read(proof.source2012MapPreflight),held=read(proof.source2012GeometryProof),counts=[0,0];
 for(const [county,g] of Object.entries(proof.geometryCounty)){
  const old=read(g.old2012.file),older=read(g.old2008),fresh=read(g.sharedAsset),f=[...old,...fresh],m=new Map(older.map(g=>[g.id,g]));
  a.equal(hash(g.old2012.file),g.old2012.renderSHA256);a.equal(hash(g.old2008),g.old2008Sha);a.equal(hash(g.sharedAsset),g.sharedAssetSHA256);
  a.equal(old.length,g.old2012ShapeCount);a.equal(old.filter(x=>m.get(x.id)?.d===x.d).length,g.old2012ShapeCount);a.equal(new Set(f.map(g=>g.id)).size,old.length+2);a.equal(g.sameRawSourceSHA256,true);a.equal(g.exactElectionDayBoundary,false);
  const prior=read(g.geometryProof).sourceGeometry;a.equal(prior.sha256,g.old2012.sourceSHA256);for(const row of Object.values(prior.geometryEvidence)){a.equal(row.symmetricDifferenceDegree2,0);a.deepEqual(row.rawAreaOverlaps,[]);a.deepEqual(row.renderOverlap,[]);}
  for(const [key,p] of Object.entries(proof.cases).filter(([k])=>k.endsWith('-'+county))){
   const k=key.slice(0,-6),current=read('assets/village-elections/2012-'+k+'/'+county+'.json'),s={...current,southernCentralGlyph2012Reference:undefined},plan=V.shardGeometrySelection(reg,s);a.deepEqual(V.validate(s),[]);a.equal(plan.exactElectionDayBoundary,false);a.equal(plan.date,'2011-01-01');a.equal(plan.version,p.version);a.deepEqual(plan.files,[p.baseFile,g.sharedAsset]);a.equal(plan.scopedReferenceSHA256,g.sharedAssetSHA256);
   const base=V.shardReferenceMatches(s,old),next=V.shardReferenceMatches(s,f);a.equal(base.size,p.oldSingles);a.equal(next.size,p.oldSingles+2);a.equal(V.shardCombinedReferences(s,old).size,V.shardCombinedReferences(s,f).size);for(const [id,x] of base)a.deepEqual(next.get(id),x,id);
   for(const r of p.rows){const u=s.units.find(u=>u.id===r.unit.id);a.deepEqual(u,r.unit);a.equal(next.get(u.id).id,r.geoId);a.equal(next.get(u.id).sourceReportingKey,u.referenceReportingKey);a.deepEqual(raw.matched[u.referenceReportingKey],[r.geoId,u.countyOfficial,u.townOfficial,u.nameOfficial]);a.deepEqual(held.held[u.referenceReportingKey],[u.countyOfficial,u.townOfficial,u.nameOfficial,'raw_geometry_invalid']);a.ok(!base.has(u.id));a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));if(k==='legislative-plains'&&u.nameOfficial==='雙龍村'){a.equal(u.statistics.valid_votes,0);a.equal(V.result(u,s.candidates).leaders.length,0);}counts[1]++;}
   for(const change of [g=>g.at(-1).d+='Z',g=>g.at(-1).id=g.at(-2).id,g=>g.pop()]){const bad=structuredClone(f);change(bad);a.equal(V.shardReferenceMatches(s,bad).size,p.oldSingles);}
   for(const change of [x=>x.units.find(u=>u.id===p.rows[0].unit.id).votes[0][1]++,x=>x.units.find(u=>u.id===p.rows[0].unit.id).unitType='combined',x=>x.units.find(u=>u.id===p.rows[0].unit.id).referenceReportingKey='0000']){const bad=structuredClone(s);change(bad);a.ok(V.shardGeometrySelection(reg,bad).files.length<=1);a.ok(!V.shardReferenceMatches(bad,f).has(p.rows[0].unit.id));}
   counts[0]++;
  }
 }
 a.deepEqual(counts,[10,20]);
});
