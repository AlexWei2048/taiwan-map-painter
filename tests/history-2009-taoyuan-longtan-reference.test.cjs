'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json'),proof=require('../reports/research-handoffs/20261224-taoyuan2009-longtan-reference/proof.json');
test('Longtan five ballots gain 29 stable original returns; preserve 427 existing references and hold affected merger destination',()=>{
 let n=0,positive=0,votes=0,stats=0;
 for(const f of Object.values(proof.files)){
 const s=require('../'+f.path),p=V.shardGeometrySelection(g,s),features=p.files.flatMap(x=>require('../'+x)),m=V.shardReferenceMatches(s,features);
 a.equal(p.files.length,5);a.equal(p.exactElectionDayBoundary,false);a.equal(m.size,456);a.deepEqual(V.validate(s),[]);a.deepEqual(R.reconcile(s).issues,[]);
 const old={...s};delete old.taoyuan2009LongtanReference;const before=V.shardReferenceMatches(old,features);a.equal(before.size,427);for(const [uid,x] of before)a.deepEqual(m.get(uid),x);
 for(const u of s.units){const row=f.mapRows[u.id];if(row){const x=m.get(u.id);a.equal(x.id,row[0]);a.equal(x.townId,'10003090');a.equal(x.nameOfficial,u.nameOfficial);a.deepEqual(u.statistics,f.additions[u.id].statistics);a.deepEqual(u.votes,f.additions[u.id].votes);n++;positive+=u.statistics.valid_votes>0;votes+=u.votes.length;stats+=4;}else if(u.townCode==='10003090') a.equal(m.has(u.id),false);}
 const broken=structuredClone(s);broken.taoyuan2009LongtanReference.proofSHA256='0';a.equal(V.shardGeometrySelection(g,broken).files.length,4);a.equal(V.shardReferenceMatches(broken,features).size,427);a.equal(R.reconcile(broken).issues[0].state,'conflict');
 const uid=Object.keys(f.mapRows)[0],tamper=structuredClone(features);tamper.find(x=>x.id===f.mapRows[uid][0]).sourceTownId='bad';a.equal(V.shardReferenceMatches(s,tamper).size,427);
 }
 a.deepEqual([n,positive,votes,stats],[145,141,493,580]);
});
