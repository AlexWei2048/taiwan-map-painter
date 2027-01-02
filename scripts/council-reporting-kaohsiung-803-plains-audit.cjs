'use strict';
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const path=require('node:path'),fs=require('node:fs');
const witnessFile='sources/villages/kaohsiung-2026-indigenous-plains/witness.json';
const dataFile='assets/village-elections/2026-council-plains/64000.json';
const oldFile='assets/village-precincts/2026-council-reporting-64000-plains.json';
const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const counts={12:[518,296]};
const normalized=x=>x.normalize('NFC');
const id=(c,t,m)=>JSON.stringify([c,t,[...m].map(normalized).sort()]);
const same=(x,y)=>assert.deepEqual(x,y);
function auditScopedReference(read,s,full=s){
 if(!s.scopedReference)return;
 const f='sources/villages/kaohsiung-2026-indigenous-plains/nlsc-reference-proof.json';
 const r=read(f),p=s.scopedReference,registry=read('assets/village-geography.json'),core=require('../history-village-core.js');
 const convert=require('../assets/opencc.js').Converter({from:'tw',to:'cn'});
 same([r.schemaVersion,r.sourceDate,r.electionDate,r.sourceSha256,r.electionDayLegalBoundary,r.countyOfficialFeatures,r.exceptions.length],
  [1,'2026-11-26','2026-11-28','892e12fb56b081fb5463f5c13a6b67ee48d658250b9b877250a5f809bcd9023d',false,904,0]);
 same([p.version,p.date,p.sha256,p.electionDayLegalBoundary],['nlsc-2026-11-26',r.sourceDate,r.sourceSha256,false]);
 const plan=core.shardGeometrySelection(registry,full);same([plan.status,plan.date,plan.exactElectionDayBoundary],['current_reference',r.sourceDate,false]);
 const list=plan.files.flatMap(read).filter(x=>x.county===s.county),features=new Map(list.map(x=>[x.id,x]));
 assert.equal(features.size,893);
 const proof=new Map(r.checkedUnits.map(x=>[id(x.contestId,x.town,[x.unitLabel]),x.members]));
 same([proof.size,s.units.length,Object.keys(p.unitCodes).length],[518,518,484]);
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
 same([checked.size,map.size],[484,484]);
 if(!s.wholeGroupReference2026)assert.equal(combined.size,0);
 else {
  const proof=read('reports/research-handoffs/20261223-three-city-combined-map/proof.json').groups.filter(q=>q.county===s.countyCode&&q.ballot===s.ballot);
  same([proof.length,combined.size],[34,34]);const used=new Set([...map.values()].map(g=>g.id));
  for(const q of proof){const u=s.units.find(z=>z.id===q.id),f=combined.get(q.id);assert.ok(u&&f&&q.sameVersionGeometrySafe&&u.unitType==='combined'&&f.wholeGroupOnly===true);
   same(f.memberIds,q.codes.map(z=>z[0]));same(u.statistics,q.stats);same(u.votes,q.votes);
   for(const member of f.memberIds){assert.ok(features.has(member)&&!used.has(member));used.add(member);}
  }
 }
}
function auditPrior(read,s,parent,full=s){
 assert.equal(s.year,2026);same([s.electionDate,s.office,s.ballot,s.countyCode,s.mapRenderable,s.coverageScope],['2026-11-28','council','plains','64000',false,'kh803_plains_disjoint_from_original_reporting']);
 same([s.acceptance?.researchPR,s.acceptance?.sourceCommit,s.acceptance?.sourceEvidence],[803,'facf1fb060fdb848ecea84e56e612ff4a3b379ca',witnessFile]);
 const p=read(witnessFile),o=read(oldFile);
 const glyphFile='sources/villages/kaohsiung-2026-indigenous-plains/zuoying0635-proof.json';
 assert.equal(createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',glyphFile))).digest('hex'),'7bb0ec6f13b1a07d890eee04409c2c547199d07058646ee45921973b48ca662b');
 const glyph=read(glyphFile),[plain,mountain]=glyph.evidence;
 same([glyph.scope.electionDate,glyph.scope.ballot,glyph.scope.contestId,glyph.scope.townOfficial,glyph.scope.station,glyph.scope.scopeLabelOfficial,glyph.scope.wholeVillage],
 ['2026-11-28','plains','council:64000:12','左營區','0635','廍後里',true]);
 same([plain.contestId,plain.excelRow,plain.rawLabel,plain.cecScope.ScopeLiName,mountain.contestId,mountain.excelRow,mountain.cecScope.ScopeLiName],
 ['council:64000:12',701,'\ue02d後里','廍後里','council:64000:13',444,'廍後里']);
 same(Object.values(mountain.statistics),[0,0,0,0]);
 same(glyph.officialAnnouncement.explicitBallotTag,'平地/山地原住民');
 same(glyph.officialAnnouncement.neighborhoods,'全里');
 let isolatedGlyphCount=0;

 const rawFile='assets/village-precincts/2026-council-plains.json';
 const rawMeta=read('assets/village-precincts/2026-council-intake.json').files.find(f=>f.ballot==='plains');
 same([rawMeta.file,rawMeta.sha256],[rawFile,'6c06de84723b2dfdbe0f5cf96d6bb34008d7877783da71102759ce5091961617']);
 assert.equal(createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',rawFile))).digest('hex'),rawMeta.sha256);
 const rawRows=read(rawFile).stations.filter(x=>x.countyCode==='64000');
 const ballotRows=new Map(rawRows.map(x=>[x.contestId+'|'+x.station,x]));same([ballotRows.size,rawRows.length],[2089,2089]);
 const townKeys=new Map(read('assets/village-elections/2026-council-regional/64000.json').units.map(x=>[x.townOfficial,[x.town,x.townCode,x.cecTownId]]));
 assert.equal(townKeys.size,38);
 const oldDigest=createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',oldFile))).digest('hex');
 assert.equal(oldDigest,'e89527da4f42fcf03be79564b5f01e6ff0db23ae5341b5b51ddb9c169e21216d');
 same([p.schemaVersion,p.sourceCommit,p.existingReportingFile,p.existingReportingSha256,p.workbookSha256,p.archiveSha256],[1,s.acceptance.sourceCommit,oldFile,oldDigest,'8470e1739da64e77b00e308355d1f55ac88cfa09e67e8e2da9275e17bc70c350','29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d']);
 same([o.countyCode,o.ballot,o.date,o.units.length],['64000','plains','2026-11-28',296]);
 same([s.units.length,p.candidateUnits.length,p.consistency.length],[518,518,1]);
 const aliases=new Map(p.candidateUnits.map(w=>[id(w.contestId,w.town,w.members),w]));assert.equal(aliases.size,518);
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
  if(w.scopedGlyphProof===glyphFile){
   same([u.id,u.unitType,u.contestId,u.townOfficial,u.cecTownId,u.nameOfficial],['2026-11-28:council:64000:12:左營區:廍後里','village','council:64000:12','左營區','030','廍後里']);
   same([u.stationIds,u.sourceRows,proofNames], [['0635'],[701],['\ue02d後里']]);
   same([w.candidateVotes,w.statistics,w.candidateSource.rows],[glyph.linkedVoteAndStats.candidateVotes,glyph.linkedVoteAndStats.statistics,glyph.linkedVoteAndStats.sourceRows]);
   isolatedGlyphCount++;
  }else{
   assert.ok(!w.scopedGlyphProof);
   same([...new Set(proofNames)].sort(),names.map(normalized).sort());
  }
  for(const x of evidence)same([x.sourceRow,...x.continuationRows],w.stations[x.station]);
  for(const [c,v] of Object.entries(w.candidateVotes))assert.equal(evidence.reduce((n,x)=>n+x.votes.find(z=>z[0]===c)?.[2],0),v);
  for(const f of fields)assert.equal(evidence.reduce((n,x)=>n+x.statistics[f],0),w.statistics[f]);
  same(Object.fromEntries(u.votes),w.candidateVotes);same(u.statistics,w.statistics);same(u.candidateSource,w.candidateSource);
  add(u.contestId,u.townOfficial,names,u.stationIds,w.candidateVotes,w.statistics,'new');
 }
 assert.equal(isolatedGlyphCount,1);
 for(const x of o.units)add(x.contestId,x.townOfficial,x.originalMembers,x.stationEvidence.map(e=>e.station),x.candidateVotesControlOnly,x.statisticsAfter,'archive');
 let checks=0;
 const verify=(rows,stats,votes)=>{
  assert.ok(rows.length);
  for(const k of fields){assert.equal(rows.reduce((n,v)=>n+v.stats[k],0),stats[k]);checks++;}
  for(const [k,v] of Object.entries(votes)){assert.equal(rows.reduce((n,x)=>n+x.votes[k],0),v);checks++;}
 };
 for(const [district,size] of Object.entries(counts)){
  const cid='council:64000:'+district,cont=parent.contests.find(x=>x.contest_id===cid);
  assert.ok(cont&&cont.electorate==='plains');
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
 return {checks,issues:[],newGroups:518,archiveOnlyGroups:296,allParentRowsReconciled:true};
}
function auditOld(read,s,parent){return s.acceptance?.directExtensionUnits?require('./council-reporting-kaohsiung-829-direct-audit.cjs').auditDirect(read,s,parent,auditPrior):auditPrior(read,s,parent)}
function audit(read,s,parent){
 const priorCodes=require('../history-village-core.js').kaohsiung2026OfficialCodesPrior(s);if(priorCodes)s=priorCodes;const n=require('./council-reporting-kaohsiung-plains-112-exact.cjs').check(read,s,parent),old=auditOld(read,n.base,parent);return {...old,checks:old.checks+n.checks,newGroups:781,archiveOnlyGroups:33,plains112ExtensionGroups:112};}
module.exports={audit,dataFile,oldFile,witnessFile};

