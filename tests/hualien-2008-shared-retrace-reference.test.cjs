const {test}=require('node:test'),a=require('node:assert/strict'),V=require('../history-village-core.js'),reg=require('../assets/village-geography.json'),fs=require('node:fs'),crypto=require('node:crypto');
const proof=require('../reports/research-handoffs/20261225-hualien2008-shared-retrace/proof.json'),q=proof.sourceGeometry,read=p=>require('../'+p);
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(require.resolve('../'+p))).digest('hex');
test('2008 Xiulin shared source retrace: exact two regions and five original ballot scopes; no original result changed',()=>{
 a.equal(hash(q.oldAcceptedFile),q.oldSHA256);a.equal(hash(q.newAsset),q.newSHA256);
 const old=read(q.oldAcceptedFile),fresh=read(q.newAsset),f=[...old,...fresh];
 a.equal(old.length,173);a.equal(fresh.length,2);a.equal(new Set(f.map(x=>x.id)).size,175);
 for(const x of Object.values(q.geometryEvidence)){a.equal(x.symmetricDifferenceDegree2,0);a.equal(x.originalAreaDegree2,x.cleanAreaDegree2);a.equal(x.rawOriginalValid,false);a.equal(x.renderPrecision,6);a.deepEqual(x.retrace,[[42710,77513],[42716,77516],[42710,77513]]);a.deepEqual(x.rawAreaOverlaps,[]);a.deepEqual(x.renderOverlap,[]);a.deepEqual(x.rawInvalidNeighbors,[]);a.deepEqual(x.renderInvalidNeighbors,[]);}
 for(const [key,p] of Object.entries(proof.cases)){
  const s=read('assets/village-elections/2008-'+key+'/10015.json'),plan=V.shardGeometrySelection(reg,s);
  a.deepEqual(V.validate(s),[]);a.equal(plan.exactElectionDayBoundary,false);a.equal(plan.date,'2011-01-01');a.deepEqual(plan.files,[q.oldAcceptedFile,q.newAsset]);a.equal(plan.scopedReferenceSHA256,q.newSHA256);
  a.deepEqual(s.historicalReferenceScope.unitCodes,p.untouchedUnitCodes);
  const base=V.shardReferenceMatches(s,old),next=V.shardReferenceMatches(s,f);a.equal(base.size,p.oldSingles);a.equal(next.size,p.oldSingles+2);a.equal(V.shardCombinedReferences(s,old).size,V.shardCombinedReferences(s,f).size);
  for(const [id,x] of base)a.deepEqual(next.get(id),x,id);
  for(const r of p.rows){const u=s.units.find(u=>u.id===r.unit.id);for(const [k,v] of Object.entries(r.unit))a.deepEqual(u[k],v);a.equal(next.get(u.id).id,r.geoId);a.ok(!base.has(u.id));a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}
  for(const change of [g=>g.at(-1).d+='Z',g=>g.at(-1).id=g.at(-2).id,g=>g.pop()]){const bad=structuredClone(f);change(bad);a.equal(V.shardReferenceMatches(s,bad).size,p.oldSingles);}
  for(const [change,expectedFiles] of [[x=>x.units.find(u=>u.id===p.rows[0].unit.id).votes[0][1]++,1],[x=>x.units.find(u=>u.id===p.rows[0].unit.id).unitType='combined',1],[x=>x.units.find(u=>u.id===p.rows[0].unit.id).originalReportingKey='0000',0]]){const bad=structuredClone(s);change(bad);const rejected=V.shardGeometrySelection(reg,bad);a.equal(rejected.files.length,expectedFiles);a.ok(!rejected.files.includes(q.newAsset));a.ok(!V.shardReferenceMatches(bad,f).has(p.rows[0].unit.id));}
 }
});
