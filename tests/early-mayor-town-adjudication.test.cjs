const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),G=require('../assets/village-geography.json'),P=require('../reports/research-handoffs/20261223-1997-2001-town-label-adjudication/proof.json');
const keys=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
for(const [key,p] of Object.entries(P.selected))test(key+' exact closed-vector label corrections preserve county totals and reconcile newly adopted villages',()=>{
 const [y,co]=key.split('-'),s=require('../assets/village-elections/'+y+'-mayor-regional/'+co+'.json'),h=require('../assets/history-local-'+y+'.json'),c=s.county;
 a.deepEqual(C.validate(s),[]);a.deepEqual(R.reconcile(s).issues,[]);
 const rows=s.units.filter(u=>u.townLabelAdjudication);a.equal(rows.length,p.unitsAdded);a.equal(rows.reduce((n,u)=>n+u.votes.length,0),p.candidateVotesAdded);
 a.equal(rows.filter(u=>u.historicalHouseholdVillageCode).length,p.mapsAdded);
 const plan=C.shardGeometrySelection(G,s);a.equal(plan.status,'historical_reference');a.equal(C.shardReferenceMatches(s,require('../'+plan.files[0])).size,p.pin.n);
 const vector=(stats,votes)=>JSON.stringify([stats,Object.entries(votes).sort()]); 
 for(const cycle of p.cycles){
  a.deepEqual(cycle.map(t=>vector(p.changes[t].oldStats,p.changes[t].oldVotes)).sort(),cycle.map(t=>vector(p.changes[t].adoptedStats,p.changes[t].adoptedVotes)).sort());
  for(const t of cycle){const z=p.changes[t],q=rows.filter(u=>u.town===t);a.ok(P.diagnostic[key][t].wholeRosterExactAll13&&P.diagnostic[key][t].directNCCUStatsExact&&P.diagnostic[key][t].directNCCUVotesExact);
   a.deepEqual(q.map(u=>u.nameOfficial).sort(),z.sourceProvinceVillageRoster.slice().sort());a.deepEqual(keys.map(k=>q.reduce((n,u)=>n+u.statistics[k],0)),z.adoptedStats);
   const profile=h.townProfiles.find(x=>x.office==='mayor'&&x.county===c&&x.town===t);a.deepEqual(keys.map(k=>profile[k]),z.adoptedStats);
   const formal=Object.fromEntries(h.rows.filter(x=>x.type==='mayor'&&x.county===c&&x.level==='town'&&x.town===t).map(x=>[x.number,x.votes]));a.deepEqual(formal,z.adoptedVotes);
   for(const candidate of s.candidates)a.equal(q.reduce((n,u)=>n+dict(u.votes)[candidate.id],0),z.adoptedVotes[candidate.number]);
   a.ok(!s.coverage.remainingTowns.includes(t));
  }
 }
});
function dict(v){return Object.fromEntries(v)}
