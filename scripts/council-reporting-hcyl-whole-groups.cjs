'use strict';
const A=require('node:assert/strict'),F=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const P='reports/research-handoffs/20261224-hsinchu-yilan-whole-groups/proof.json';
const expected={'10004:plains':3,'10004:mountain':2,'10002:plains':4,'10002:mountain':10};
const archiveFile=s=>'assets/village-precincts/2026-council-reporting-'+s.countyCode+'-'+s.ballot+(s.countyCode==='10004'?'-expanded.json':'-807-original-expanded.json');
function checkOld(read,s,parent){
 const groups=s.units.filter(u=>u.unitType==='combined');if(!groups.length)return {base:s,groups};
 const k=s.countyCode+':'+s.ballot,p=read(P),rows=p.accepted[k];
 A.equal(p.electionDayLegalBoundary,false);A.equal(p.sourceSHA256,'892e12fb56b081fb5463f5c13a6b67ee48d658250b9b877250a5f809bcd9023d');
 A.deepEqual([groups.length,rows.length,s.acceptance.selectedWholeGroups],[expected[k],expected[k],expected[k]]);
 const base=structuredClone(s);base.units=base.units.filter(u=>u.unitType!=='combined');delete base.wholeGroupReference2026;delete base.acceptance.selectedWholeGroups;delete base.acceptance.wholeGroupEvidence;if(base.coverage)delete base.coverage.selectedWholeGroups;
 const archive=read(archiveFile(s)).units,byKey=new Map(archive.map(x=>[x.reportingKey,x])),used=new Set(base.units.flatMap(u=>u.stationIds||[])),codes=new Set(Object.values(s.scopedReference.unitCodes).map(x=>x[0]));
 if(s.countyCode==='10002'){
  for(const u of base.units){if(u.sourceReportingKey){const a=byKey.get(u.sourceReportingKey);A.ok(a);a.stationEvidence.forEach(e=>used.add(e.station));}}
  for(const q of read('reports/research-handoffs/20261223-yilan-807-extension/proof.json').candidate.filter(x=>x.ballot===s.ballot))q.stations.forEach(x=>used.add(x.station));
 }
 const refs=s.wholeGroupReference2026;A.equal(refs.electionDayLegalBoundary,false);A.equal(Object.keys(refs.unitCodes).length,groups.length);
 for(const q of rows){
  const u=groups.find(x=>x.id===q.unit.id),r=q.raw,a=byKey.get(q.original.reportingKey);
  A.deepEqual(u,q.unit);A.deepEqual(a,q.original);A.deepEqual(u.statistics,r.statistics);A.deepEqual(Object.fromEntries(u.votes),r.votes);A.deepEqual(a.statisticsAfter,r.statistics);A.deepEqual(a.candidateVotesControlOnly,r.votes);
  A.equal(u.sourceReportingKey,a.reportingKey);A.equal(u.sourceCode,null);A.deepEqual([...u.printedVillageLabels].sort(),[...a.originalMembers].sort());A.deepEqual(u.stationIds,[r.station]);A.deepEqual(u.sourceRows,[r.rows[0]]);A.equal(u.nameOfficial,r.name);
  A.ok(u.votes.every(v=>Number.isSafeInteger(v[1])&&v[1]>=0));A.equal(u.votes.reduce((n,v)=>n+v[1],0),u.statistics.valid_votes);A.equal(u.statistics.valid_votes+u.statistics.invalid_votes,u.statistics.ballots_cast);A.ok(u.statistics.ballots_cast<=u.statistics.registered_voters);
  for(const st of [r,...q.zeroOutside]){A.ok(!used.has(st.station));used.add(st.station);if(st!==r)A.ok(F.every(f=>st.statistics[f]===0)&&Object.values(st.votes).every(v=>v===0));}
  A.ok(base.units.every(x=>x.townOfficial!==u.townOfficial||!u.printedVillageLabels.includes(x.nameOfficial)));
  A.deepEqual(refs.unitCodes[u.id],q.referencePins);A.deepEqual(refs.unitCodes[u.id].map(x=>x[0]),q.mapCodes);A.ok(q.unionArea>0);
  for(const c of q.mapCodes){A.ok(!codes.has(c));codes.add(c);}
 }
 if(parent){
  for(const cid of new Set(groups.map(x=>x.contestId))){
   const contest=parent.contests.find(c=>c.contest_id===cid);A.ok(contest);
   const cand=parent.candidacies.filter(c=>c.contest_id===cid),units=s.units.filter(u=>u.contestId===cid);
   for(const f of F)A.ok(units.reduce((n,u)=>n+u.statistics[f],0)<=contest[f]);
   for(const c of cand)A.ok(units.reduce((n,u)=>n+(new Map(u.votes).get(c.candidacy_id)||0),0)<=c.votes);
  }
 }
 return {base,groups};
}
const fresh=require('./council-reporting-hsinchu-six-scopes.cjs');
function check(read,s,parent){
 const newest777=require('./council-reporting-hsinchu-777-five-scope.cjs').check(read,s,parent);
 const newest776=require('./council-reporting-hsinchu-776-three-whole-groups.cjs').check(read,newest777.base,parent);const base776=newest776.base;
 const newest=base776.hsinchu777BaoshanGroup?require('./council-reporting-hsinchu-777-baoshan-whole-group.cjs').check(read,base776,parent):{base:base776,additional:[]};const {base:prior,additional}=fresh.check(read,newest.base,parent),old=checkOld(read,prior,parent);
 return {base:old.base,groups:[...old.groups,...additional.filter(u=>u.unitType==='combined'),...newest.additional],additional,newest:newest.additional,new776:newest776.additional,new776Checks:newest776.checks,new777:newest777.additional,new777Checks:newest777.checks,new777Archive:newest777.promotedArchive??0};
}
module.exports={check,archiveFile};
