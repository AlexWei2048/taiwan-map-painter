'use strict';
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const path=require('node:path'),fs=require('node:fs');
const witnessFile='sources/villages/kaohsiung-2026-indigenous-mountain/witness.json';
const dataFile='assets/village-elections/2026-council-mountain/64000.json';
const oldFile='assets/village-precincts/2026-council-reporting-64000-mountain-expanded.json';
const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const counts={13:[128,148],14:[142,64],15:[250,82]};
const normalized=x=>x.normalize('NFC');
const id=(c,t,m)=>JSON.stringify([c,t,[...m].map(normalized).sort()]);
const same=(x,y)=>assert.deepEqual(x,y);
function auditScopedReference(read,s,full=s){
 if(!s.scopedReference)return;
 const f='sources/villages/kaohsiung-2026-indigenous-mountain/nlsc-reference-proof.json';
 const r=read(f),p=s.scopedReference,registry=read('assets/village-geography.json'),core=require('../history-village-core.js');
 const convert=require('../assets/opencc.js').Converter({from:'tw',to:'cn'});
 same([r.schemaVersion,r.date,r.electionDate,r.sha256,r.electionDayLegalBoundary,r.currentReferenceOnly,r.totalCountyGeometries,r.exceptions.length],
  [1,'2026-11-26','2026-11-28','892e12fb56b081fb5463f5c13a6b67ee48d658250b9b877250a5f809bcd9023d',false,true,904,0]);
 same([p.version,p.date,p.sha256,p.electionDayLegalBoundary],['nlsc-2026-11-26',r.date,r.sha256,false]);
 const plan=core.shardGeometrySelection(registry,full);same([plan.status,plan.date,plan.exactElectionDayBoundary],['current_reference',r.date,false]);
 const list=plan.files.flatMap(read).filter(x=>x.county===s.county),features=new Map(list.map(x=>[x.id,x]));
 assert.equal(features.size,893);
 const proof=new Map(r.scopeUnits.map(x=>[id(x.contestId,x.town,[x.unitLabel]),x.members]));
 same([proof.size,s.units.length,Object.keys(p.unitCodes).length],[520,520,480]);
 const checked=new Set(),map=new Map([...core.shardReferenceMatches(full,list)].filter(([id])=>s.units.some(u=>u.id===id)));
 for(const u of s.units){
  const leg=proof.get(id(u.contestId,u.townOfficial,[u.nameOfficial]));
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
 same([checked.size,map.size],[480,480]);
 if(!s.wholeGroupReference2026)assert.equal(combined.size,0);
 else {
  const proof=read('reports/research-handoffs/20261223-three-city-combined-map/proof.json').groups.filter(q=>q.county===s.countyCode&&q.ballot===s.ballot);
  same([proof.length,combined.size],[40,40]);const used=new Set([...map.values()].map(g=>g.id));
  for(const q of proof){const u=s.units.find(z=>z.id===q.id),f=combined.get(q.id);assert.ok(u&&f&&q.sameVersionGeometrySafe&&u.unitType==='combined'&&f.wholeGroupOnly===true);
   same(f.memberIds,q.codes.map(z=>z[0]));same(u.statistics,q.stats);same(u.votes,q.votes);
   for(const member of f.memberIds){assert.ok(features.has(member)&&!used.has(member));used.add(member);}
  }
 }
}
function auditPrior(read,s,parent,full=s){
 assert.equal(s.year,2026);same([s.electionDate,s.office,s.ballot,s.countyCode,s.mapRenderable,s.coverageScope],['2026-11-28','council','mountain','64000',false,'kh803_mountain_disjoint_from_original_reporting']);
 same([s.acceptance?.researchPR,s.acceptance?.sourceCommit,s.acceptance?.sourceEvidence],[803,'facf1fb060fdb848ecea84e56e612ff4a3b379ca',witnessFile]);
 const p=read(witnessFile),o=read(oldFile);
 const rawFile='assets/village-precincts/2026-council-mountain.json';
 const rawMeta=read('assets/village-precincts/2026-council-intake.json').files.find(f=>f.ballot==='mountain');
 same([rawMeta.file,rawMeta.sha256],[rawFile,'5ab47a149f6decce821b3f51e5b78c321ade79006cb49add9f72550bb80143a7']);
 assert.equal(createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',rawFile))).digest('hex'),rawMeta.sha256);
 const rawRows=read(rawFile).stations.filter(x=>x.countyCode==='64000');
 const ballotRows=new Map(rawRows.map(x=>[x.contestId+'|'+x.station,x]));same([ballotRows.size,rawRows.length],[2089,2089]);
 const townKeys=new Map(read('assets/village-elections/2026-council-regional/64000.json').units.map(x=>[x.townOfficial,[x.town,x.townCode,x.cecTownId]]));
 assert.equal(townKeys.size,38);
 const oldDigest=createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',oldFile))).digest('hex');
 assert.equal(oldDigest,'e234f871d2bf97ed6aca6aa0be658fe747025d4337b7da89c9663f1ea0fc7079');
 same([p.schemaVersion,p.sourceCommit,p.existingReportingFile,p.existingReportingSha256,p.workbookSha256,p.archiveSha256],[1,s.acceptance.sourceCommit,oldFile,oldDigest,'8470e1739da64e77b00e308355d1f55ac88cfa09e67e8e2da9275e17bc70c350','29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d']);
 same([o.countyCode,o.ballot,o.date,o.units.length],['64000','mountain','2026-11-28',294]);
 same([s.units.length,p.candidateUnits.length,p.consistency.length],[520,520,3]);
 const aliases=new Map(p.candidateUnits.map(w=>[id(w.contestId,w.town,w.members),w]));assert.equal(aliases.size,520);
 const records=new Map(), members=new Set(), stations=new Set(), ids=new Set(), newK=new Set();
 function add(cid,town,names,st,votes,stats,src){
  const scope=id(cid,town,names); assert.ok(!records.has(scope)&&names.length&&st.length&&Object.hasOwn(counts,cid.slice(-2)));
  const k=(i)=>JSON.stringify([cid,i]);
  for(const x of names){const a=k([town,normalized(x)]);assert.ok(!members.has(a));members.add(a);}
  for(const x of st){const a=k(x);assert.match(x,/^\d{4}$/);assert.ok(!stations.has(a));stations.add(a);}
  const cs=parent.candidacies.filter(x=>x.contest_id===cid);
  same(Object.keys(votes).sort(),cs.map(x=>x.candidacy_id).sort());
  assert.ok([...Object.values(votes),...fields.map(x=>stats[x])].every(n=>Number.isSafeInteger(n)&&n>=0));
  assert.equal(Object.values(votes).reduce((x,y)=>x+y,0),stats.valid_votes);
  assert.equal(stats.valid_votes+stats.invalid_votes,stats.ballots_cast);
  assert.ok(stats.ballots_cast<=stats.registered_voters);
  records.set(scope,{cid,town,votes,stats,src});
 }
 for(const u of s.units){
  const names=u.printedVillageLabels??[u.nameOfficial],k=id(u.contestId,u.townOfficial,names),w=aliases.get(k);
  assert.ok(w&&!newK.has(k)&&!ids.has(u.id));newK.add(k);ids.add(u.id);
  same(u.unitType,names.length===1?'village':'combined');
  same(u.sourceGrain,'explicit_station_village_mapping');
  same([u.sourceCode,u.boundaryStatus], [null,'missing']);
  same([u.town,u.townCode,u.cecTownId],townKeys.get(u.townOfficial));
  same(u.stationIds.slice().sort(),Object.keys(w.stations).sort());
  same(u.sourceRows,u.stationIds.map(st=>w.stations[st][0]));
  same(u.stationEvidence.map(e=>[e.id,e.sourcePR,e.originalWorkbookSha256,e.workbookRows]),u.stationIds.map(st=>[st,803,p.workbookSha256,w.stations[st]]));
  const evidence=u.stationIds.map(x=>ballotRows.get(u.contestId+'|'+x));
  assert.ok(evidence.every(x=>x&&x.unitId===null&&x.townOfficial===u.townOfficial));
  const proofNames=evidence.flatMap(x=>x.originalVillageLabel.split(/[、，,]/)).filter(Boolean).map(normalized);
  same([...new Set(proofNames)].sort(),names.map(normalized).sort());
  for(const x of evidence)same([x.sourceRow,...x.continuationRows],w.stations[x.station]);
  for(const [c,v] of Object.entries(w.candidateVotes))assert.equal(evidence.reduce((n,x)=>n+x.votes.find(z=>z[0]===c)?.[2],0),v);
  for(const f of fields)assert.equal(evidence.reduce((n,x)=>n+x.statistics[f],0),w.statistics[f]);
  same(Object.fromEntries(u.votes),w.candidateVotes);same(u.statistics,w.statistics);same(u.candidateSource,w.candidateSource);
  add(u.contestId,u.townOfficial,names,u.stationIds,w.candidateVotes,w.statistics,'new');
 }
 for(const x of o.units)add(x.contestId,x.townOfficial,x.originalMembers,x.stationEvidence.map(e=>e.station),x.candidateVotesControlOnly,x.statisticsAfter,'archive');
 let checks=0;
 const verify=(rows,stats,votes)=>{
  assert.ok(rows.length);
  for(const k of fields){assert.equal(rows.reduce((n,v)=>n+v.stats[k],0),stats[k]);checks++;}
  for(const [k,v] of Object.entries(votes)){assert.equal(rows.reduce((n,x)=>n+x.votes[k],0),v);checks++;}
 };
 for(const [district,size] of Object.entries(counts)){
  const cid='council:64000:'+district,cont=parent.contests.find(x=>x.contest_id===cid);
  assert.ok(cont&&cont.electorate==='mountain');
  const rec=[...records.values()].filter(x=>x.cid===cid),towns=p.consistency.find(x=>x.contestId===cid).townSubtotals;
  const cs=parent.candidacies.filter(x=>x.contest_id===cid);
  same([rec.filter(x=>x.src==='new').length,rec.filter(x=>x.src==='archive').length],size);
  same([...new Set(rec.map(x=>x.town))].sort(),towns.map(t=>t.town).sort());
  verify(rec,cont,Object.fromEntries(cs.map(c=>[c.candidacy_id,c.votes])));
  for(const row of towns)verify(rec.filter(x=>x.town===row.town),row.stats,row.candidateVotes);
  for(const c of cs){
   const k=s.candidates.find(x=>x.id===c.candidacy_id);
   assert.ok(k&&k.contestId===cid&&k.candidacyRef===c.candidacy_id&&k.number===c.ballot_number&&k.name===c.candidate_name&&k.gender===c.gender&&k.party===c.party_name&&k.officialElected===c.elected_official&&k.incumbent===c.incumbent_at_election);
  }
 }
 auditScopedReference(read,s,full);
 return {checks,issues:[],newGroups:520,archiveOnlyGroups:294,allParentRowsReconciled:true};
}
function auditOld(read,s,parent){return s.acceptance?.directExtensionUnits?require('./council-reporting-kaohsiung-829-direct-audit.cjs').auditDirect(read,s,parent,auditPrior):auditPrior(read,s,parent)}

// #862 is a separately proven November whole-village amendment; the old 161
// acceptance is never widened. Reverse exactly this one unit for every old audit.
const id862="2026-11-28:council:64000:13:三民區:同德里", source862="20261228-kaohsiung-862-tongde",proof862='reports/research-handoffs/20261228-kaohsiung-862-tongde/proof.json';
const move862='sources/history-expansion/research/2026-kaohsiung-indigenous-november-precinct-amendment/move-review.json';
const tail862=' 同德里依据11月全里辖所修正及最终选举人数、当届原票完整两所核对；1205原列真零，1211安生不移票；原档保留，父层不增。';
const hash862=(f)=>createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',f))).digest('hex');
function prior862(s){
 const priorCodes=require('../history-village-core.js').kaohsiung2026OfficialCodesPrior(s);if(priorCodes)s=priorCodes;
 const acceptance={...s.acceptance},rows={...s.councilWorkbook2026.rows},verification={...s.verification};
 delete acceptance.mountain862Extension;delete rows[id862];
 assert.ok(verification.decision.endsWith(tail862));verification.decision=verification.decision.slice(0,-tail862.length);
 const base={...s,units:s.units.filter(u=>u.id!==id862),acceptance,verification,councilWorkbook2026:{...s.councilWorkbook2026,rows}};
 delete base.mountain862Reference;return base;
}
function check862(read,s,parent){
 const priorCodes=require('../history-village-core.js').kaohsiung2026OfficialCodesPrior(s);if(priorCodes)s=priorCodes;
 let checks=0;const eq=(x,y)=>{same(x,y);checks++},ok=x=>{assert.ok(x);checks++};
 eq([s.year,s.electionDate,s.nature,s.office,s.ballot,s.countyCode,s.mapRenderable,s.coverageScope],[2026,'2026-11-28','regular','council','mountain','64000',false,'kh803_mountain_disjoint_from_original_reporting']);
 eq(hash862(proof862),'be0df7d7a8ed046a2472784dbd401711e54be3cc9f190e6920af38d92150cdb7');
 eq(hash862(move862),'e174516250230158211009a120dde4afb3947236f45b9e1420286458a00ffb02');
 const p=read(proof862),mv=read(move862),u=s.units.filter(x=>x.id===id862),base=prior862(s);
 eq([p.researchPR,p.researchHead,p.unit.id,s.units.length,base.units.length,u.length],[862,'05d58b276b44d9c6da9c2253dbefb78265dcae55',id862,788,787,1]);
 eq(s.units,[...base.units,u[0]]);eq(s.units.filter(x=>x.sourceId===source862),u);eq(u[0],p.unit);
 eq(s.acceptance.mountain862Extension,{sourceId:source862,units:1,evidence:proof862});
 eq(s.mountain862Reference,{kind:'nlsc-2026-11-26-kaohsiung-mountain-862-amendment-single',version:'nlsc-2026-11-26',date:'2026-11-26',sha256:'892e12fb56b081fb5463f5c13a6b67ee48d658250b9b877250a5f809bcd9023d',electionDayLegalBoundary:false,unitCodes:{[id862]:['64000050052','同德里']}});
 eq(s.councilWorkbook2026.rows[id862],[725,726]);
 eq([u[0].unitType,u[0].sourceCode,u[0].boundaryStatus,u[0].comparability],['village',null,'missing','unverified']);
 const notice=mv.items.filter(x=>x.ballot==='mountain'&&x.officialTown==='三民區'&&x.officialVillage==='同德里');eq(notice.length,1);
 eq([notice[0].endpoints,notice[0].noticeScope,notice[0].noticePagesAfter,notice[0].octoberOriginal[0].xmlRow],[{after:'mountain:1204',before:'mountain:1211'},'全里',[11,12],1298]);
 eq([p.sources.amendment.sha256,p.sources.october.sha256,p.sources.finalElectorate.sha256,p.sources.officialArchive.sha256,p.sources.officialArchive.memberSha256],[mv.verifiedSourceFiles['nov.pdf'].sha256,mv.verifiedSourceFiles['oct.ods'].sha256,mv.verifiedSourceFiles['f022cf17-e582-4fa1-9a5b-cc9cd3ce6407.ods'].sha256,'29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d','8470e1739da64e77b00e308355d1f55ac88cfa09e67e8e2da9275e17bc70c350']);
 const rawFile='assets/village-precincts/2026-council-mountain.json';
 eq(hash862(rawFile),'5ab47a149f6decce821b3f51e5b78c321ade79006cb49add9f72550bb80143a7');
 eq(hash862(oldFile),'e234f871d2bf97ed6aca6aa0be658fe747025d4337b7da89c9663f1ea0fc7079');
 const raw=read(rawFile).stations.filter(r=>r.countyCode==='64000'&&r.contestId==='council:64000:13'), arc=read(oldFile).units,archive=arc.filter(r=>r.contestId===u[0].contestId&&r.townOfficial==='三民區'&&JSON.stringify(r.originalMembers)==='["同德里"]');
 eq([raw.length,arc.length,archive.length],[736,294,1]);eq(archive[0],p.archive.row);
 const stat=x=>fields.map(k=>x[k]), voteids=['council:64000:13:002','council:64000:13:001'], votes=x=>voteids.map(id=>x.votes.find(v=>v[0]===id)[2]);
 const rawmap=new Map(raw.map(r=>[r.station,r]));eq(rawmap.size,736);
 for(const z of p.replayedRows){const r=rawmap.get(z.station);eq([r.townOfficial,r.unitId,r.originalVillageLabel,r.sourceRow,r.sourceSheet],['三民區',null,z.label,z.row,'第13選舉區']);eq(stat(r.statistics),stat(z));eq(votes(r),z.ballot);}
 eq([u[0].stationIds,u[0].sourceRows,stat(u[0].statistics),Object.fromEntries(u[0].votes)],[['1204','1205'],[725,726],stat(archive[0].statisticsAfter),archive[0].candidateVotesControlOnly]);
 eq(u[0].stationIds,archive[0].stationEvidence.map(e=>e.station));
 ok(base.units.every(x=>x.contestId!==u[0].contestId||!x.stationIds.some(z=>['1204','1205','1211'].includes(z))));
 const sum=(a,fn)=>a.reduce((r,x)=>r.map((v,i)=>v+fn(x)[i]),[0,0,0,0]),sumVote=(a,fn)=>a.reduce((r,x)=>r.map((v,i)=>v+fn(x)[i]),[0,0]);
 const c=parent.contests.filter(c=>c.contest_id===u[0].contestId);eq(c.length,1);eq(stat(c[0]),p.parentTotals.district13.statistics);eq(sum(raw,x=>stat(x.statistics)),stat(c[0]));
 const candidates=voteids.map(id=>parent.candidacies.find(c=>c.candidacy_id===id));eq(candidates.map(x=>x.ballot_number),['1','2']);eq(candidates.map(x=>x.votes),p.parentTotals.district13.ballot);eq(sumVote(raw,votes),p.parentTotals.district13.ballot);
 const townRaw=raw.filter(r=>r.townOfficial==='三民區');eq(townRaw.length,231);eq(sum(townRaw,x=>stat(x.statistics)),[783,410,397,13]);eq(sumVote(townRaw,votes),[181,216]);
 const town=s.units.filter(x=>x.contestId===u[0].contestId&&x.townOfficial==='三民區'),oldtown=base.units.filter(x=>x.contestId===u[0].contestId&&x.townOfficial==='三民區'),townArchive=arc.filter(x=>x.contestId===u[0].contestId&&x.townOfficial==='三民區');
 const remaining=xs=>{const used=new Set(xs.flatMap(x=>x.stationIds));return townArchive.filter(x=>!x.stationEvidence.every(e=>used.has(e.station)));};
 const priorRem=remaining(oldtown),rem=remaining(town);eq([oldtown.length,town.length,townArchive.length,priorRem.length,rem.length],[73,74,81,8,7]);
 eq(priorRem.filter(x=>x!==archive[0]),rem);eq(sum(oldtown,x=>stat(x.statistics)),[762,396,383,13]);eq(sum(town,x=>stat(x.statistics)),[766,399,386,13]);
 eq(sum(rem,x=>stat(x.statisticsAfter)),[17,11,11,0]);eq(sum(town,x=>stat(x.statistics)).map((x,i)=>x+sum(rem,z=>stat(z.statisticsAfter))[i]),sum(townRaw,x=>stat(x.statistics)));
 eq(sumVote(town,x=>voteids.map(id=>Object.fromEntries(x.votes)[id])).map((x,i)=>x+sumVote(rem,z=>voteids.map(id=>z.candidateVotesControlOnly[id]))[i]),sumVote(townRaw,votes));
 const allRemaining=xs=>{const used=new Set(xs.flatMap(x=>x.stationIds.map(z=>x.contestId+'|'+z)));return arc.filter(x=>!x.stationEvidence.every(e=>used.has(x.contestId+'|'+e.station)));};
 eq([allRemaining(base.units).length,allRemaining(s.units).length],[27,26]);eq(allRemaining(base.units).filter(x=>x!==archive[0]),allRemaining(s.units));
 const mayor=read('assets/village-elections/2026-mayor-regional/64000.json').units.filter(x=>x.townOfficial==='三民區'&&x.nameOfficial==='同德里');eq(mayor.length,1);eq([mayor[0].cecTownId,mayor[0].cecVillageId,mayor[0].referenceMapId,mayor[0].stationIds],[u[0].cecTownId,u[0].cecVillageId,u[0].referenceMapId,u[0].stationIds]);
 const geom=read(p.geometry.path),core=require('../history-village-core.js');eq(hash862(p.geometry.path),'634ca1555e37688bfc56ae28feae18545462a96afa5815b3c3c6e4b272acd638');eq(core.validate(s),[]);
 const oldMap=core.shardReferenceMatches(base,geom),newMap=core.shardReferenceMatches(s,geom),oldGroup=core.shardCombinedReferences(base,geom),newGroup=core.shardCombinedReferences(s,geom);
 eq([oldMap.size,newMap.size,oldGroup.size,newGroup.size],[747,748,40,40]);eq([...newMap].filter(([id])=>id!==id862),[...oldMap]);eq(newGroup,oldGroup);
 eq([newMap.get(id862).id,newMap.get(id862).canonicalSource,newMap.get(id862).name],['64000050052','nlsc-2026-11-26-unsimplified','同德里']);eq(p.geometry.electionDayLegalBoundary,false);
 return {base,checks};
}
function audit161(read,s,parent){const n=require('./council-reporting-kaohsiung-mountain-161-exact.cjs').check(read,s,parent),old=auditOld(read,n.base,parent);return {...old,checks:old.checks+n.checks,newGroups:787,archiveOnlyGroups:27,mountain161ExtensionGroups:161};}
function audit(read,s,parent){
 const priorCodes=require('../history-village-core.js').kaohsiung2026OfficialCodesPrior(s);if(priorCodes)s=priorCodes;if(s.mountain862Reference||s.acceptance?.mountain862Extension||s.units.some(x=>x.id===id862||x.sourceId===source862)){const n=check862(read,s,parent),old=audit161(read,n.base,parent);return {...old,checks:old.checks+n.checks,newGroups:788,archiveOnlyGroups:26,mountain862ExtensionGroups:1};}return audit161(read,s,parent);}
module.exports={audit,prior862,check862,dataFile,oldFile,witnessFile};

