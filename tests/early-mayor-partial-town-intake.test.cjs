const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),G=require('../assets/village-geography.json'),M=require('../assets/village-elections/manifest.json'),P=require('../reports/research-handoffs/20261223-1997-2001-mayor-partial-town/replay.json');
const A=require('../reports/research-handoffs/20261223-1997-2001-town-label-adjudication/proof.json');
for(const [key,p] of Object.entries(P.results))test(key+' accepts only exactly reconciled town-level rows and historical reference scope',()=>{
 const [y,co]=key.split('-'),s=require('../assets/village-elections/'+y+'-mayor-regional/'+co+'.json');a.deepEqual(C.validate(s),[]);a.deepEqual(R.reconcile(s).issues,[]);const q=A.selected[key],remaining=p.remainingTowns.filter(t=>!q?.changes[t]);a.equal(s.units.length,p.units+(q?.unitsAdded||0));a.equal(s.units.reduce((n,u)=>n+u.votes.length,0),p.votes+(q?.candidateVotesAdded||0));
 a.deepEqual(s.coverage.remainingTowns,remaining);a.equal(s.coverage.status,'partial');a.equal(s.units.some(u=>remaining.includes(u.town)),false);
 const plan=C.shardGeometrySelection(G,s);
 if(p.maps+(q?.mapsAdded||0)){a.equal(plan.status,'historical_reference');a.equal(plan.exactElectionDayBoundary,false);a.equal(C.shardReferenceMatches(s,require('../'+plan.files[0])).size,p.maps+(q?.mapsAdded||0))}else a.equal(plan.status,'boundary_pending');
 for(const [town,x] of Object.entries(p.directParentChecks)){const rows=s.units.filter(u=>u.town===town);a.ok(rows.length);a.deepEqual(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>rows.reduce((n,u)=>n+u.statistics[k],0)),x.statistics)}
 const copy=structuredClone(s);copy.units[0].statistics.registered_voters++;a.ok(R.reconcile(copy).issues.length>0);
});
