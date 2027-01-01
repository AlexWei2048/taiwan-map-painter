'use strict';
const A=require('node:assert/strict'),fs=require('node:fs');
const FIELDS=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
function assertHsinchuManifestDelta(m,oldTotals){
 const plain=m.id==='2026-council-plains';A.ok(plain||m.id==='2026-council-mountain');
 const ballot=plain?'plains':'mountain',p='assets/village-elections/2026-council-'+ballot+'/10004.json';
 const live=JSON.parse(fs.readFileSync(p)),prior=plain?require('../../scripts/council-reporting-hsinchu-776-three-whole-groups.cjs').prior776(live):require('../../scripts/council-reporting-hsinchu-777-five-scope.cjs').prior777(live);
 const counts=x=>[x.units.length,x.units.filter(u=>u.unitType==='village').length,x.units.filter(u=>u.unitType==='combined').length,x.units.filter(u=>u.unitType==='unresolved').length,new Set(x.units.map(u=>u.townOfficial)).size];
 A.deepEqual([...new Set(live.units.map(u=>u.townCode))].sort(),[...new Set(prior.units.map(u=>u.townCode))].sort());A.equal(new Set(prior.units.map(u=>u.townCode)).size,plain?13:16);
 A.deepEqual(counts(prior),plain?[174,168,6,0,13]:[181,176,5,0,13]);
 const hc=m.counties.find(x=>x.code==='10004');A.deepEqual([hc.file,hc.units,hc.villages,hc.combined,hc.unresolved,hc.towns],[p,...counts(live)]);
 A.deepEqual(counts(live),plain?[177,168,9,0,13]:[186,179,7,0,13]);
 const priorIds=new Set(prior.units.map(u=>u.id)),added=live.units.filter(u=>!priorIds.has(u.id));
 A.deepEqual(live.units.filter(u=>priorIds.has(u.id)),prior.units);A.equal(added.length,plain?3:5);
 A.ok(added.every(u=>u.sourceCode===null&&FIELDS.every(f=>Number.isSafeInteger(u.statistics[f]))));
 const cells=added.reduce((n,u)=>n+u.votes.length,0),checks=cells+added.length*FIELDS.length;
 A.deepEqual([added.length,cells,checks],plain?[3,6,18]:[5,21,41]);
 A.deepEqual([m.unitCount,m.candidateVoteCells,m.parentChecks],oldTotals.map((n,i)=>n+[added.length,cells,checks][i]));
}
module.exports={assertHsinchuManifestDelta};
