'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json'),proof=require('../reports/research-handoffs/20261224-taoyuan2009-roster-reference/proof.json');
test('Two Taoyuan towns add only 2009 same-day complete names and stable historical reference codes, preserve original returns and reject tampering',()=>{
 let n=0,positive=0,votes=0,stats=0;
 for(const f of Object.values(proof.files)){
  const s={...require('../'+f.path)};delete s.taoyuan2009YangmeiReference;delete s.taoyuan2009RuralReference;delete s.taoyuan2009LongtanReference;const p=V.shardGeometrySelection(g,s),features=p.files.flatMap(x=>require('../'+x)),matches=V.shardReferenceMatches(s,features),r=R.reconcile(s);
  a.deepEqual(V.validate(s),[]);a.deepEqual(r.issues,[]);a.equal(p.exactElectionDayBoundary,false);a.equal(p.date,'2011-01-01');a.equal(matches.size,270);
  const old={...s};delete old.taoyuan2009RosterReference;a.equal(hash(JSON.stringify(old)+'\n'),f.sourceSHA256);a.equal(V.shardReferenceMatches(old,features).size,149);
  for(const u of s.units){const row=f.mapRows[u.id];if(row){const x=matches.get(u.id);a.equal(x.id,row[0]);a.equal(x.nameOfficial,u.nameOfficial);a.equal(x.townId,u.townCode);n++;positive+=u.statistics.valid_votes>0;votes+=u.votes.length;stats+=4;}if(proof.towns[u.townCode]?.excludedParents[u.nameOfficial])a.equal(matches.has(u.id),false);}
  const tampered=structuredClone(s);tampered.taoyuan2009RosterReference.proofSHA256='0';a.equal(V.shardGeometrySelection(g,tampered).files.length,1);a.equal(V.shardReferenceMatches(tampered,features).size,149);a.equal(R.reconcile(tampered).issues[0].state,'conflict');
  const id=Object.keys(f.mapRows)[0],x=structuredClone(s);x.units.find(u=>u.id===id).votes[0][1]++;a.equal(V.shardReferenceMatches(x,features).size,149);a.equal(R.reconcile(x).issues[0].state,'conflict');
 }
 a.deepEqual([n,positive,votes,stats],[605,584,3146,2420]);
});
