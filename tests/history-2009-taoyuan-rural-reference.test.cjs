'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json'),proof=require('../reports/research-handoffs/20261224-taoyuan2009-rural-reference/proof.json');
test('2009 six Taoyuan rural towns preserve all 299 previous links, add 128 original stable code/name references each across 5 ballots, and reject tampering',()=>{
 let n=0,positive=0,votes=0,stats=0;
 for(const f of Object.values(proof.files)){
 const s={...require('../'+f.path)};delete s.taoyuan2009LongtanReference;const p=V.shardGeometrySelection(g,s),features=p.files.flatMap(x=>require('../'+x)),m=V.shardReferenceMatches(s,features);
 a.equal(p.files.length,4);a.equal(p.exactElectionDayBoundary,false);a.equal(m.size,427);a.deepEqual(V.validate(s),[]);a.deepEqual(R.reconcile(s).issues,[]);
 const old={...s};delete old.taoyuan2009RuralReference;const before=V.shardReferenceMatches(old,features);a.equal(before.size,299);for(const [uid,x] of before)a.deepEqual(m.get(uid),x);
 for(const u of s.units){const row=f.mapRows[u.id];if(row){const x=m.get(u.id);a.equal(x.id,row[0]);a.equal(x.townId,u.townCode);a.equal(x.nameOfficial,u.nameOfficial);a.equal(x.geoOriginalId,'68000'+x.id.slice(5));a.deepEqual(u.statistics,f.additions[u.id].statistics);a.deepEqual(u.votes,f.additions[u.id].votes);n++;positive+=u.statistics.valid_votes>0;votes+=u.votes.length;stats+=4;}else if(['糠榔村','菓林村'].includes(u.nameOfficial)&&['10003110','10003060'].includes(u.townCode))a.equal(m.has(u.id),false);}
 const broken=structuredClone(s);broken.taoyuan2009RuralReference.proofSHA256='0';a.equal(V.shardGeometrySelection(g,broken).files.length,3);a.equal(V.shardReferenceMatches(broken,features).size,299);a.equal(R.reconcile(broken).issues[0].state,'conflict');
 const uid=Object.keys(f.mapRows)[0],tamper=structuredClone(features);tamper.find(x=>x.id===f.mapRows[uid][0]).sourceTownId='bad';a.equal(V.shardReferenceMatches(s,tamper).size,299);
 }
 a.deepEqual([n,positive,votes,stats],[640,621,2346,2560]);
});
