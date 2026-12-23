'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const v=require('../history-village-core.js'),r=f=>JSON.parse(fs.readFileSync(f)),g=r('assets/village-geography.json');
test('Changhua 783 formal results match only 828 verified single-village ballot units',()=>{
 const audit=require('../scripts/council-reporting-changhua-783-intake-audit.cjs');
 for(const [b,n,votes,valid] of [['plains',405,810,982],['mountain',423,3384,1219]]){
  const s=r(audit.dataFile(b));assertShape(s);
  const x=audit.audit(r,s,r('assets/history-2026.json'));
  a.equal(x.issues.length,0);a.equal(s.units.length,n);a.equal(s.units.flatMap(u=>u.votes).length,votes);
  a.equal(s.units.reduce((k,u)=>k+u.statistics.valid_votes,0),valid);
  const plan=v.shardGeometrySelection(g,s),shapes=plan.files.flatMap(r).filter(x=>x.county==='彰化县');
  a.deepEqual([plan.status,plan.exactElectionDayBoundary,v.shardReferenceMatches(s,shapes).size,v.shardCombinedReferences(s,shapes).size],['current_reference',false,n,0]);
  const bad=structuredClone(s);bad.scopedReference.sha256='e'.repeat(64);a.equal(v.shardGeometrySelection(g,bad).status,'boundary_pending');
  const wrong=structuredClone(s);wrong.units[0].statistics.valid_votes++;a.throws(()=>audit.audit(r,wrong,r('assets/history-2026.json')));
 }
 function assertShape(s){a.equal(s.mapRenderable,false);a.ok(s.units.every(u=>u.unitType==='village'&&u.boundaryStatus==='missing'));}
});
