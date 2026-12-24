'use strict';
const {test}=require('node:test'), A=require('node:assert/strict'), V=require('../history-village-core.js'), {reconcile}=require('../scripts/village-reconciliation.cjs');
const s=require('../assets/village-elections/2006-mayor-regional/64000.json'), reg=require('../assets/village-geography.json'), f=require('../assets/village-history/2011-01-01/64000-2008-reference.json');
test('Kaohsiung 2006 initial printed village data, independent checks, historical reference only',()=>{
 A.deepEqual(V.validate(s),[]);A.equal(s.units.length,457);A.equal(s.coverage.heldOriginalUnits,2);A.equal(s.tallyBasis,'initial_opening_2006_12_09');A.equal(s.judicialRecountLowerLevelAvailable,false);
 const r=reconcile(s);A.equal(r.checks,4239);A.deepEqual(r.issues,[]);const plan=V.shardGeometrySelection(reg,s);A.equal(plan.status,'historical_reference');A.equal(plan.exactElectionDayBoundary,false);const m=V.shardReferenceMatches(s,f);A.equal(Object.keys(s.historicalReferenceScope.unitCodes).length,200);A.equal(m.size,289);
 const first=s.units.find(x=>x.nameOfficial==='藍橋里');A.ok(m.has(first.id));A.deepEqual(first.votes.map(x=>x[1]),[349,4,15,0,577]);A.deepEqual(Object.values(first.statistics),[1292,948,945,3]);
 const wrong=structuredClone(s);wrong.units[0].votes[0][1]++;A.ok(reconcile(wrong).issues.length);const late=structuredClone(s);late.tallyBasis='certified_recount';A.equal(V.shardGeometrySelection(reg,late).status,'boundary_pending');
});
