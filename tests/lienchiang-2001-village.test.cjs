'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),C=require('../history-village-core.js'),audit=require('../scripts/lienchiang-2001-village-audit.cjs'),{reconcile}=require('../scripts/village-reconciliation.cjs');
const read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p)));
const s=read('assets/village-elections/2001-legislative-regional/09007.json'),r=read('assets/village-geography.json'),features=read('assets/village-history/2011-01-01/09007-2001-legislative-reference.json'),formal=read('assets/history-legislative-2001.json'),turnout=read('assets/history-legislative-turnout-2001.json');
test('2001 Lienchiang printed station scope corrects source labels with all three vote families and parent audit',()=>{
 A.deepEqual(C.validate(s),[]);A.deepEqual(audit.audit(read,s,formal,turnout),{checks:214,issues:[]});A.deepEqual(reconcile(s),{checks:214,issues:[]});
 A.equal(s.units.length,9);A.equal(s.units.reduce((n,u)=>n+u.votes.length,0),18);
 A.equal(s.units.reduce((n,u)=>n+u.statistics.valid_votes,0),4552);
 A.equal(s.units.filter(u=>u.unitType==='village').length,3);
 A.equal(s.units.filter(u=>u.unitType==='combined').length,6);
 const u=s.units.find(u=>u.stationIds[0]==='0004');A.equal(u.town,'南竿乡');A.equal(u.originalDatabaseDept,'002');A.equal(u.statistics.valid_votes,1021);
 const e=s.units.find(u=>u.stationIds[0]==='0009');A.equal(e.nameOfficial,'中柳村、樂華村');A.equal(e.statistics.valid_votes,372);
 for(const change of [u=>u.votes[0][1]++,u=>u.stationIds[0]='0040',u=>u.nameOfficial='不正确村',u=>u.historicalHouseholdVillageCode='09007010002']){
  const x=structuredClone(s);change(x.units[0]);A.throws(()=>audit.audit(read,x,formal,turnout));A.ok(reconcile(x).issues.length);
 }
});
test('2001 Lienchiang dated reference colors three single and five intact combined groups, not overlapping group 4',()=>{
 const p=C.shardGeometrySelection(r,s);A.equal(p.status,'historical_reference');A.equal(p.exactElectionDayBoundary,false);
 const m=C.shardReferenceMatches(s,features),b=C.shardCombinedReferences(s,features);
 A.equal(m.size,3);A.equal(b.size,5);A.equal(features.length,16);
 const ids=[...m.values()].map(x=>x.id).concat([...b.values()].flatMap(x=>x.memberIds));A.equal(new Set(ids).size,16);A.deepEqual(ids.sort(),features.map(x=>x.id).sort());
 A.ok(!b.has(s.units.find(u=>u.stationIds[0]==='0004').id));
 A.deepEqual(b.get(s.units.find(u=>u.stationIds[0]==='0009').id).memberIds,['09007040001','09007040002']);
 const wrong=structuredClone(s);wrong.historicalReferenceScope.combinedCodes[wrong.units[4].id][0]='09007010001';A.equal(C.shardGeometrySelection(r,wrong).status,'boundary_pending');A.equal(C.shardCombinedReferences(wrong,features).size,0);
 A.equal(C.shardGeometrySelection(r,{...s,electionDate:'2004-12-11'}).status,'boundary_pending');
});

test('catalog accepts only the independently verified corrected 2001 scope',()=>{
 const V=require('../scripts/village-evaluation.cjs');A.equal(V.admittedEarlyRegionalScope(s),true);
 A.equal(V.admittedEarlyRegionalScope({...s,countyCode:'09020'}),false);
 const wrong=structuredClone(s);wrong.units[0].votes[0][1]++;A.equal(V.admittedEarlyRegionalScope(wrong),false);
});
