'use strict';
const assert=require('node:assert/strict');
const stats=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const expected={plains:{district:'07',rows:162,stations:226,cells:486,adopted:545,county:679},mountain:{district:'08',rows:139,stations:191,cells:556,adopted:539,county:703}};
const evidence='sources/villages/2026-yunlin-indigenous-village-intake/replay.json';
function auditSingles(read,s,parent){
 const w=expected[s.ballot],c='council:10009:'+w.district;
 const raw=read('assets/village-precincts/2026-council-'+s.ballot+'-10009.json');
 const p=read(evidence).ballots[s.ballot];
 const contest=parent.contests.find(i=>i.contest_id===c),cand=parent.candidacies.filter(i=>i.contest_id===c);
 assert.equal(s.coverage.status,'partial');
 assert.equal(s.units.length,w.rows);assert.equal(p.rows.length,w.rows);assert.equal(raw.stations.length,638);
 assert.equal(s.units.reduce((n,u)=>n+u.votes.length,0),w.cells);
 assert.deepEqual(s.candidates.map(x=>[x.id,String(x.number)]).sort(),cand.map(x=>[x.candidacy_id,String(x.ballot_number)]).sort());
 const fields=[...stats,...cand.map(i=>i.candidacy_id)];
 const zero=()=>Object.fromEntries(fields.map(k=>[k,0]));
 const st=new Map(raw.stations.map(t=>[t.station,t]));assert.equal(st.size,638);
 const used=new Set(),codes=new Set(),subset=zero(),remaining=zero();
 const add=(dest,t)=>{assert.equal(t.contestId,c);for(const k of stats){assert.ok(Number.isSafeInteger(t.statistics[k])&&t.statistics[k]>=0);dest[k]+=t.statistics[k]}
  assert.equal(t.votes.length,cand.length);assert.equal(new Set(t.votes.map(v=>v[0])).size,cand.length);
  for(const [id,num,n] of t.votes){assert.ok(cand.some(q=>q.candidacy_id===id&&String(q.ballot_number)===String(num)));assert.ok(Number.isSafeInteger(n)&&n>=0);dest[id]+=n}};
 for(const [i,u] of s.units.entries()){
  const r=p.rows[i],tally=zero();assert.equal(u.contestId,c);assert.equal(u.townOfficial,r.townNameAsPrinted);assert.equal(u.nameOfficial,r.villageNameAsPrinted);
  assert.deepEqual(u.stationIds,r.stations);assert.ok(u.stationIds.length&&u.stationEvidence.length===u.stationIds.length);
  assert.deepEqual(s.scopedReference.unitCodes[u.id],[r.villageOfficialCode,r.reference.name]);assert.ok(!codes.has(r.villageOfficialCode));codes.add(r.villageOfficialCode);
  for(const [n,id] of u.stationIds.entries()){assert.ok(!used.has(id));used.add(id);const t=st.get(id);assert.equal(t.originalVillageLabel,u.nameOfficial);assert.equal(t.townOfficial,u.townOfficial);
   assert.deepEqual(u.stationEvidence[n],{id,sourceId:'cec-scope',sourceFile:evidence});add(tally,t)}
  assert.equal(tally.ballots_cast,tally.valid_votes+tally.invalid_votes);
  assert.equal(cand.reduce((n,c)=>n+tally[c.candidacy_id],0),tally.valid_votes);
  const v=Object.fromEntries(u.votes);assert.equal(Object.keys(v).length,cand.length);
  for(const k of fields){assert.equal(tally[k],u.statistics[k]??v[k]);assert.equal(tally[k],r.statistics[k]??r.candidateVotes[k]);subset[k]+=tally[k]}
 }
 for(const t of raw.stations)if(!used.has(t.station))add(remaining,t);
 assert.equal(used.size,w.stations);assert.equal(subset.valid_votes,w.adopted);assert.equal(contest.valid_votes,w.county);
 for(const k of fields){const n=contest[k]??cand.find(i=>i.candidacy_id===k).votes;assert.equal(subset[k]+remaining[k],n);assert.deepEqual(s.coverage.checks[k],{adopted:subset[k],withheld:remaining[k],county:n});assert.deepEqual(p.coverage.checks[k],s.coverage.checks[k]);}
 return {checks:fields.length,issues:[]};
}
const groupProof='reports/research-handoffs/20261224-yunlin-whole-groups/proof.json';
function audit(read,s,parent){
 const groups=s.units.filter(u=>u.unitType==='combined');
 if(!groups.length)return auditSingles(read,s,parent);
 assert.equal(groups.length,1);const u=groups[0],e=read(groupProof),p=e.ballots[s.ballot];
 assert.equal(e.source.sha256,'2c8424c927872bcdcd7148b99321f9e6c46781652575c2a03ae254ed74c56a2f');assert.equal(e.noElectionDayBoundaryCertified,true);
 assert.deepEqual(u,p.unit);assert.equal(u.sourceCode,null);assert.equal(u.originalReportingKey,p.sourceArchiveReportingKey);
 const r=read('assets/village-precincts/2026-council-'+s.ballot+'-10009.json');
 const station=r.stations.find(x=>x.station===u.stationIds[0]),zero=r.stations.find(x=>x.station===p.zeroStation.station);
 assert.deepEqual(station,p.rawStation);assert.deepEqual(zero,p.zeroStation);
 assert.deepEqual(u.statistics,station.statistics);assert.deepEqual(u.votes,station.votes.map(v=>[v[0],v[2]]));
 assert.ok(stats.every(k=>zero.statistics[k]===0)&&zero.votes.every(v=>v[2]===0));
 assert.equal(station.originalVillageLabel,u.nameOfficial);assert.equal(station.townOfficial,u.townOfficial);
 assert.ok(s.units.filter(x=>x.id!==u.id).every(x=>!x.stationIds.includes(station.station)&&!x.stationIds.includes(zero.station)&&!(x.townOfficial===u.townOfficial&&[...p.memberNamesAsDirectory,...u.printedVillageLabels].includes(x.nameOfficial))));
 assert.deepEqual(Object.keys(s.wholeGroupReference2026.unitCodes),[u.id]);assert.deepEqual(s.wholeGroupReference2026.unitCodes[u.id].map(x=>x[0]),p.geometryCodes);
 assert.equal(s.wholeGroupReference2026.electionDayLegalBoundary,false);assert.equal(s.coverage.selectedWholeGroups,1);
 const base=structuredClone(s);base.units=base.units.filter(x=>x.id!==u.id);delete base.coverage.selectedWholeGroups;
 for(const [k,v] of Object.entries({...u.statistics,...Object.fromEntries(u.votes)})){assert.ok(Number.isSafeInteger(v)&&v>=0);base.coverage.checks[k].adopted-=v;base.coverage.checks[k].withheld+=v;assert.ok(base.coverage.checks[k].adopted>=0);}
 const old=auditSingles(read,base,parent);assert.deepEqual(old.issues,[]);
 return {checks:old.checks+stats.length+u.votes.length,issues:[]};
}

