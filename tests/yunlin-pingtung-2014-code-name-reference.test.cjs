const {test}=require('node:test'),a=require('node:assert/strict'),V=require('../history-village-core.js'),reg=require('../assets/village-geography.json'),fs=require('node:fs'),crypto=require('node:crypto');
const proof=require('../reports/research-handoffs/20261225-yunlin-pingtung2014-code-name-reference/proof.json'),read=p=>require('../'+p),hash=p=>crypto.createHash('sha256').update(fs.readFileSync(require.resolve('../'+p))).digest('hex');
test('2014 Yunlin and Pingtung same-version code/name reference: all 40 independent original rows, no vote or original glyph changed',()=>{
 a.equal(proof.sourceRoster.files.length,3);a.equal(proof.sourceRoster.allThreeRowsExactlyEqual,true);
 let n=0,baseCount=0;
 for(const [co,q] of Object.entries(proof.counties)){
  a.equal(hash(q.oldReference),q.oldSHA);a.equal(hash(q.newAsset),q.newAssetSHA);a.equal(q.oldProjectedPointSetsExactlyMatched,q.oldReferenceShapes);a.equal(q.exactElectionDayBoundary,false);
  const old=read(q.oldReference),fresh=read(q.newAsset),f=[...old,...fresh];a.equal(old.length,q.oldReferenceShapes);a.equal(fresh.length,5);a.equal(new Set(f.map(g=>g.id)).size,old.length+5);a.ok(!f.some(g=>g.id==='10013280006'));
  for(const [id,g] of Object.entries(q.geometryEvidence)){const x=fresh.find(x=>x.id===id),p=proof.aliases[id];a.equal(x.nameOfficial,p.sourceLabel);a.equal(x.geoNameOfficial,p.rawGeometryLabel);a.equal(x.registryNameOfficial,p.risRawLabel);a.equal(x.printedNameOfficial,p.printedLabel);a.equal(x.name,p.name);a.ok(g.rawValid);a.ok(g.rawArea>0&&g.relativeAreaDiff<1e-5);for(const k of ['rawOverlaps','renderOverlaps','rawInvalidNeighbors','renderInvalidNeighbors','renderNeighborPathMismatches'])a.deepEqual(g[k],[]);}
  for(const [key,p] of Object.entries(proof.cases).filter(([key])=>key.startsWith(co+'-'))){
   const k=key.slice(6),s=read('assets/village-elections/2014-'+k+'/'+co+'.json'),plan=V.shardGeometrySelection(reg,s);a.deepEqual(V.validate(s),[]);a.equal(plan.date,'2014-07-01');a.equal(plan.version,p.version);a.equal(plan.exactElectionDayBoundary,false);a.deepEqual(plan.files,[q.oldReference,q.newAsset]);a.equal(plan.scopedReferenceSHA256,q.newAssetSHA);
   const base=V.shardReferenceMatches(s,V.usableVillageFeatures(s,old)),next=V.shardReferenceMatches(s,V.usableVillageFeatures(s,f));a.equal(base.size,p.oldSingles);a.equal(next.size,p.oldSingles+5);a.equal(V.shardCombinedReferences(s,old).size,V.shardCombinedReferences(s,f).size);for(const [id,x] of base)a.deepEqual(next.get(id),x,id);
   for(const r of p.rows){const u=s.units.find(u=>u.id===r.unit.id),g=proof.aliases[r.geoId];a.deepEqual(u,r.unit);a.equal(u.sourceCode,g.sourceCode);a.equal(u.townCode,g.townCode);a.equal(u.nameOfficial,g.sourceLabel);a.equal(next.get(u.id).id,r.geoId);a.equal(next.get(u.id).nameOfficial,u.nameOfficial);a.ok(!base.has(u.id));a.ok(!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id));if(u.statistics.valid_votes===0)a.equal(V.result(u,s.candidates).leaders.length,0);n++;}
   for(const change of [g=>g.at(-1).d+='Z',g=>g.at(-1).id=g.at(-2).id,g=>g.pop()]){const bad=structuredClone(f);change(bad);a.equal(V.shardReferenceMatches(s,bad).size,p.oldSingles);}
   for(const change of [x=>x.units.find(u=>u.id===p.rows[0].unit.id).votes[0][1]++,x=>x.units.find(u=>u.id===p.rows[0].unit.id).unitType='combined',x=>x.units.find(u=>u.id===p.rows[0].unit.id).sourceCode='0000']){const bad=structuredClone(s);change(bad);a.ok(V.shardGeometrySelection(reg,bad).files.length<=1);a.ok(!V.shardReferenceMatches(bad,f).has(p.rows[0].unit.id));}
   baseCount+=base.size;
  }
 }
 a.equal(n,40);a.equal(baseCount,383*3+458*5);
});
