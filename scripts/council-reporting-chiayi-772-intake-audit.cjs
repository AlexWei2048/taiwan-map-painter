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
function auditPrior(read,s,h){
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
function audit(read,s,h){
 const priorCodes=require('../history-village-core.js').chiayi2026OfficialCodesPrior(s);if(priorCodes)s=priorCodes;
 if(s.chiayi64Extension||s.units.some(u=>u.sourceId==='20270101-chiayi-772-64-exact')){const n=require('./council-reporting-chiayi-772-64-exact.cjs').source(read,s,h),o=audit(read,n.old,h);return {...o,checks:o.checks+n.checks,scope:'106 verified whole original villages; 64 additional original single scopes; no complete district claim'};}
 if(!s.acceptance?.directExtensionUnits)return auditPrior(read,s,h);
 const old=s.units.filter(u=>u.sourceId!=='823-direct-20261223'),direct=s.units.filter(u=>u.sourceId==='823-direct-20261223');
 const prior=auditPrior(read,{...s,units:old,coverageScope:'cy772_31_disjoint_full_original_villages',acceptance:{researchPR:s.acceptance.researchPR,sourceCommit:s.acceptance.sourceCommit,sourceEvidence:s.acceptance.sourceEvidence}},h);
 const dir='reports/research-handoffs/20261223-chiayi-823-direct/',proof=read(dir+'proof.json').groups,scope=read(dir+'scope.json'),archive=read(oldFile).units,stations=new Map(read(raw).stations.map(x=>[x.station,x])),mayors=read('assets/village-elections/2026-mayor-regional/10010.json').units;
 A.deepEqual([direct.length,s.acceptance.directExtensionUnits,proof.length],[11,11,11]);
 const byStation=new Map(),byVillage=new Map(),blocked=new Set();
 const key=(t,v,n)=>JSON.stringify([t,v,n]),role='山地原住民';
 for(const t of scope.depts)for(const v of t.lis)for(const x of v.tboxs){
  const id=String(x.tboxNo).padStart(4,'0'),label=x.ScopeLiName.replace(/<\/?span(?: [^>]*)?>/gi,''),name=v.liName,excluded='（不含'+role+'議員）';
  if(label.startsWith(name)&&label.endsWith(excluded)&&/^[\d,、，－–\-至鄰]*$/.test(label.slice(name.length,-excluded.length)))continue;
  const changed=role+'議員異動至本所';if(label!==name&&!(label.endsWith(changed)&&label.slice(0,-changed.length).split('、').includes(name))){blocked.add(id);continue;}
  const k=key(t.deptCode,v.liCode,name);if(!byStation.has(id))byStation.set(id,new Set());byStation.get(id).add(k);if(!byVillage.has(k))byVillage.set(k,new Set());byVillage.get(k).add(id);
 }
 const used=new Set(old.flatMap(x=>x.stationIds)),seen=new Set();
 for(const q of proof){
  const u=direct.find(x=>x.townOfficial===q.town&&x.nameOfficial===q.name),a=archive.find(x=>x.reportingKey===q.reportingKey);A.ok(u&&a&&!seen.has(u.id));seen.add(u.id);A.ok(q.geometryValid&&q.scopeVerified);
  A.deepEqual([u.contestId,u.unitType,u.sourceCode,u.boundaryStatus],[cid,'village',null,'missing']);A.deepEqual(a.originalMembers,[q.name]);A.deepEqual(SORT(u.stationIds),SORT(q.stationIds));A.deepEqual(SORT(a.stationEvidence.map(x=>x.station)),SORT(u.stationIds));
  const m=mayors.filter(x=>x.townOfficial===q.town&&x.nameOfficial===q.name);A.equal(m.length,1);A.deepEqual([u.cecTownId,u.cecVillageId,u.name,u.town,q.mapId],[m[0].cecTownId,m[0].cecVillageId,m[0].name,m[0].town,m[0].referenceMapId]);
  A.deepEqual(s.scopedReference.unitCodes[u.id],[q.mapId,q.displayName]);
  const k=key(u.cecTownId,u.cecVillageId,u.nameOfficial),rs=[];
  A.deepEqual(SORT(byVillage.get(k)||[]),SORT(u.stationIds));
  for(const id of u.stationIds){A.ok(!used.has(id)&&!blocked.has(id));used.add(id);A.deepEqual([...byStation.get(id)||[]],[k]);const r=stations.get(id);A.ok(r&&r.townOfficial===q.town&&r.contestId===cid&&r.unitId===null);A.deepEqual(r.originalLabels,[q.name]);rs.push(r);}
  A.deepEqual(u.statistics,a.statisticsAfter);A.deepEqual(Object.fromEntries(u.votes),a.candidateVotesControlOnly);A.deepEqual(u.statistics,q.stats);A.deepEqual(Object.fromEntries(u.votes),q.votes);
  for(const f of K)A.equal(rs.reduce((n,x)=>n+x.statistics[f],0),u.statistics[f]);for(const [id,v] of u.votes)A.equal(rs.reduce((n,x)=>n+x.votes.find(y=>y[0]===id)[2],0),v);
 }
 A.equal(seen.size,11);A.equal(direct.filter(u=>u.statistics.registered_voters===0).length,9);A.equal(direct.reduce((n,u)=>n+u.statistics.valid_votes,0),4);
 return {...prior,scope:'42 verified whole original villages; no complete district claim'};
}
module.exports={audit,dataFile,oldFile};
