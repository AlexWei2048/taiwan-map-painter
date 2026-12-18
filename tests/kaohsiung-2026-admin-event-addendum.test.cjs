'use strict';
const {test}=require('node:test'),a=require('node:assert/strict');
const geo=require('../assets/village-geography.json'),p=require('../reports/research-handoffs/20261218-889-five-admin-events-candidate.json');
test('#889 adds only five administrative descriptions without certifying geometry or assigning votes',()=>{
  const x=geo.administrativeEvents.find(e=>e.id===p.target.eventId), f=geo.administrativeEvents.find(e=>e.id==='kaohsiung-zuoying-2026-07-01-fushan-split');
  a.equal(x.geometryStatus,'not_certified');a.equal(x.comparability,'not_directly_comparable_without_verified_common_geometry');
  a.equal(x.changes.length,13);a.deepEqual(x.changes.slice(0,8),p.oldEventChanges);a.deepEqual(x.changes.slice(8),p.patch.map(r=>r.proposedChange));
  a.equal(new Set(x.changes.map(([place,old])=>place+':'+old[0])).size,13);
  a.deepEqual(f.changes,[["左营区",["福山里"],["福山里","福荣里","福华里","福爱里"]]]);a.equal(f.geometryStatus,'not_certified');
  a.equal(x.evidence.scopeAddendum.noticeSha256,p.evidence.noticeSha256FromPriorOriginalReplay);
  a.equal(p.patch.reduce((total,r)=>total+r.after.length,0),11);a.equal(p.scope.voterAllocation,false);a.equal(p.scope.precinctMapping,false);
});
