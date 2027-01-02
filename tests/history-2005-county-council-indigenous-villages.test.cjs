const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),C=require('../history-village-core'),{reconcile}=require('../scripts/village-reconciliation.cjs');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
test('2005 indigenous two ballots keep printed unknowns, separate contests, complete candidate vote rosters and exact reference scope',()=>{
 const m=read('assets/village-elections/manifest.json'),g=read('assets/village-geography.json');let partial=0,missing=0,known=0,zeroValid=0;
 for(const [ballot,units,votes,maps,n]of [['plains',3005,9260,1673,12],['mountain',2978,6818,1816,12]]){
  const d=m.datasets.find(x=>x.id==='2005-council-'+ballot);assert.equal(d.counties.length,n);let a=0,b=0,c=0;
  for(const e of d.counties){const s=require("./helpers/taoyuan-indigenous524-proof.cjs").verifyAndPriorTaoyuanInd524(require('./helpers/taitung2005-dual-reference-proof.cjs').projectTt2005(read(e.file),C),C).shard;assert.deepEqual(C.validate(s),[]);assert.equal(s.verification.taiwanvotes.villageCoverage,'not_listed_for_this_ballot');
   for(const u of s.units){assert.ok(u.votes.every(([id])=>id.startsWith(u.contestId+':')));const r=C.result(u,s.candidates);known+=Object.values(u.statistics).filter(Number.isSafeInteger).length;
    if(u.statisticsCoverage==='partial_original'){partial++;missing+=u.missingStatisticsFields.length;assert.deepEqual(u.missingStatisticsFields,Object.keys(u.statistics).filter(k=>u.statistics[k]===null));if(u.statistics.valid_votes===null){zeroValid++;assert.ok(u.votes.every(([,v])=>v===0));assert.equal(r.validRate,null);assert.equal(r.leaders.length,0);assert.ok(['ineligible','zero-candidate-votes'].includes(r.status));}}}
   a+=s.units.length;b+=s.units.reduce((n,x)=>n+x.votes.length,0);const p=C.shardGeometrySelection(g,s),expected=Object.keys(s.historicalReferenceScope.unitCodes).length+Object.keys(s.council2005IndRosterReference?.mapRows||{}).length;if(expected){assert.equal(p.status,'historical_reference');assert.equal(p.exactElectionDayBoundary,false);const r=C.shardReferenceMatches(s,p.files.flatMap(read));assert.equal(r.size,expected);c+=r.size;}else assert.equal(p.status,'boundary_pending');
  }
  assert.deepEqual([a,b,c],[units,votes,maps]);
 }
 assert.deepEqual([partial,missing,known,zeroValid],[1684,6084,17848,1684]);
 const s=read('assets/village-elections/2005-council-plains/10001.json'),u=s.units.find(u=>u.statistics.valid_votes===null);assert.ok(u);assert.ok(reconcile(s).issues.every(i=>i.state==='unknown'));const bad=structuredClone(s);bad.units.find(x=>x.id===u.id).votes[0][1]=1;assert.notDeepEqual(C.validate(bad),[]);assert.ok(reconcile(bad).issues.some(x=>x.field==='council2005_indigenous_scope'));
});
