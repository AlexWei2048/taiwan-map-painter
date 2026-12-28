'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),V=require('../history-village-core'),{reconcile}=require('../scripts/village-reconciliation.cjs'),reg=require('../assets/village-geography.json'),fs=require('node:fs'),path=require('node:path');
test('1993 six additional counties exact direct village and parent checks, preserved missing and historical reference',()=>{
 const rows=[['10007',581,279],['10011',519,255],['10021',248,0],['10001',898,76],['10005',259,105],['10012',414,140]];
 let n=0,v=0,checks=0,map=0,derived=0;
 for(const [c,count,maps] of rows){
  const s=require('../assets/village-elections/1993-mayor-regional/'+c+'.json');A.deepEqual(V.validate(s),[]);const r=reconcile(s);A.deepEqual(r.issues,[]);checks+=r.checks;
  A.equal(s.units.length,count);const p=V.shardGeometrySelection(reg,s);if(maps){A.equal(p.status,'historical_reference');A.equal(p.exactElectionDayBoundary,false);const got=V.shardReferenceMatches(s,p.files.flatMap(f=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',f)))));A.equal(got.size,maps);if(s.mayor1993HistoricalGlyphReference){const old={...s};delete old.mayor1993HistoricalGlyphReference;const prior=V.shardGeometrySelection(reg,old),oldMatches=V.shardReferenceMatches(old,prior.files.flatMap(f=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',f)))));A.deepEqual([...got].filter(([id])=>oldMatches.has(id)),[...oldMatches]);A.deepEqual(Object.fromEntries([...got].filter(([id])=>!oldMatches.has(id)).map(([id,g])=>[id,g.id])),s.mayor1993HistoricalGlyphReference.unitCodes);}map+=got.size;}else A.equal(p.status,'boundary_pending');
  n+=s.units.length;v+=s.units.reduce((a,u)=>a+u.votes.length,0);derived+=s.units.filter(u=>u.invalidVotesBasis!=='printed').length;
  if(c==='09020')A.deepEqual(s.coverage.remainingTowns,['金宁乡','金沙镇']);else A.equal(s.coverage.status,'complete');
  const bad=structuredClone(s);bad.units[0].votes[0][1]++;A.ok(reconcile(bad).issues.length);
 }
 A.deepEqual([n,v,map,derived,checks],[2919,12821,855,13,25693]);
 const t=require('../assets/village-elections/1993-mayor-regional/10001.json').units.find(u=>u.nameOfficial==='灰磘里');A.equal(t.nccuOriginalFullName,'臺北縣中和市灰嗂里');A.equal(t.taiwanVotesOriginalFullName,'臺北縣中和市灰窯里');A.equal(t.historicalHouseholdVillageCode,undefined);
 const w=require('../assets/village-elections/1993-mayor-regional/10011.json').units.find(u=>u.nameOfficial==='舊廍里');A.equal(w.sourceNameAdjudication.nccuPrinted,'舊部里');A.equal(w.historicalHouseholdVillageCode,undefined);
});
