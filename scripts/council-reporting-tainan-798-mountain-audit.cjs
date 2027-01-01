'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const dataFile='assets/village-elections/2026-council-mountain/67000.json';
const oldFile='assets/village-precincts/2026-council-reporting-67000-mountain-positive-originals.json';
const witnesses='sources/villages/tainan-2026-indigenous-mountain/witness.json';
const rawFile='assets/village-precincts/2026-council-mountain.json';
const cid='council:67000:13',fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const dig=f=>createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',f))).digest('hex');
const K=(t,m)=>JSON.stringify([t,m.map(n=>n.normalize('NFC')).sort()]);
const same=(a,b)=>assert.deepEqual(a,b);
function auditScopedReference(read,s,full=s){
 if(!s.scopedReference)return;
 const f='sources/villages/tainan-2026-indigenous-mountain/nlsc-reference-proof.json';
 const r=read(f),p=s.scopedReference,registry=read('assets/village-geography.json'),core=require('../history-village-core.js');
 const convert=require('../assets/opencc.js').Converter({from:'tw',to:'cn'});
 same([r.schemaVersion,r.nlscDate,r.sourceSha256,r.legalElectionDayBoundary,r.countyOfficialFeatures,r.exceptions.length],
  [1,'2026-11-26','892e12fb56b081fb5463f5c13a6b67ee48d658250b9b877250a5f809bcd9023d',false,650,0]);
 same([p.version,p.date,p.sha256,p.electionDayLegalBoundary],['nlsc-2026-11-26',r.nlscDate,r.sourceSha256,false]);
 const plan=core.shardGeometrySelection(registry,full);same([plan.status,plan.date,plan.exactElectionDayBoundary],['current_reference',r.nlscDate,false]);
 const list=plan.files.flatMap(read).filter(x=>x.county===s.county),features=new Map(list.map(x=>[x.id,x]));
 assert.equal(features.size,650);
 assert.ok(r.units.every(x=>x.contestId===cid));const proof=new Map(r.units.map(x=>[K(x.town,[x.unitLabel]),x.members]));
 same([proof.size,s.units.length,Object.keys(p.unitCodes).length],[463,463,420]);
 const checked=new Set(),map=core.shardReferenceMatches(full,list);
 for(const u of s.units){
  const leg=proof.get(K(u.townOfficial,[u.nameOfficial]));
  const members=u.printedVillageLabels??[u.nameOfficial];
  assert.ok(leg);same(leg.map(x=>x.villageRaw.normalize('NFC')),members.map(x=>x.normalize('NFC')));
  for(const ref of leg){
   assert.equal(ref.townRaw,u.townOfficial);
   assert.ok(Number.isInteger(ref.fid)&&ref.fid>=0);
   assert.match(ref.sha256GeometryWkb,/^[0-9a-f]{64}$/);
  }
  if(u.unitType==='combined'){assert.ok(!Object.hasOwn(p.unitCodes,u.id)&&!map.has(u.id));continue;}
  assert.equal(leg.length,1);const [v]=leg;const geom=features.get(v.code);
  assert.ok(geom&&!checked.has(v.code));checked.add(v.code);
  same([geom.county,geom.town,geom.name.normalize('NFC')],[u.county,u.town,convert(v.villageRaw).normalize('NFC')]);
  same(p.unitCodes[u.id],[v.code,geom.name]);same(map.get(u.id),geom);
 }
 const combined=core.shardCombinedReferences(full,list);
 same([checked.size,map.size],[420,full.units.length-s.units.length+420]);
 if(!s.wholeGroupReference2026)assert.equal(combined.size,0);
 else {
  const proof=read('reports/research-handoffs/20261223-three-city-combined-map/proof.json').groups.filter(q=>q.county===s.countyCode&&q.ballot===s.ballot);
  same([proof.length,combined.size],[43,43]);const used=new Set([...map.values()].map(g=>g.id));
  for(const q of proof){const u=s.units.find(z=>z.id===q.id),f=combined.get(q.id);assert.ok(u&&f&&q.sameVersionGeometrySafe&&u.unitType==='combined'&&f.wholeGroupOnly===true);
   same(f.memberIds,q.codes.map(z=>z[0]));same(u.statistics,q.stats);same(u.votes,q.votes);
   for(const member of f.memberIds){assert.ok(features.has(member)&&!used.has(member));used.add(member);}
  }
 }
}
function auditPrior(read,s,parent,full=s){
 same([s.year,s.electionDate,s.office,s.ballot,s.countyCode,s.mapRenderable,s.coverageScope],[2026,'2026-11-28','council','mountain','67000',false,'tn798_mountain_disjoint_from_original_reporting']);
 const sha='e08697edf977cb6fadb77389332c78cff54d39b0d5a4b3dda2fa3cd29d559047';
 const p=read(witnesses),pkg=read(oldFile),raw=read(rawFile);
 same([p.schemaVersion,p.workbookSha256,p.existingReportingFile,p.existingReportingSha256,p.sourceCommit],[1,sha,oldFile,'2edae87a398cc65e0d193d96c3169b0d718840fa77a95a6de7e7e166ad80da5c','8e4fd2c9492234c616ea66a7ebbeb5b1f9bc1492']);
 same([dig(rawFile),dig(oldFile)],['5ab47a149f6decce821b3f51e5b78c321ade79006cb49add9f72550bb80143a7',p.existingReportingSha256]);
 same([s.acceptance?.researchPR,s.acceptance?.sourceCommit,s.acceptance?.sourceEvidence],[798,p.sourceCommit,witnesses]);
 same([pkg.units.length,s.units.length,p.candidateUnits.length,p.existingOverlaps.length,p.withheldPositive.length],[125,463,463,5,12]);
 assert.equal(p.withheldPositive.reduce((n,x)=>n+x.sourceValidVotes,0),37);
 const stations=new Map(raw.stations.filter(r=>r.contestId===cid).map(r=>[r.station,r]));assert.equal(stations.size,1563);
 const candidates=parent.candidacies.filter(r=>r.contest_id===cid);assert.equal(candidates.length,2);
 for(const c of candidates){
  const u=s.candidates.find(x=>x.id===c.candidacy_id);
  same([u.candidacyRef,u.contestId,u.number,u.name,u.party,u.gender,u.incumbent,u.officialElected],[c.candidacy_id,cid,c.ballot_number,c.candidate_name,c.party_name,c.gender,c.incumbent_at_election,c.elected_official]);
 }
 const towns=new Map(read('assets/village-elections/2026-mayor-regional/67000.json').units.map(u=>[u.townOfficial,[u.town,u.townCode,u.cecTownId]]));
 const active=new Set(),townStats=new Map(),sourceGroups=new Set();
 const claims=new Set(),byOld=new Map(pkg.units.map(r=>[K(r.townOfficial,r.originalMembers),r])),wps=new Map(p.candidateUnits.map(r=>[K(r.town,r.members),r]));
 same([towns.size,byOld.size,wps.size],[37,125,463]);
 const cum=(t,ss,votes,stat)=>{
  const x=townStats.get(t)??{votes:Object.fromEntries(candidates.map(c=>[c.candidacy_id,0])),stats:Object.fromEntries(fields.map(k=>[k,0]))};
  for(const sid of ss){assert.ok(!active.has(sid));active.add(sid);}
  for(const k of Object.keys(x.votes))x.votes[k]+=votes[k];for(const k of fields)x.stats[k]+=stat[k];townStats.set(t,x);
 };
 for(const o of pkg.units){
  const k=K(o.townOfficial,o.originalMembers),st=o.stationEvidence.map(z=>z.station);
  assert.ok(o.contestId===cid&&!sourceGroups.has(k));sourceGroups.add(k);
  cum(o.townOfficial,st,o.candidateVotesControlOnly,o.statisticsAfter);
 }
 const special=pkg.units.filter(x=>x.stationEvidence.some(e=>e.station==='0423'));
 assert.equal(special.length,1);same([special[0].townOfficial,special[0].originalMembers,special[0].statisticsAfter.valid_votes,special[0].unitId,special[0].mappingNotProposed],['麻豆區',['中興里'],3,null,true]);
 // This archive stores the printed label; it does not legally allocate those votes to that village.
 for(const w of p.existingOverlaps){
  const o=byOld.get(K(w.town,w.members)),st=o?.stationEvidence.map(x=>x.station);
  assert.ok(o&&w.votesEqual&&w.statsEqual&&w.stations.every(s=>st.includes(s)));
  same(st.slice().sort(),w.priorStations.slice().sort());
  const additional=st.filter(s=>!w.stations.includes(s));
  assert.ok(additional.every(s=>fields.every(k=>stations.get(s).statistics[k]===0)&&stations.get(s).votes.every(z=>z[2]===0)));
  const published=st.map(s=>stations.get(s)),previous=w.stations.map(s=>stations.get(s));
  for(const k of fields)assert.equal(previous.reduce((n,x)=>n+x.statistics[k],0),o.statisticsAfter[k]);
  for(const k of Object.keys(o.candidateVotesControlOnly))assert.equal(previous.reduce((n,x)=>n+x.votes.find(v=>v[0]===k)?.[2],0),o.candidateVotesControlOnly[k]);
  assert.ok(published.every(x=>x&&x.townOfficial===w.town));

 }
 for(const u of s.units){
  const names=u.printedVillageLabels??[u.nameOfficial],k=K(u.townOfficial,names),w=wps.get(k);
  assert.ok(u.contestId===cid&&u.sourceCode===null&&u.boundaryStatus==='missing'&&w&&!sourceGroups.has(k));
  same([u.town,u.townCode,u.cecTownId],towns.get(u.townOfficial));
  same(u.unitType,names.length===1?'village':'combined');
  assert.ok(!u.stationIds.includes('0423'));
  same(u.stationIds.slice().sort(),Object.keys(w.stationRows).sort());
  same(u.sourceRows,u.stationIds.map(s=>w.stationRows[s][0]));
  same(u.stationEvidence.map(e=>[e.id,e.sourcePR,e.originalWorkbookSha256,e.workbookRows]),u.stationIds.map(s=>[s,798,sha,w.stationRows[s]]));
  sourceGroups.add(k);
  const evidence=u.stationIds.map(s=>stations.get(s));
  assert.ok(evidence.every(x=>x&&x.unitId===null&&x.townOfficial===u.townOfficial));
  const labels=[...new Set(evidence.flatMap(r=>r.originalVillageLabel.split(/[、，,]/)).filter(Boolean).map(t=>t.trim().normalize('NFC')))].sort();
  same(labels,names.map(t=>t.normalize('NFC')).sort());
  for(const st of evidence)same([st.sourceRow,...st.continuationRows],w.stationRows[st.station]);
  for(const [v,n] of u.votes)assert.equal(evidence.reduce((sum,r)=>sum+r.votes.find(x=>x[0]===v)?.[2],0),n);
  for(const k of fields)assert.equal(evidence.reduce((sum,r)=>sum+r.statistics[k],0),u.statistics[k]);
  same(Object.fromEntries(u.votes),w.candidateVotes);same(u.statistics,w.statistics);cum(u.townOfficial,u.stationIds,w.candidateVotes,w.statistics);
 }
 assert.equal(sourceGroups.size,588);same([...townStats.keys()].sort(),p.townSubtotals.map(x=>x.town).sort());
 const tot=Object.fromEntries(fields.map(k=>[k,0])),cv=Object.fromEntries(candidates.map(c=>[c.candidacy_id,0]));let checks=0;
 for(const t of p.townSubtotals){
  const z=townStats.get(t.town);same(z.stats,t.stats);same(z.votes,t.candidateVotes);checks+=6;
  for(const k of fields)tot[k]+=z.stats[k];for(const k of Object.keys(cv))cv[k]+=z.votes[k];
 }
 const district=parent.contests.find(c=>c.contest_id===cid);assert.ok(district&&district.electorate==='mountain');
 for(const k of fields){assert.equal(tot[k],district[k]);checks++;}
 for(const c of candidates){assert.equal(cv[c.candidacy_id],c.votes);checks++;}
 auditScopedReference(read,s,full);
 return {checks,issues:[],newGroups:463,archiveOnlyGroups:125,unallocatedToLegalVillages:37};
}
function auditOld(read,s,parent){return require('./council-reporting-tainan-taoyuan-828-830-direct-audit.cjs').auditDirect(read,s,parent,auditPrior);}
function audit(read,s,parent){const prior=require('../history-village-core.js').tainan2026OfficialCodesPrior(s);return require('./council-reporting-tainan-20261225-eight-exact.cjs').auditEight(read,prior??s,parent,auditOld);}
module.exports={audit,dataFile,oldFile,witnesses};

