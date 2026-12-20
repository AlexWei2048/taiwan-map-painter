'use strict';
const A=require('node:assert/strict');
const K=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const S=v=>[...v].sort();
const dataFile=b=>'assets/village-elections/2026-council-'+b+'/10017.json';
const proof='sources/villages/keelung-2026-indigenous/keelung-762-screen.json';
const oldPaths=b=>['','-expanded','-762-772-original'].map(x=>'assets/village-precincts/2026-council-reporting-10017-'+b+x+'.json');
function audit(read,s,h){
 const b=s.ballot, spec={plains:['08',22,974,2,73,493,155],mountain:['09',6,24,4,75,224,180]}[b];A.ok(spec);
 const [district,num,valid,can,heldNum,heldVotes,archives]=spec,p=read(proof),z=p.ballots[b],cid='council:10017:'+district;
 A.deepEqual([s.countyCode,s.office,s.year,s.electionDate,s.mapRenderable,s.coverageScope,s.units.length],['10017','council',2026,'2026-11-28',false,'kl762_'+b+'_verified_disjoint_whole_villages',num]);
 A.deepEqual(s.acceptance,{researchPR:762,sourceCommit:'016fbc0a315bfd18a35b18cfde44288d57087d35',sourceEvidence:proof});A.equal(p.fixedHead,s.acceptance.sourceCommit);
 const raw=read('assets/village-precincts/2026-council-'+b+'-10017.json'),stations=new Map(raw.stations.filter(x=>x.contestId===cid).map(x=>[x.station,x])),old=oldPaths(b).flatMap(read).flatMap(x=>x.units);
 A.deepEqual([raw.source.four.sha256,p.workbookSha256,stations.size,z.exactStations,old.length,z.strict.length,z.unresolved.length,z.unresolved.reduce((a,x)=>a+x.valid,0)],[p.workbookSha256,'3501be01e534a674af312f87d65c20806d9d2ca1ecb9fc673da39a245a060a03',288,288,archives,num,heldNum,heldVotes]);
 const parent=h.contests.find(x=>x.contest_id===cid),roster=h.candidacies.filter(x=>x.contest_id===cid),held=new Set(z.unresolved.map(x=>x.station)),used=new Set(),seen=new Set();
 const towns=new Map(read('assets/village-elections/2026-mayor-regional/10017.json').units.map(x=>[x.townOfficial,x]));
 A.equal(roster.length,can);A.equal(s.candidates.length,can);
 for(const c of roster){
  const v=s.candidates.find(r=>r.id===c.candidacy_id);A.deepEqual([v.candidacyRef,v.number,v.name,v.party,v.gender,v.officialElected],[c.candidacy_id,c.ballot_number,c.candidate_name,c.party_name,c.gender,c.elected_official]);
  A.equal([...stations.values()].reduce((n,x)=>n+x.votes.find(y=>y[0]===c.candidacy_id)[2],0),c.votes);
 }
 for(const k of K)A.equal([...stations.values()].reduce((n,x)=>n+x.statistics[k],0),parent[k]);
 for(const k of z.unresolved){const st=stations.get(k.station);A.ok(st&&st.townOfficial===k.town&&st.statistics.valid_votes===k.valid);}
 for(const u of s.units){
  const t=towns.get(u.townOfficial),r=z.strict.find(x=>x.town===u.townOfficial&&x.members.length===1&&x.members[0].name===u.nameOfficial);
  A.ok(t&&r?.sameOfficialScope&&r.status==='complete_for_observed_eligible_precincts_in_town'&&!seen.has(u.id));seen.add(u.id);
  A.deepEqual([u.contestId,u.unitType,u.sourceCode,u.boundaryStatus,u.town,u.townCode,u.cecTownId],[cid,'village',null,'missing',t.town,t.townCode,t.cecTownId]);
  A.ok(!old.some(x=>x.contestId===cid&&(x.townOfficial===u.townOfficial&&x.originalMembers.includes(u.nameOfficial)||x.stationEvidence.some(e=>u.stationIds.includes(e.station)))));
  A.deepEqual(S(u.stationIds),S(r.stationNumbers));A.deepEqual(u.statistics,r.statistics);A.deepEqual(Object.fromEntries(u.votes),r.candidateVotes);
  const rs=u.stationIds.map(k=>{const v=stations.get(k);A.ok(v&&v.unitId===null&&!used.has(k)&&!held.has(k)&&v.townOfficial===u.townOfficial&&v.originalVillageLabel===u.nameOfficial);used.add(k);return v;});
  A.deepEqual(u.stationEvidence.map(e=>[e.id,e.sourcePR,e.originalWorkbookSha256,e.workbookRows]),rs.map(s=>[s.station,762,p.workbookSha256,[s.sourceLocator.row,...s.sourceLocator.continuationRows]]));
  A.deepEqual(u.sourceRows,rs.map(s=>s.sourceLocator.row));
  for(const k of K)A.equal(rs.reduce((n,s)=>n+s.statistics[k],0),u.statistics[k]);
  for(const [id,v] of u.votes)A.equal(rs.reduce((n,s)=>n+s.votes.find(y=>y[0]===id)[2],0),v);
 }
 A.deepEqual([seen.size,s.units.reduce((n,u)=>n+u.statistics.valid_votes,0)],[num,valid]);return {checks:K.length+can,issues:[]};
}
module.exports={audit,dataFile};
