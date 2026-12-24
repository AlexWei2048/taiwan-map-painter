'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json'),proof=require('../reports/research-handoffs/20261224-taoyuan2009-yangmei-reference/proof.json');
const marker=f=>({schemaVersion:1,proofSHA256:'a6ac4d85739c3fdfc64a54f4da31f7a99fd4a4ceea4aefe575cfd4cffdbb646c',date:'2011-01-01',exactElectionDayBoundary:false,mapRows:f.mapRows});
test('Yangmei five ballot scopes preserve 270 previous references and add 29 independently proven alias matches each',()=>{
 let n=0,positive=0,votes=0,stats=0;
 for(const f of Object.values(proof.files)){
  const original=require('../'+f.path),s={...original,taoyuan2009YangmeiReference:marker(f)};delete s.taoyuan2009RuralReference;delete s.taoyuan2009LongtanReference;const p=V.shardGeometrySelection(g,s);
  a.equal(p.files.length,3);a.equal(p.exactElectionDayBoundary,false);
  const features=p.files.flatMap(x=>require('../'+x)),m=V.shardReferenceMatches(s,features);
  a.equal(m.size,299);a.deepEqual(R.reconcile(s).issues,[]);
  const old={...s};delete old.taoyuan2009YangmeiReference;a.equal(V.shardReferenceMatches(old,features).size,270);
  for(const u of s.units){if(f.mapRows[u.id]){const x=m.get(u.id);a.equal(x.id,f.mapRows[u.id][0]);a.equal(x.townId,'1000304A');a.equal(x.sourceTownId,'10003040');a.equal(x.nameOfficial,u.nameOfficial);a.deepEqual(u.votes,f.additions[u.id].votes);n++;positive+=u.statistics.valid_votes>0;votes+=u.votes.length;stats+=4;}if(u.townCode==='1000304A'&&!f.mapRows[u.id])a.equal(m.has(u.id),false);}
  const broken=structuredClone(s);broken.taoyuan2009YangmeiReference.proofSHA256='0';a.equal(V.shardGeometrySelection(g,broken).files.length,2);a.equal(V.shardReferenceMatches(broken,features).size,270);a.equal(R.reconcile(broken).issues[0].state,'conflict');
  const uid=Object.keys(f.mapRows)[0],tamper=structuredClone(features);tamper.find(x=>x.id===f.mapRows[uid][0]).sourceTownId='10003041';a.equal(V.shardReferenceMatches(s,tamper).size,270);
 }
 a.deepEqual([n,positive,votes,stats],[145,143,551,580]);
});
