'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json'),proof=require('../reports/research-handoffs/20261224-penghu2009-magong-huxi-reference/proof.json');
const marker=f=>({schemaVersion:1,proofSHA256:'bfbb616a5e6577803a2f231ffe08702258c7dcf9698eaeb0f59f9ad7494d908d',date:'2011-01-01',exactElectionDayBoundary:false,mapRows:f.mapRows});
test('2009 Penghu three local ballots preserve 62 old and add 32 reference links without any vote or merger inference',()=>{
 let total=0;
 for(const f of Object.values(proof.files)){
  const s=require('../'+f.path),p=V.shardGeometrySelection(g,s);a.deepEqual(s.penghu2009MagongHuxiReference,marker(f));
  a.equal(p.status,'historical_reference');a.equal(p.exactElectionDayBoundary,false);a.equal(p.files.length,2);a.equal(p.files[1],'assets/village-history/2011-01-01/10016-2009-magong-huxi-reference.json');
  const features=p.files.flatMap(x=>JSON.parse(fs.readFileSync(x))),m=V.shardReferenceMatches(s,features),old={...s};delete old.penghu2009MagongHuxiReference;
  a.equal(V.shardReferenceMatches(old,features).size,62);a.equal(m.size,94);a.equal(R.reconcile(s).issues.length,0);
  for(const [uid,id,tc,name,geoName,valid] of f.mapRows){a.equal(m.get(uid).id,id);a.equal(m.get(uid).nameOfficial,geoName);a.equal(s.units.find(u=>u.id===uid).nameOfficial,name);a.equal(s.units.find(u=>u.id===uid).statistics.valid_votes,valid);total++}
  for(const held of proof.held)a.ok(![...m.values()].some(x=>x.id===held.code));
  const broken=structuredClone(s);broken.penghu2009MagongHuxiReference.proofSHA256='0';a.equal(V.shardGeometrySelection(g,broken).files.length,1);a.equal(V.shardReferenceMatches(broken,features).size,62);a.equal(R.reconcile(broken).issues[0].state,'conflict');
  const edited=structuredClone(s);edited.units.find(u=>u.id===f.mapRows[0][0]).votes[0][1]++;a.equal(R.reconcile(edited).issues[0].state,'conflict');
  const damaged=structuredClone(features);damaged.find(x=>x.id==='10016010031').geoNameOfficial='錯名';a.equal(V.shardReferenceMatches(s,damaged).size,62);
 }
 a.equal(total,96);
});
