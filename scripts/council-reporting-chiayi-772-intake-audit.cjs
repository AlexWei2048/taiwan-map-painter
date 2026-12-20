'use strict';
const A=require('node:assert/strict');
const K=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const dataFile='assets/village-elections/2026-council-mountain/10010.json';
const witness='sources/villages/chiayi-county-2026-mountain/chiayi-772-replay.json';
const oldFile='assets/village-precincts/2026-council-reporting-10010-mountain.json';
const supplement='assets/village-precincts/2026-council-reporting-10010-mountain-762-772-original.json';
const raw='assets/village-precincts/2026-council-mountain-10010.json';
const cid='council:10010:07',cn=cid+':001';
const SORT=a=>[...a].sort();
function audit(read,s,h){
 const p=read(witness),prec=read(raw),o=[...read(oldFile).units,...read(supplement).units];const t=new Map(read('assets/village-elections/2026-mayor-regional/10010.json').units.map(x=>[x.townOfficial,x]));
 const parent=h.contests.find(x=>x.contest_id===cid),c=h.candidacies.find(x=>x.candidacy_id===cn);
 A.deepEqual([s.countyCode,s.ballot,s.office,s.electionDate,s.mapRenderable,s.coverageScope,s.units.length],['10010','mountain','council','2026-11-28',false,'cy772_31_disjoint_full_original_villages',31]);
 A.deepEqual(s.acceptance,{researchPR:772,sourceCommit:'837dec817c4afcef8958ad6adcda6f5097ac3f2b',sourceEvidence:witness});
 A.deepEqual([p.fixedHead,p.workbookSha256,p.archiveSha256,p.archiveScopes,p.stationRows,p.townControls,p.strictWholeScope.length,p.verifiedDisjoint.length,p.retainedArchiveOverlap,p.held.length],[s.acceptance.sourceCommit,prec.source.four.sha256,prec.source.four.archiveSha256,240,540,18,31,62,94,1]);
 const stations=new Map(prec.stations.filter(z=>z.contestId===cid).map(z=>[z.station,z]));A.equal(stations.size,540);
 A.deepEqual([s.candidates.length,s.candidates[0].id,s.candidates[0].number,s.candidates[0].name,s.candidates[0].party,s.candidates[0].officialElected],[1,cn,c.ballot_number,c.candidate_name,c.party_name,c.elected_official]);
 A.deepEqual(p.scopeConflictStations.length,19);A.equal(p.scopeConflictStations.reduce((a,z)=>a+z.validVotes,0),40);
 for(const k of K)A.equal([...stations.values()].reduce((a,z)=>a+z.statistics[k],0),parent[k]);
 A.equal([...stations.values()].reduce((a,z)=>a+z.votes[0][2],0),2118);A.equal(parent.valid_votes,c.votes);
 const used=new Set(),seen=new Set(),held=new Set(p.scopeConflictStations.map(o=>o.station));
 for(const u of s.units){
  const z=p.strictWholeScope.find(x=>x.town===u.townOfficial&&x.members.length===1&&x.members[0]===u.nameOfficial),town=t.get(u.townOfficial);
  A.ok(z?.exact&&z.coverage==='reviewed_original_unit'&&z.comparison==='same_unit_value_agrees'&&town&&!seen.has(u.id));seen.add(u.id);
  A.deepEqual([u.contestId,u.town,u.townCode,u.cecTownId,u.unitType,u.sourceCode,u.boundaryStatus],[cid,town.town,town.townCode,town.cecTownId,'village',null,'missing']);
  A.ok(!o.some(x=>x.contestId===cid&&(x.townOfficial===u.townOfficial&&x.originalMembers.includes(u.nameOfficial)||x.stationEvidence.some(e=>u.stationIds.includes(e.station)))));
  A.deepEqual(SORT(u.stationIds),SORT(Object.keys(z.stationRows)));
  const got=u.stationIds.map(k=>{const s=stations.get(k);A.ok(s&&s.unitId===null&&!used.has(k)&&!held.has(k)&&s.townOfficial===u.townOfficial&&s.originalVillageLabel===u.nameOfficial);A.ok(['official_sources_agree','explicit_bulletin_no_online_scope'].includes(z.scopeEvidence[k]));used.add(k);return s;});
  A.deepEqual(u.stationEvidence.map(e=>[e.id,e.sourcePR,e.originalWorkbookSha256,e.workbookRows]),got.map(s=>[s.station,772,p.workbookSha256,[s.sourceLocator.row,...s.sourceLocator.continuationRows]]));
  A.deepEqual(u.sourceRows,got.map(s=>s.sourceLocator.row));
  A.deepEqual(u.statistics,z.statistics);A.deepEqual(Object.fromEntries(u.votes),z.candidateVotes);
  for(const k of K)A.equal(got.reduce((a,s)=>a+s.statistics[k],0),u.statistics[k]);
  A.equal(got.reduce((a,s)=>a+s.votes[0][2],0),u.votes[0][1]);
 }
 A.deepEqual([seen.size,s.units.reduce((a,z)=>a+z.statistics.valid_votes,0)],[31,223]);
 return {checks:5,issues:[],scope:'31 whole original villages only; no complete district claim'};
}
module.exports={audit,dataFile,oldFile};
