const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),G=require('../assets/village-geography.json'),P=require('../reports/research-handoffs/20261223-1997-2001-town-label-adjudication/proof.json');
const keys=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
for(const [key,p] of Object.entries(P.selected))test(key+' exact closed-vector label corrections preserve county totals and reconcile newly adopted villages',()=>{
 const [y,co]=key.split('-'),s=require('../assets/village-elections/'+y+'-mayor-regional/'+co+'.json'),h=require('../assets/history-local-'+y+'.json'),c=s.county;
 a.deepEqual(C.validate(s),[]);a.deepEqual(R.reconcile(s).issues,[]);
 const rows=s.units.filter(u=>u.townLabelAdjudication);a.equal(rows.length,p.unitsAdded);a.equal(rows.reduce((n,u)=>n+u.votes.length,0),p.candidateVotesAdded);
 a.equal(rows.filter(u=>u.historicalHouseholdVillageCode).length,p.mapsAdded);
 const plan=C.shardGeometrySelection(G,s);a.equal(plan.status,'historical_reference');checkEarlierMayor(s,plan,key,p.pin.n);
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

// Newly evidenced 2001 historical references must not be counted as the earlier town intake or label correction.
const earlyGlyphProof=require('../reports/research-handoffs/20261227-2001-2002-central-glyph-reference/proof.json');
const lateGlyphProof=require('../reports/research-handoffs/20261227-1996-1998-local-glyph-reference/proof.json');
const earlyMayorIds={
 '1997-10007':[["nccu:1997:10007:source:10007150:3760b781ae434c95","10007150013"],["nccu:1997:10007:source:10007150:65d1ad28bab0c72b","10007150020"],["nccu:1997:10007:source:10007150:b1cf954b9cab94dc","10007150014"],["nccu:1997:10007:source:10007150:22e3c45418985d5f","10007150012"]],
 '1997-10009':[["nccu:1997:10009:source:10009180:a7170b1c0d25befe","10009180016"],["nccu:1997:10009:source:10009180:b724b179f5a6d9c9","10009180021"]],
 '2001-10007':[['nccu:2001:10007:source:10007150:3760b781ae434c95','10007150013'],['nccu:2001:10007:source:10007150:65d1ad28bab0c72b','10007150020'],['nccu:2001:10007:source:10007150:b1cf954b9cab94dc','10007150014'],['nccu:2001:10007:source:10007150:22e3c45418985d5f','10007150012']],
 '2001-10009':[['nccu:2001:10009:source:10009180:a7170b1c0d25befe','10009180016'],['nccu:2001:10009:source:10009180:b724b179f5a6d9c9','10009180021']]
};
function checkEarlierMayor(s,plan,key,oldCount){
 const ids=earlyMayorIds[key];
 if(!ids){a.equal(C.shardReferenceMatches(s,require('../'+plan.files[0])).size,oldCount);return;}
 const year=Number(key.split('-')[0]),field=year===1997?'late1990LocalGlyphReference':'earlierCentralGlyphReference',source=year===1997?lateGlyphProof:earlyGlyphProof;
 const before={...s,[field]:undefined},prior=C.shardGeometrySelection(G,before),oldF=prior.files.flatMap(f=>require('../'+f)),oldM=C.shardReferenceMatches(before,oldF);
 a.equal(oldM.size,oldCount);
 const scope=source.shards[s.countyCode+':'+year+'-mayor-regional'],q=s[field];
 a.equal(s.year,year);a.equal(s.office,'mayor');a.equal(s.ballot,'regional');a.equal(plan.exactElectionDayBoundary,false);a.equal(scope.oldSingles,oldCount);a.deepEqual(prior,scope.oldPlan);
 a.deepEqual(scope.rows.map(z=>[z.unit.id,z.geoId]),ids);a.deepEqual(Object.entries(q.unitCodes).sort(),ids.slice().sort());
 a.deepEqual(plan.files,[...prior.files,...(scope.extraFile?[scope.extraFile]:[])]);
 const f=plan.files.flatMap(x=>require('../'+x)),m=C.shardReferenceMatches(s,f),groups=C.shardCombinedReferences(s,f),oldGroups=C.shardCombinedReferences(before,oldF);
 a.equal(m.size,oldCount+ids.length);a.deepEqual([...m].filter(([id])=>!ids.some(r=>r[0]===id)),[...oldM]);a.deepEqual(groups,oldGroups);a.equal(groups.size,scope.oldGroups);
 for(const z of scope.rows){const u=s.units.find(x=>x.id===z.unit.id),match=m.get(u.id);a.deepEqual(u,z.unit);a.ok(!oldM.has(u.id)&&!groups.has(u.id));a.equal(match.id,z.geoId);a.equal(match.townId,u.townCode.replace(/^source:/,''));a.equal(match.nameOfficial,u.nameOfficial);a.equal(match.sourceReportingKey,u.originalReportingKey);a.equal(match.exactElectionDayBoundary,false);a.equal(u.sourceCode,null);}
 const bad={...s,[field]:{...q,proofSHA256:'0'.repeat(64)}},shape=f.find(x=>x.id===ids[0][1]);a.deepEqual(C.shardGeometrySelection(G,bad),prior);a.deepEqual(C.shardReferenceMatches(bad,f),oldM);a.deepEqual(C.shardReferenceMatches(s,[...f,shape]),oldM);
}
