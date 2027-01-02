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
 // Exact independently admitted original group and village extensions; code-only fields do not change any totals.
 const read=f=>JSON.parse(fs.readFileSync(f)),C=require('../../history-village-core.js'),R=require('../../scripts/village-reconciliation.cjs');
 const delta=[0,0,0],county=c=>m.counties.find(x=>x.code===c),shard=c=>read('assets/village-elections/2026-council-'+ballot+'/'+c+'.json');
 const add=(s,prior,rows,verifiedChecks,expected)=>{
  A.deepEqual([rows.length,rows.reduce((n,u)=>n+u.votes.length,0),verifiedChecks],expected);
  A.equal(s.units.length-prior.units.length,expected[0]);A.equal(s.units.reduce((n,u)=>n+u.votes.length,0)-prior.units.reduce((n,u)=>n+u.votes.length,0),expected[1]);
  A.equal(R.reconcile(s).checks-R.reconcile(prior).checks,expected[2]);A.equal(county(s.countyCode).units,s.units.length+(s.countyCode==='10007'?sixteen.rows.length:0));
  for(let i=0;i<3;i++)delta[i]+=expected[i];
 };
 const chLive=shard('10007'),sixteen=require('../../scripts/council-reporting-changhua-20270102-sixteen.cjs').check(read,chLive,read('assets/history-2026.json')),ch=sixteen.base;
 if(ch.acceptance?.fifteenWholeGroupEvidence){
  const q=require('../../scripts/council-reporting-changhua-yilan-20270101-whole-groups.cjs').check(read,ch,read('assets/history-2026.json'));
  add(ch,q.base,q.rows,q.checks,plain?[5,10,180]:[10,80,636]);
 }
 if(!plain){
  const yl=shard('10002');if(yl.acceptance?.threeRemainingGroupEvidence){
   const q=require('../../scripts/council-reporting-changhua-yilan-20270101-whole-groups.cjs').check(read,yl,read('assets/history-2026.json'));
   add(yl,q.base,q.rows,q.checks,[3,6,78]);A.equal(county('10002').combined,13);
  }
  const cy=shard('10010');if(cy.chiayi64Extension){
   const x=C.chiayi2026OfficialCodesPrior(cy)??cy,prior=C.chiayi2026SixtyFourPrior(x);
   A.ok(prior&&C.checkedChiayi2026SixtyFour(x));const q=require('../../scripts/council-reporting-chiayi-772-64-exact.cjs').source(read,cy,read('assets/history-2026.json'));
   const rows=x.units.slice(prior.units.length);A.equal(q.archiveOverlap,46);
   add(cy,prior,rows,R.reconcile(cy).checks-R.reconcile(prior).checks,[64,64,320]);
  }
 }
 A.deepEqual(delta,plain?[5,10,180]:[77,150,1034]);
 A.deepEqual([sixteen.rows.length,sixteen.rows.reduce((n,u)=>n+u.votes.length,0)],plain?[9,18]:[7,56]);
 A.equal(R.reconcile(chLive).checks-R.reconcile(ch).checks,sixteen.checks);A.equal(county('10007').units,chLive.units.length);
 delta[0]+=sixteen.rows.length;delta[1]+=sixteen.rows.reduce((n,u)=>n+u.votes.length,0);
 A.deepEqual([m.unitCount,m.candidateVoteCells,m.parentChecks],oldTotals.map((n,i)=>n+[added.length,cells,checks][i]+delta[i]));
}
module.exports={assertHsinchuManifestDelta};
