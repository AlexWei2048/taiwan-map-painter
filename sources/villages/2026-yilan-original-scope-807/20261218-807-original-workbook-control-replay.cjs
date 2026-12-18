'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const load=f=>JSON.parse(fs.readFileSync(f));
const [cp,rp,pp,mp,out]=process.argv.slice(2);
const d=load(cp),c=load(rp),old=[...load(pp).units,...load(mp).units];
const G='original_printed_reporting_unit_not_legal_village_mapping';
const F=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const names=rows=>[...new Set(rows.join('').split(/[、，,]+/u).map(x=>x.trim()).filter(Boolean))].sort();
const cKey=(c,t,m)=>JSON.stringify([c,t,[...m].sort()]);
const controls=new Map(c.contests.filter(x=>x.countyCode==='10002').map(x=>[x.contestId,x]));
assert.deepEqual([...controls.values()].map(x=>x.rows.length),[436,242,194]);
assert.equal(d.candidates.length,149);assert.equal(old.length,261);assert.equal(d.held.length,45);
const oldKeys=new Set(old.map(u=>cKey(u.contestId,u.townOfficial,u.originalMembers)));
const oldStations=new Set(old.flatMap(u=>u.stationEvidence.map(s=>u.contestId+':'+s.station)));
const used=new Set(),outKeys=new Set(),staged={plains:[],mountain:[]};
for(const u of d.candidates){
 const {contestId,townOfficial,ballot}=u, ms=[...u.originalMembers].sort(), k=cKey(contestId,townOfficial,ms), x=controls.get(contestId);
 assert.ok(x&&!oldKeys.has(k)&&!outKeys.has(k));outKeys.add(k);
 assert.equal(x.ballot,ballot);assert.equal(x.workbookSha256,'e0c5eb10ffea94abf4a61e4c913e2a02ffa509736f3609cdba823b9f90c67579');
 const raw=x.rows.filter(r=>r.town===townOfficial&&JSON.stringify(names(r.lines))===JSON.stringify(ms));
 assert.deepEqual(raw.map(r=>r.station).sort(),u.stationEvidence.map(r=>r.station).sort());
 const stats=Object.fromEntries(F.map(f=>[f,0])), votes={},stationEvidence=[];
 for(const r of raw){
  const k=contestId+':'+r.station,p=u.stationEvidence.find(s=>s.station===r.station);
  assert.ok(!used.has(k)&&!oldStations.has(k));used.add(k);
  assert.equal(p.sheet,r.sheet);assert.deepEqual(p.rows,r.rows);assert.equal(r.ballot,ballot);
  for(const f of F){assert.ok(Number.isSafeInteger(r.statistics[f])&&r.statistics[f]>=0);stats[f]+=r.statistics[f]}
  for(const [k,n] of Object.entries(r.votes)){assert.ok(Number.isSafeInteger(n)&&n>=0);votes[k]=(votes[k]||0)+n;}
  stationEvidence.push({station:r.station,rows:r.rows,sheet:r.sheet,originalLabelLines:r.lines});
 }
 assert.deepEqual(stats,u.statisticsCandidate);assert.deepEqual(votes,u.candidateVotesControlOnly);
 assert.ok(stats.registered_voters>0&&stats.registered_voters>=stats.ballots_cast);
 assert.equal(stats.ballots_cast,stats.valid_votes+stats.invalid_votes);
 assert.equal(Object.values(votes).reduce((s,n)=>s+n,0),stats.valid_votes);
 staged[ballot].push({reportingKey:sha(JSON.stringify([d.electionDate,contestId,townOfficial,ms])).slice(0,24),researchPR:d.researchPR,researchHead:d.researchHead,electionDate:d.electionDate,countyCode:'10002',ballot,office:'council',nature:'regular',contestId,townOfficial,scopeStatus:G,scopeType:ms.length>1?'combined_original_village_labels':'original_single_village_reporting_unit',originalMembers:ms,unitId:null,mappingNotProposed:true,boundaryNotProposed:true,allocateToMemberVillage:false,statisticsAfter:stats,candidateVotesControlOnly:votes,stationEvidence,workbookSha256:x.workbookSha256});
}
assert.deepEqual([staged.plains.length,staged.mountain.length,used.size],[68,81,254]);
assert.equal(Object.values(staged).flat().filter(x=>x.originalMembers.length>1).length,8);
assert.equal(Object.values(staged).flat().reduce((s,u)=>s+u.statisticsAfter.valid_votes,0),4653);
const proof={schemaVersion:1,status:'reporting_candidate_only',baseline:d.base,grain:G,researchHead:d.researchHead,dependencies:Object.fromEntries([[cp,'researchCandidate'],[rp,'officialWorkbookControl'],[pp,'publishedPlains'],[mp,'publishedMountain']].map(([f,k])=>[k,sha(fs.readFileSync(f))])),groups:149,fieldsProposed:596,stationRows:254,combinedGroups:8,existingValidVotes:4653,newVotes:0,newVillageMappings:0,newBoundaries:0,staged};
if(out)fs.writeFileSync(out,JSON.stringify(proof,null,2)+'\n');
console.log('PASS: 149 groups, 254 distinct station rows and 596 fields; 261 published groups untouched and 45 old proposals kept out.');
