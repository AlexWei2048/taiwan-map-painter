'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const {prior2009Yuanlin}=require('./helpers/yl2009-dafeng-proof.cjs');
const V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json'),proof=require('../reports/research-handoffs/20261224-changhua2009-yuanlin-reference/proof.json');
test('Yuanlin four original ballot scopes retain 541 references and add exactly 40 each',()=>{
 let n=0,positive=0,votes=0,stats=0;
 for(const f of Object.values(proof.files)){
  const s={...prior2009Yuanlin(require('../'+f.path),g),centralGlyph2009Reference:undefined},p=V.shardGeometrySelection(g,s);
  a.equal(p.files.length,2);a.equal(p.exactElectionDayBoundary,false);
  const features=p.files.flatMap(x=>require('../'+x)),m=V.shardReferenceMatches(s,features);
  a.equal(m.size,581);
  const old={...s};delete old.changhua2009YuanlinReference;a.equal(V.shardReferenceMatches(old,features).size,541);
  for(const u of s.units){
    if(f.mapRows[u.id]){const x=m.get(u.id);a.equal(x.id,f.mapRows[u.id][0]);a.equal(x.townId,'1000710A');a.equal(x.sourceTownId,'10007100');a.equal(x.nameOfficial,u.nameOfficial);a.deepEqual(u.votes,f.additions[u.id].votes);a.deepEqual(u.statistics,f.additions[u.id].statistics);n++;positive+=u.statistics.valid_votes>0;votes+=u.votes.length;stats+=4;}
    if(u.townCode==='1000710A'&&!f.mapRows[u.id])a.equal(m.has(u.id),false);
  }
  const broken=structuredClone(s);broken.changhua2009YuanlinReference.proofSHA256='0';a.equal(V.shardGeometrySelection(g,broken).files.length,1);a.equal(V.shardReferenceMatches(broken,features).size,541);a.equal(R.reconcile(broken).issues[0].state,'conflict');
  const uid=Object.keys(f.mapRows)[0],tamper=structuredClone(features);tamper.find(x=>x.id===f.mapRows[uid][0]).sourceTownId='10007101';a.equal(V.shardReferenceMatches(s,tamper).size,541);
  const wrongVotes=structuredClone(s);wrongVotes.units.find(u=>u.id===uid).votes[0][1]+=1;a.equal(R.reconcile(wrongVotes).issues[0].state,'conflict');
  a.deepEqual(R.reconcile(s).issues,[]);
 }
 a.deepEqual([n,positive,votes,stats],[160,136,680,640]);
});

test('Yuanlin immutable base and newer disjoint central glyph scope both remain independently fail-closed',()=>{
 for(const f of Object.values(proof.files)){
  const s=structuredClone(prior2009Yuanlin(require('../'+f.path),g)),old={...s};delete old.centralGlyph2009Reference;
  a.equal(Object.keys(s.centralGlyph2009Reference.unitCodes).length,7);
  a.deepEqual(R.reconcile(s),R.reconcile(old));a.deepEqual(R.reconcile(s).issues,[]);
  const uid=Object.keys(f.mapRows)[0],gid=Object.keys(s.centralGlyph2009Reference.unitCodes)[0];
  const wrongOld=structuredClone(s);wrongOld.units.find(u=>u.id===uid).votes[0][1]++;a.equal(R.reconcile(wrongOld).issues[0].field,'changhua2009_yuanlin_reference');
  const wrongNew=structuredClone(s);wrongNew.units.find(u=>u.id===gid).votes[0][1]++;a.equal(R.reconcile(wrongNew).issues[0].field,'central_glyph_2009_reference');
  const falseOverlap=structuredClone(s);falseOverlap.centralGlyph2009Reference.unitCodes[gid]=f.mapRows[uid][0];a.equal(R.reconcile(falseOverlap).issues[0].field,'central_glyph_2009_reference');
  const arbitrary=structuredClone(s);arbitrary.unverifiedSupplement={unitCodes:{}};a.equal(R.reconcile(arbitrary).issues[0].field,'changhua2009_yuanlin_reference');
 }
});
