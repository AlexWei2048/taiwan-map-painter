'use strict';
const A=require('node:assert/strict');
const K=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const S=v=>[...v].sort();
const dataFile='assets/village-elections/2026-council-mountain/10004.json';
const actualStation='assets/village-precincts/2026-council-mountain-10004.json';
const witness='sources/villages/hsinchu-county-2026-mountain/workbook-scope-proof.json';
const reports=['','-expanded','-777-original','-811-original'].map(x=>'assets/village-precincts/2026-council-reporting-10004-mountain'+x+'.json');
function audit(read,s,main){
 const proof=read(witness), raw=read(actualStation);
 const old=reports.flatMap(read).flatMap(d=>d.units);
 A.deepEqual([s.countyCode,s.office,s.ballot,s.electionDate,s.coverageScope,s.mapRenderable,s.units.length],['10004','council','mountain','2026-11-28','hc777_ten_disjoint_source_villages',false,10]);
 A.deepEqual([proof.schemaVersion,proof.memberSHA256,proof.fixedHead,raw.stations.length],[1,'c0715b52c21cd655aaa937a56f31b6c06c34fe68f372c16c627f23bf986fa8bd','6afd299f2729b83686d532fa6356cc22db15bd2c',492]);
 A.deepEqual(s.acceptance,{researchPR:777,sourceCommit:proof.fixedHead,sourceEvidence:witness});
 const ids=new Set(), townMap=new Map(read('assets/village-elections/2026-mayor-regional/10004.json').units.map(u=>[u.townOfficial,u]));let checks=0,vc=0,valid=0;
 for(const [n,count,stationCount,ballotVotes] of [['13',6,349,4160],['14',4,143,1773]]){
  const cid='council:10004:'+n, parent=main.contests.find(c=>c.contest_id===cid), roster=main.candidacies.filter(c=>c.contest_id===cid);
  const station=new Map(raw.stations.filter(r=>r.contestId===cid).map(r=>[r.station,r])),p=proof.contests[cid];
  const units=s.units.filter(x=>x.contestId===cid);
  const idsByContest=roster.map(c=>c.candidacy_id);
  A.deepEqual([units.length,station.size,p.newUnits.length,p.sameBallotStations,roster.length],[count,stationCount,count,stationCount,n==='13'?5:3]);
  for(const key of K){A.equal([...station.values()].reduce((a,x)=>a+x.statistics[key],0),parent[key]);checks++;}
  for(const c of roster){
   const f=s.candidates.find(x=>x.id===c.candidacy_id);
   A.deepEqual([f.id,f.number,f.name,f.party,f.gender,f.officialElected],[c.candidacy_id,c.ballot_number,c.candidate_name,c.party_name,c.gender,c.elected_official]);
   A.equal([...station.values()].reduce((a,x)=>a+x.votes.find(y=>y[0]===c.candidacy_id)[2],0),c.votes);checks++;
  }
  for(const u of units){
   const item=p.newUnits.find(k=>k.town===u.townOfficial&&k.members.length===1&&k.members[0]===u.nameOfficial);
   const t=townMap.get(u.townOfficial);
   A.ok(t&&item&&item.allScopesAgree&&!item.archiveSameRows.length&&!item.archiveDifferences.length&&!ids.has(u.id));ids.add(u.id);
   A.deepEqual([u.unitType,u.boundaryStatus,u.sourceCode,u.town,u.townCode,u.cecTownId],['village','missing',null,t.town,t.townCode,t.cecTownId]);
   A.deepEqual(S(u.stationIds),S(Object.keys(item.stationRows)));
   const selected=u.stationIds.map(k=>station.get(k));A.ok(selected.every(r=>r&&r.unitId===null&&r.townOfficial===u.townOfficial&&r.originalVillageLabel===u.nameOfficial));
   A.ok(!old.some(r=>r.contestId===cid&&(r.stationEvidence.some(e=>u.stationIds.includes(e.station))||r.townOfficial===u.townOfficial&&r.originalMembers.includes(u.nameOfficial))));
   A.deepEqual(u.stationEvidence.map(e=>[e.id,e.originalWorkbookSha256,e.worksheet,e.workbookRows]),selected.map(r=>[r.station,proof.memberSHA256,r.sourceLocator.sheet,[r.sourceLocator.row,...r.sourceLocator.continuationRows]]));
   A.deepEqual(u.sourceRows,selected.map(r=>r.sourceLocator.row));
   A.deepEqual(u.statistics,item.statistics);
   A.deepEqual(Object.fromEntries(u.votes),item.votes);
   A.deepEqual(S(u.votes.map(([id])=>id)),S(idsByContest));
   for(const key of K)A.equal(selected.reduce((a,x)=>a+x.statistics[key],0),u.statistics[key]);
   for(const [id,v] of u.votes)A.equal(selected.reduce((a,x)=>a+x.votes.find(y=>y[0]===id)[2],0),v);
   vc+=u.votes.length;valid+=u.statistics.valid_votes;
  }
  A.equal(units.reduce((a,x)=>a+x.statistics.valid_votes,0),ballotVotes);
 }
 A.deepEqual([ids.size,vc,valid,checks],[10,42,5933,16]);
 return {checks,issues:[],scope:'ten source village returns only; not complete parent distributions'};
}
module.exports={audit,dataFile};