function auditArchive(read,s,file){
 const expectedFile='assets/village-precincts/2026-council-reporting-10009-'+s.ballot+'-873-original.json';
 assert.equal(file,expectedFile);assert.equal(s.coverage.status,'partial');
 const a=read(file);assert.equal(a.units.length,1);
 const [u]=a.units,station=s.ballot==='plains'?'0412':'0226';
 assert.equal(u.researchPR,873);assert.equal(u.scopeType,'combined_original_village_labels');
 assert.equal(u.allocateToMemberVillage,false);assert.equal(u.unitId,null);
 assert.deepEqual(u.stationEvidence.map(e=>e.station),[station]);
 const members=s.ballot==='plains'?['七座里','公舘里','公館里']:['瓦磘村','鹿北村'];
 assert.ok(u.originalMembers.length>1&&u.originalMembers.every(m=>members.includes(m)));
 const linked=s.units.filter(x=>x.originalReportingKey===u.reportingKey);
 if(linked.length){
  assert.equal(linked.length,1);const v=linked[0];assert.equal(v.unitType,'combined');assert.deepEqual(v.stationIds,[station]);
  assert.deepEqual(v.statistics,u.statisticsAfter);assert.deepEqual(Object.fromEntries(v.votes),u.candidateVotesControlOnly);
  assert.ok(s.units.filter(x=>x.id!==v.id).every(x=>!x.stationIds.includes(station)&&!(x.townOfficial===u.townOfficial&&members.includes(x.nameOfficial))));
  return {linked:1,archiveOnly:0};
 }
 assert.ok(s.units.every(x=>!x.stationIds.includes(station)&&!(x.townOfficial===u.townOfficial&&members.includes(x.nameOfficial))));
 return {linked:0,archiveOnly:a.units.length};
}
module.exports={audit,auditArchive};
