'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json'),proof=require('../reports/research-handoffs/20261224-miaoli2009-toufen-reference/proof.json');
test('Toufen five original ballots preserve 232 former strict references and add 29 independently evidenced scope aliases',()=>{
 let n=0,positive=0,votes=0,stats=0;
 for(const f of Object.values(proof.files)){
  const s=require('../'+f.path),p=V.shardGeometrySelection(g,s);
  a.equal(p.files.length,3);a.equal(p.exactElectionDayBoundary,false);
  const features=p.files.flatMap(x=>require('../'+x)),m=V.shardReferenceMatches(s,features);
  a.equal(m.size,261);
  const old={...s};delete old.miaoli2009ToufenReference;a.equal(V.shardReferenceMatches(old,features).size,232);
  for(const u of s.units){
    if(f.mapRows[u.id]){const x=m.get(u.id);a.equal(x.id,f.mapRows[u.id][0]);a.equal(x.townId,'1000505A');a.equal(x.sourceTownId,'10005050');a.equal(x.nameOfficial,u.nameOfficial);a.deepEqual(u.votes,f.additions[u.id].votes);a.deepEqual(u.statistics,f.additions[u.id].statistics);n++;positive+=u.statistics.valid_votes>0;votes+=u.votes.length;stats+=4;}
    if(u.townCode==='1000505A'&&!f.mapRows[u.id])a.equal(m.has(u.id),false);
  }
  for(const id of Object.keys(proof.held))a.ok(![...m.values()].some(f=>f.id===id));
  const broken=structuredClone(s);broken.miaoli2009ToufenReference.proofSHA256='0';a.equal(V.shardGeometrySelection(g,broken).files.length,2);a.equal(V.shardReferenceMatches(broken,features).size,232);a.equal(R.reconcile(broken).issues[0].state,'conflict');
  const uid=Object.keys(f.mapRows)[0],tamper=structuredClone(features);tamper.find(x=>x.id===f.mapRows[uid][0]).sourceTownId='10005051';a.equal(V.shardReferenceMatches(s,tamper).size,232);
  const wrongVotes=structuredClone(s);wrongVotes.units.find(u=>u.id===uid).votes[0][1]++;a.equal(R.reconcile(wrongVotes).issues[0].state,'conflict');
  a.deepEqual(R.reconcile(s).issues,[]);
 }
 a.deepEqual([n,positive,votes,stats],[145,133,725,580]);
});
