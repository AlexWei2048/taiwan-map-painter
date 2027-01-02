'use strict';
const A=require('node:assert/strict');
const K=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const key=(t,m)=>JSON.stringify([t,m.map(x=>x.normalize('NFC')).sort()]);
const sorted=v=>[...v].sort();
const readProof='sources/villages/taoyuan-2026-indigenous/taoyuan-790-workbook-preflight.json';
const spec={
 plains:{district:'13',rows:430,archive:99,combined:0,unresolved:[['0483',22],['1190',45]]},
 mountain:{district:'14',rows:358,archive:170,combined:1,unresolved:[['0483',11],['1190',31],['1268',8],['1415',3]]}
};
const oldFile=b=>'assets/village-precincts/2026-council-reporting-68000-'+b+'.json';
const dataFile=b=>'assets/village-elections/2026-council-'+b+'/68000.json';
function auditPrior(read,s,main){
 const ballot=s.ballot,c=spec[ballot];A.ok(c);
 const cid='council:68000:'+c.district,w=read(readProof),p=w.ballots[ballot],old=read(oldFile(ballot));
 const full=read('assets/village-precincts/2026-council-'+ballot+'.json'),stations=new Map(full.stations.filter(x=>x.contestId===cid).map(x=>[x.station,x]));
 const roster=main.candidacies.filter(x=>x.contest_id===cid),ids=roster.map(x=>x.candidacy_id), keys=sorted(ids);
 const towns=new Map(read('assets/village-elections/2026-mayor-regional/68000.json').units.map(x=>[x.townOfficial,x]));
 A.deepEqual([s.countyCode,s.electionDate,s.office,s.mapRenderable,s.coverageScope],['68000','2026-11-28','council',false,'ty790_'+ballot+'_disjoint_from_original_reporting']);
 A.deepEqual(s.acceptance,{researchPR:790,sourceCommit:'817587cd010fc0dd8bd6bdb1496db3de432896e8',sourceEvidence:readProof});
 A.deepEqual([w.schemaVersion,w.fixedHead,w.source.memberSha256,w.source.archiveSha256],[1,s.acceptance.sourceCommit,'953d8d9d2ea1746d47caccff0176093d87a5f7fd26b8231a564dd35d3cc98e54',full.source.sha256]);
 A.deepEqual([stations.size,s.units.length,p.eligibleDisjoint.length,old.units.length,p.townControls,p.held.length,p.previousIdentical.length,towns.size],[1479,c.rows,c.rows,c.archive,13,0,0,13]);
 A.deepEqual(sorted(s.candidates.map(x=>x.id)),keys); for(const r of roster){const i=s.candidates.find(x=>x.id===r.candidacy_id);A.deepEqual([i.candidacyRef,i.contestId,i.number,i.name,i.party,i.gender,i.incumbent,i.officialElected],[r.candidacy_id,cid,r.ballot_number,r.candidate_name,r.party_name,r.gender,r.incumbent_at_election,r.elected_official]);}
 const used=new Set(),groups=new Set(), totals=new Map();
 const add=(town,names,sids,stats,votes)=>{
  const g=key(town,names);A.ok(!groups.has(g));groups.add(g);
  A.deepEqual(sorted(Object.keys(stats)),sorted(K));A.deepEqual(sorted(Object.keys(votes)),keys);
  const t=totals.get(town)??{stats:Object.fromEntries(K.map(k=>[k,0])),votes:Object.fromEntries(ids.map(k=>[k,0]))};
  for(const k of K)t.stats[k]+=stats[k];
  for(const id of ids)t.votes[id]+=votes[id];
  totals.set(town,t); const found=[];
  for(const sid of sids){const record=stations.get(sid);A.ok(record&&record.unitId===null&&record.townOfficial===town&&!used.has(sid));used.add(sid);found.push(record);}
  A.deepEqual(sorted(new Set(found.flatMap(z=>z.originalVillageLabel.split(/[、，,]/).filter(Boolean).map(n=>n.trim().normalize('NFC'))))),sorted(names.map(n=>n.normalize('NFC'))));
  for(const k of K)A.equal(found.reduce((n,z)=>n+z.statistics[k],0),stats[k]);
  for(const id of ids)A.equal(found.reduce((n,z)=>n+z.votes.find(v=>v[0]===id)[2],0),votes[id]);
  return found;
 };
 for(const o of old.units)add(o.townOfficial,o.originalMembers,o.stationEvidence.map(x=>x.station),o.statisticsAfter,o.candidateVotesControlOnly);
 const proof=new Map(p.eligibleDisjoint.map(z=>[key(z.town,z.members),z]));
 A.equal(proof.size,c.rows);
 let combined=0;
 for(const u of s.units){
  const names=u.printedVillageLabels??[u.nameOfficial],z=proof.get(key(u.townOfficial,names)),t=towns.get(u.townOfficial);
  A.ok(z?.nameExact&&z.voteExact&&z.statisticsExact&&!z.oldOverlap&&t);
  A.deepEqual([u.contestId,u.townCode,u.town,u.cecTownId,u.sourceCode,u.boundaryStatus],[cid,t.townCode,t.town,t.cecTownId,null,'missing']);
  A.equal(u.unitType,names.length>1?'combined':'village');
  if(u.unitType==='combined'){combined++;A.deepEqual([u.townOfficial,u.stationIds,sorted(names),u.statistics.valid_votes],['大園區',['0673'],['大海里','竹圍里'],10]);}
  A.deepEqual(sorted(u.stationIds),sorted(Object.keys(z.stationRows)));
  const selected=add(u.townOfficial,names,u.stationIds,u.statistics,Object.fromEntries(u.votes));
  A.deepEqual(u.statistics,z.statistics);A.deepEqual(Object.fromEntries(u.votes),z.candidateVotes);
  A.deepEqual(u.stationEvidence.map(e=>[e.id,e.worksheet,e.workbookRows,e.sourcePR,e.originalWorkbookSha256]),selected.map(e=>[e.station,e.sourceSheet,[e.sourceRow,...e.continuationRows],790,w.source.memberSha256]));
  A.deepEqual(u.sourceRows,selected.map(e=>e.sourceRow));
 }
 A.equal(combined,c.combined);A.equal(groups.size,c.rows+c.archive);
 A.deepEqual(p.unresolvedStations.map(x=>[x.station,x.validVotes]),c.unresolved);
 for(const x of p.unresolvedStations){
  const r=stations.get(x.station);A.ok(r&&r.townOfficial===x.town&&r.statistics.valid_votes===x.validVotes);
  A.ok(!s.units.some(u=>u.stationIds.includes(x.station)));
 }
 const parent=main.contests.find(x=>x.contest_id===cid);let checks=0;A.deepEqual(sorted(totals.keys()),sorted(Object.keys(p.townParents)));
 for(const [town,x] of totals){
  A.deepEqual(x,p.townParents[town]);checks+=K.length+ids.length;
  const formalTown=towns.get(town).town;
  for(const id of ids){const y=main.rows.filter(r=>r.level==='town'&&r.town===formalTown&&r.candidateId===id);A.equal(y.length,1);A.equal(y[0].votes,x.votes[id]);}
 }
 for(const k of K){A.equal([...totals.values()].reduce((n,t)=>n+t.stats[k],0),parent[k]);checks++;}
 for(const x of roster){A.equal([...totals.values()].reduce((n,t)=>n+t.votes[x.candidacy_id],0),x.votes);checks++;}
 return {checks,issues:[],groups:c.rows,archiveOnly:c.archive,unallocatedToLegalVillages:c.unresolved.reduce((n,z)=>n+z[1],0)};
}
function auditBade(read,s,main){const b=require('./council-reporting-taoyuan-bade-47-exact.cjs').check(read,s,main),old=require('./council-reporting-tainan-taoyuan-828-830-direct-audit.cjs').auditDirect(read,b.base,main,auditPrior);return b.checks?{...old,checks:old.checks+b.checks,badeExtensionGroups:47,formalGroups:484,currentArchiveOnlyGroups:45}:old;}
function auditPingzhen(read,s,main){const b=require('./council-reporting-taoyuan-pingzhen-43-exact.cjs').check(read,s,main),old=auditBade(read,b.base,main);return b.checks?{...old,checks:old.checks+b.checks,pingzhenExtensionGroups:43,formalGroups:527,currentArchiveOnlyGroups:2}:old;}
function audit(read,s,main){const prior=require('../history-village-core.js').taoyuan2026IndigenousOfficialCodesPrior(s);if(prior)s=prior;const b=require('./council-reporting-taoyuan-mountain-137-exact.cjs').check(read,s,main),old=auditPingzhen(read,b.base,main);return b.checks?{...old,checks:old.checks+b.checks,mountainExactExtensionGroups:137,formalGroups:516,currentArchiveOnlyGroups:12}:old;}
module.exports={audit,oldFile,dataFile};
