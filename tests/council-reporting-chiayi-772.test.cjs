'use strict';
const A=require('node:assert/strict'),{test}=require('node:test'),fs=require('node:fs');
const q=require('../scripts/council-reporting-chiayi-772-intake-audit.cjs'),r=f=>JSON.parse(fs.readFileSync(f));
test('42 Chiayi mountain village fields are disjoint, originally complete, and do not borrow conflicted stations',()=>{
 const live=r(q.dataFile),C=require('../history-village-core.js'),codePrior=C.chiayi2026OfficialCodesPrior(live)??live,s=C.chiayi2026SixtyFourPrior(codePrior)??codePrior,h=r('assets/history-2026.json');A.deepEqual(q.audit(r,s,h),{checks:5,issues:[],scope:'42 verified whole original villages; no complete district claim'});
 const corrupt=structuredClone(s);corrupt.units[0].votes[0][1]++;A.throws(()=>q.audit(r,corrupt,h));
 const labels=structuredClone(s);labels.units[0].nameOfficial=labels.units[1].nameOfficial;A.throws(()=>q.audit(r,labels,h));
 const leaked=structuredClone(s);const proof=r('sources/villages/chiayi-county-2026-mountain/chiayi-772-replay.json');leaked.units[0].stationIds[0]=proof.scopeConflictStations[0].station;A.throws(()=>q.audit(r,leaked,h));
});
