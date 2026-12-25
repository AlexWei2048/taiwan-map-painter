const {test}=require('node:test'),a=require('node:assert/strict'),V=require('../history-village-core.js'),reg=require('../assets/village-geography.json'),fs=require('node:fs'),crypto=require('node:crypto');
const proof=require('../reports/research-handoffs/20261225-hualien-early-shared-retrace/proof.json'),geom=require('../'+proof.geometrySource).sourceGeometry,read=p=>require('../'+p),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(require.resolve('../'+p))).digest('hex');
test('Six earlier Xiulin original scopes retain all old values and match exactly two independently corroborated historical reference faces each',()=>{
 a.equal(hash(geom.oldAcceptedFile),geom.oldSHA256);a.equal(hash(proof.geometryAsset),proof.geometrySHA256);
 a.equal(proof.rosterArchives.length,13);a.equal(Object.keys(proof.rosterUniformRawNamesByCode).length,9);a.equal(proof.exactElectionDayBoundary,false);
 const old=read(geom.oldAcceptedFile),fresh=read(proof.geometryAsset),f=[...old,...fresh];a.equal(f.length,175);a.equal(new Set(f.map(x=>x.id)).size,175);
 for(const [key,p] of Object.entries(proof.cases)){
  const s=read('assets/village-elections/'+key+'/10015.json'),plan=V.shardGeometrySelection(reg,s);
  a.deepEqual(V.validate(s),[]);a.equal(plan.exactElectionDayBoundary,false);a.equal(plan.date,'2011-01-01');a.equal(plan.version,p.version);a.deepEqual(plan.files,[geom.oldAcceptedFile,proof.geometryAsset]);a.equal(plan.scopedReferenceSHA256,proof.geometrySHA256);
  a.deepEqual(s.units.filter(u=>u.townOfficial==='秀林鄉').map(u=>({id:u.id,nameOfficial:u.nameOfficial,geometry:s.historicalReferenceScope.unitCodes[u.id]||null})),p.roster);
  const base=V.shardReferenceMatches(s,old),next=V.shardReferenceMatches(s,f);a.equal(base.size,p.oldSingles);a.equal(next.size,p.oldSingles+2);a.equal(V.shardCombinedReferences(s,old).size,V.shardCombinedReferences(s,f).size);
  for(const [id,x] of base)a.deepEqual(next.get(id),x,id);
  for(const r of p.rows){const u=s.units.find(u=>u.id===r.unit.id);a.deepEqual(u,r.unit);a.equal(next.get(u.id).id,r.geoId);a.equal(next.get(u.id).nameOfficial,u.nameOfficial);a.ok(!base.has(u.id));a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));}
  for(const change of [g=>g.at(-1).d+='Z',g=>g.at(-1).id=g.at(-2).id,g=>g.pop()]){const bad=structuredClone(f);change(bad);a.equal(V.shardReferenceMatches(s,bad).size,p.oldSingles);}
  for(const [idx,change] of [x=>x.units.find(u=>u.id===p.rows[0].unit.id).votes[0][1]++,x=>x.units.find(u=>u.id===p.rows[0].unit.id).unitType='combined',x=>x.units.find(u=>u.id===p.rows[0].unit.id).originalReportingKey='0000',x=>x.units.find(u=>u.id===p.roster[0].id).nameOfficial='異名'].entries()){const bad=structuredClone(s);change(bad);const expected=idx===2&&['2004-legislative-regional','2005-national-assembly-party','2005-mayor-regional'].includes(key)?0:1;a.equal(V.shardGeometrySelection(reg,bad).files.length,expected);a.ok(!V.shardReferenceMatches(bad,f).has(p.rows[0].unit.id));}
 }
});
