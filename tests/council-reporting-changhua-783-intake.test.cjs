'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const v=require('../history-village-core.js'),r=f=>JSON.parse(fs.readFileSync(f)),g=r('assets/village-geography.json');
test('Changhua 783 formal results preserve 833 singles and 51 verified whole original reporting groups',()=>{
 const audit=require('../scripts/council-reporting-changhua-783-intake-audit.cjs');
 for(const [b,n,votes,valid,singles,whole] of [['plains',434,868,1055,408,26],['mountain',450,3600,1290,425,25]]){
  const s=r(audit.dataFile(b));assertShape(s);
  const x=audit.audit(r,s,r('assets/history-2026.json'));
  a.equal(x.issues.length,0);a.equal(s.units.length,n);a.equal(s.units.flatMap(u=>u.votes).length,votes);
  a.equal(s.units.reduce((k,u)=>k+u.statistics.valid_votes,0),valid);
  const plan=v.shardGeometrySelection(g,s),shapes=plan.files.flatMap(r).filter(x=>x.county==='彰化县');
  a.deepEqual([plan.status,plan.exactElectionDayBoundary,v.shardReferenceMatches(s,shapes).size,v.shardCombinedReferences(s,shapes).size],['current_reference',false,singles,whole]);
  const bad=structuredClone(s);bad.scopedReference.sha256='e'.repeat(64);a.equal(v.shardGeometrySelection(g,bad).status,'boundary_pending');
  const group=structuredClone(s);group.units.find(u=>u.sourceId==='783-original-notice-covered-20261224'&&u.unitType==='combined').printedVillageLabels.pop();a.throws(()=>audit.audit(r,group,r('assets/history-2026.json')));a.equal(v.shardCombinedReferences(group,shapes).size,0);
  const wrong=structuredClone(s);wrong.units[0].statistics.valid_votes++;a.throws(()=>audit.audit(r,wrong,r('assets/history-2026.json')));
 }
 function assertShape(s){a.equal(s.mapRenderable,false);a.ok(s.units.every(u=>['village','combined'].includes(u.unitType)&&u.boundaryStatus==='missing'));}
});
