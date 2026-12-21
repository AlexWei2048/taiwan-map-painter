'use strict';
const A=require('node:assert/strict'),F=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const proofPath='sources/villages/2026-hsinchu-indigenous-amendment-811/replayed-villages.json';
const oldPath='sources/villages/hsinchu-county-2026-mountain/workbook-scope-proof.json';
const amended=['0250','0251','0252','0257','0258'];
const SHA='58e106edcabbdc937ccab5bb60cc96c42b36c7a4112a18943ab080f4ca966f1d';
const key=(c,ss)=>c+':'+[...ss].sort().join(',');
const name=r=>'2026-11-28:'+r.contestId+':'+r.town+':'+r.members[0];
function audit(read,s,parent){
 const P=read(proofPath),b=s.ballot,pl=b==='plains';
 A.deepEqual([P.date,P.countyCode,P.amendment.scopeCountyTown,P.amendment.sha256,P.amendment.amendedStations],['2026-11-28','10004','新竹縣新埔鎮',SHA,amended]);
 A.equal(s.coverageScope,'hc811_'+b+'_verified_partial_villages');A.equal(s.coverage.status,'partial');A.equal(s.mapRenderable,false);
 const rows=P.rows.filter(x=>x.electorate===b),adopt=rows.filter(x=>x.state==='candidate_formal_village'),preserved=rows.filter(x=>x.state==='already_formal'),held=rows.filter(x=>x.state==='preserve_archive_combined');
 A.deepEqual([adopt.length,preserved.length,held.length,s.units.length],pl?[3,0,1,3]:[8,10,1,18]);
 const raw=read('assets/village-precincts/2026-council-'+b+'-10004.json').stations;
 const stations=new Map(raw.map(x=>[key(x.contestId,[x.station]),x]));A.equal(stations.size,492);
 const used=new Set(),eligible=new Set(adopt.map(name)),oldIds=new Set(preserved.map(name));
 A.deepEqual(s.acceptance.retainedPriorFormalIds.slice().sort(),[...oldIds].sort());
 const stores=(pl?['plains-811-original']:['mountain-811-original','mountain-777-original']).flatMap(k=>read('assets/village-precincts/2026-council-reporting-10004-'+k+'.json').units);
 let replay=0,cells=0;
 for(const r of rows){
  const ids=r.stations.map(x=>x.station),rv=r.candidateVotes,rvKeys=Object.keys(rv).sort(),st=key(r.contestId,ids);
  A.ok(!ids.some(x=>amended.includes(x))&&r.town!=='新埔鎮'&&r.officialAmendmentAltersScope===false);
  A.equal(r.statistics.valid_votes+r.statistics.invalid_votes,r.statistics.ballots_cast);
  const tally=Object.fromEntries(F.map(x=>[x,0])),votes=Object.fromEntries(rvKeys.map(x=>[x,0])),scopes=new Set();
  for(const p of r.stations){
   const k=key(r.contestId,[p.station]),t=stations.get(k);A.ok(t&&!used.has(k));used.add(k);
   A.equal(t.townOfficial,r.town);A.deepEqual(t.statistics,p.statistics);
   const by=Object.fromEntries(t.votes.map(x=>[x[0],x[2]]));A.deepEqual(by,p.candidateVotes);A.deepEqual(Object.keys(by).sort(),rvKeys);
   for(const e of p.officialPublishedVillageScopes){A.ok(r.members.includes(e.liName));scopes.add(e.liName)}
   for(const k of F)tally[k]+=t.statistics[k];for(const k of rvKeys)votes[k]+=by[k];
  }
  A.deepEqual([...scopes].sort(),r.members.slice().sort());A.deepEqual(tally,r.statistics);A.deepEqual(votes,rv);
  const found=stores.filter(j=>key(j.contestId,j.stationEvidence.map(e=>e.station))===st);
  if(r.state==='already_formal'){A.equal(found.length,0);continue}
  A.equal(found.length,1);A.deepEqual(found[0].statisticsAfter,r.statistics);A.deepEqual(found[0].candidateVotesControlOnly,rv);A.deepEqual(found[0].originalMembers.slice().sort(),r.members.slice().sort());
  if(r.state==='preserve_archive_combined'){A.ok(r.members.length>1&&!s.units.some(u=>u.contestId===r.contestId&&(u.stationIds.some(n=>ids.includes(n))||u.townOfficial===r.town&&r.members.includes(u.nameOfficial))));continue;}
  A.ok(eligible.has(name(r)));const u=s.units.find(u=>u.id===name(r));A.ok(u);
  A.deepEqual([u.contestId,u.townOfficial,u.nameOfficial,u.unitType,u.sourceCode],[r.contestId,r.town,r.members[0],'village',null]);
  A.deepEqual(u.stationIds,ids);A.deepEqual(u.statistics,r.statistics);A.deepEqual(Object.fromEntries(u.votes),rv);
  A.equal(s.scopedReference.unitCodes[u.id][0],r.referenceMapIds[0]);
  replay+=u.statistics.valid_votes;cells+=u.votes.length;
 }
 A.deepEqual([replay,cells,used.size],pl?[3,6,4]:[1147,26,33]);
 A.deepEqual(s.units.map(u=>u.id).sort(),[...eligible,...oldIds].sort());
 for(const [contest,town] of [...new Set(rows.map(u=>JSON.stringify([u.contestId,u.town])))].map(x=>JSON.parse(x))){
  for(const st of raw.filter(z=>z.contestId===contest&&z.townOfficial===town&&z.statistics.registered_voters>0))A.ok(used.has(key(st.contestId,[st.station])));
 }
 if(!pl){const old={...s,coverageScope:'hc777_ten_disjoint_source_villages',units:s.units.filter(x=>oldIds.has(x.id)),acceptance:{researchPR:777,sourceCommit:s.acceptance.sourceCommit,sourceEvidence:oldPath}};
  return require('./council-reporting-hsinchu-777-intake-audit.cjs').audit(read,old,parent);
 }
 const cid='council:10004:12',po=parent.contests.find(c=>c.contest_id===cid);
 A.equal(po.valid_votes,1284);
 for(const k of F)A.equal(raw.reduce((n,x)=>n+x.statistics[k],0),po[k]);
 for(const c of parent.candidacies.filter(x=>x.contest_id===cid)){
  A.equal(raw.reduce((n,x)=>n+x.votes.find(v=>v[0]===c.candidacy_id)[2],0),c.votes);
  const f=s.candidates.find(x=>x.id===c.candidacy_id);A.deepEqual([f.number,f.name,f.party,f.gender,f.officialElected],[String(c.ballot_number),c.candidate_name,c.party_name,c.gender,c.elected_official]);
 }
 return {checks:6,issues:[]};
}
function activeArchive(read,s,p){
 A.equal(p,'assets/village-precincts/2026-council-reporting-10004-'+s.ballot+'-expanded.json');
 const a=read(p);for(const row of a.units)A.ok(!s.units.some(u=>row.contestId===u.contestId&&(row.stationEvidence?.some(e=>u.stationIds.includes(e.station))||row.townOfficial===u.townOfficial&&row.originalMembers.includes(u.nameOfficial))));
 return a.units.length;
}
module.exports={audit,activeArchive};
