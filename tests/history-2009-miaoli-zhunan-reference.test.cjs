'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json'),proof=require('../reports/research-handoffs/20261224-miaoli2009-zhunan-reference/proof.json');
const marker=f=>({schemaVersion:1,proofSHA256:'4b6728dd76677e413aaf7bed11bcb7aa0b5a5347858dc9fbd8e30d52c7cff365',date:'2011-01-01',exactElectionDayBoundary:false,mapRows:f.mapRows});
test('Zhunan five ballot scopes preserve 211 prior references and add 21 proven stable code-name matches each',()=>{
 let total=0;
 for(const f of Object.values(proof.files)){
  const s={...require('../'+f.path)};delete s.miaoli2009ToufenReference;const p=V.shardGeometrySelection(g,s);a.deepEqual(s.miaoli2009ZhunanReference,marker(f));
  a.equal(p.status,'historical_reference');a.equal(p.exactElectionDayBoundary,false);a.equal(p.files.length,2);a.equal(p.files[1],'assets/village-history/2011-01-01/10005-2009-zhunan-reference.json');
  const features=p.files.flatMap(x=>JSON.parse(fs.readFileSync(x))),m=V.shardReferenceMatches(s,features),old={...s};delete old.miaoli2009ZhunanReference;
  a.equal(V.shardReferenceMatches(old,features).size,211);a.equal(m.size,232);a.equal(R.reconcile(s).issues.length,0);
  for(const [uid,id,name,valid] of f.mapRows){a.equal(m.get(uid).id,id);a.equal(m.get(uid).nameOfficial,name);a.equal(s.units.find(u=>u.id===uid).statistics.valid_votes,valid);total++}
  for(const held of proof.held)a.ok(![...m.values()].some(x=>x.id===held.code));
  const broken=structuredClone(s);broken.miaoli2009ZhunanReference.proofSHA256='0';a.equal(V.shardGeometrySelection(g,broken).files.length,1);a.equal(V.shardReferenceMatches(broken,features).size,211);a.equal(R.reconcile(broken).issues[0].state,'conflict');
  const edited=structuredClone(s);edited.units.find(u=>u.id===f.mapRows[0][0]).votes[0][1]++;a.equal(R.reconcile(edited).issues[0].state,'conflict');
  const damaged=structuredClone(features);damaged.find(x=>x.id===f.mapRows[0][1]).nameOfficial='錯名';a.equal(V.shardReferenceMatches(s,damaged).size,211);
 }
 a.equal(total,105);
});
