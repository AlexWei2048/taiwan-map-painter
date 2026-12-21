'use strict';
// Original printed reporting units are NOT legal village assignments or full village shards.
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..');
const FILE='assets/village-precincts/2026-council-reporting-intake.json';
const FIELDS=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const CODES=['10007','64000','67000','68000'],BALLOTS=['plains','mountain'];
const DATE='2026-11-28',ZIP='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d';
const EXPECTED={'10007:plains':243,'10007:mountain':165,'64000:plains':296,'64000:mountain':293,'67000:plains':109,'67000:mountain':118,'68000:plains':99,'68000:mountain':170};
const RESOLVED={'10007:plains':5,'10007:mountain':1,'68000:plains':1,'68000:mountain':1};
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT,p))).digest('hex');
const names=s=>s.replace(/^、+|、+$/g,'').split(/[、，,]/).sort();
const groupKey=(cid,t,m)=>JSON.stringify([cid,t,[...m].sort()]);
const add=(m,k,n)=>m.set(k,(m.get(k)||0)+n);
function audit(read){
 const manifest=read(FILE),base=read('assets/village-elections/manifest.json'),precinct=read('assets/village-precincts/2026-council-intake.json');
 assert.equal(manifest.date,DATE);assert.equal(manifest.office,'council');assert.equal(manifest.sourceArchive.sha256,ZIP);
 assert.equal(manifest.grain,'original_printed_reporting_unit_not_legal_village_mapping');
 assert.equal(manifest.acceptance.artifact,16716335171);assert.equal(manifest.acceptance.run,49208911718);
 assert.equal(manifest.acceptance.artifactSha256,'00b766d8034806ee84d1868e2971d3b0abac66d427fb739feb3c382b64c24e56');
 const k=manifest.kaohsiungAcceptance;assert.equal(k.pr,914);assert.equal(k.run,49210665670);assert.equal(k.artifact,16716337759);assert.equal(k.artifactSha256,'ec76bb7eacb224be68391c84bd59002b67abcf8d9a611919e741495f6f8fc7ac');assert.equal(k.candidateSha256,'c620f3d0e4a0f69509e4bd181b9d3971dfadfc076fc67c380f1c6ef7675aa52e');assert.equal(manifest.excludedKaohsiungReportingGroups,221);
 assert.equal(precinct.sourceArchive.sha256,ZIP);assert.equal(manifest.newVillageVoteCells,0);assert.equal(manifest.newLegalMappings,0);assert.equal(manifest.newExactBoundaries,0);
 const raw=new Map(),scopes=new Map(),seenGroups=new Set(),seenStations=new Set(),output={};
 for(const b of BALLOTS){
  const ds=base.datasets.find(d=>d.id==='2026-council-'+b);assert.ok(ds);
  const overlaps=ds.counties.filter(c=>CODES.includes(c.code));
  for(const c of overlaps){
   if(b==='mountain'&&c.code==='64000'){
    const spec=require('./council-reporting-kaohsiung-803-mountain-audit.cjs');
    assert.equal(c.file,spec.dataFile);
    spec.audit(read,read(c.file),read('assets/history-2026.json'));
    continue;
   }
   if(b==='plains'&&c.code==='64000'){
    const spec=require('./council-reporting-kaohsiung-803-plains-audit.cjs');
    assert.equal(c.file,spec.dataFile);
    spec.audit(read,read(c.file),read('assets/history-2026.json'));
    continue;
   }
   if(b==='mountain'&&c.code==='67000'){
    const spec=require('./council-reporting-tainan-798-mountain-audit.cjs');
    assert.equal(c.file,spec.dataFile);
    spec.audit(read,read(c.file),read('assets/history-2026.json'));
    continue;
   }
   if(c.code==='68000'){
    const spec=require('./council-reporting-taoyuan-790-audit.cjs');
    assert.equal(c.file,spec.dataFile(b));
    spec.audit(read,read(c.file),read('assets/history-2026.json'));
    continue;
   }
   if(c.code==='10007'){
    const spec=require('./council-reporting-changhua-783-intake-audit.cjs');
    assert.equal(c.file,spec.dataFile(b));
    spec.audit(read,read(c.file),read('assets/history-2026.json'));
    continue;
   }
   assert.equal(b,'plains','formal village shard added; review overlaps first');
   assert.equal(c.code,'67000','formal village shard added; review overlaps first');
   require('./council-reporting-tainan-plains-table-intake-audit.cjs').audit(read,'assets/village-precincts/2026-council-reporting-67000-plains.json',false);
  }
  const info=precinct.files.find(f=>f.ballot===b),layer=read(info.file);
  assert.equal(sha(info.file),info.sha256);
  for(const row of layer.stations.filter(r=>CODES.includes(r.countyCode))){
   const sk=b+':'+row.contestId+':'+row.station;assert.ok(!raw.has(sk));raw.set(sk,row);
   const label=row.originalVillageLabel.replace(/^、+|、+$/g,'');
   if(label){const k=groupKey(row.contestId,row.townOfficial,names(label));if(!scopes.has(k))scopes.set(k,new Set());scopes.get(k).add(sk)}
  }
 }
 function verifyUnit(u,code,b,held){
  assert.equal(u.countyCode,code);assert.equal(u.ballot,b);assert.equal(u.electionDate,DATE);assert.equal(u.office,'council');assert.equal(u.nature,'regular');
  assert.equal(u.unitId,null);assert.equal(u.fullyMappedStatisticsBefore,null);assert.equal(u.scopeStatus,manifest.grain);
  assert.equal(u.sourceArchiveSha256,ZIP);assert.equal(u.taskId,'village:2026-council-'+b+':'+code);
  const src=precinct.counties.find(c=>c.code===code);assert.equal(u.workbookSha256,src.workbookSha256);assert.equal(u.originalWorkbook,src.member);
  assert.ok(u.originalMembers.length&&new Set(u.originalMembers).size===u.originalMembers.length);
  const group=groupKey(u.contestId,u.townOfficial,u.originalMembers);assert.ok(!seenGroups.has(group));seenGroups.add(group);
  assert.ok(scopes.has(group),group);const selected=new Set(),stats=new Map(),votes=new Map();
  for(const e of u.stationEvidence){
   const sk=b+':'+u.contestId+':'+e.station;assert.ok(!seenStations.has(sk));seenStations.add(sk);selected.add(sk);
   assert.notEqual(sk,'mountain:council:10007:10:0875');assert.notEqual(sk,'plains:council:64000:12:0635');
   const s=raw.get(sk);assert.ok(s,sk);assert.equal(s.unitId,null);assert.equal(s.scopeStatus,'raw_scope_only_no_village_allocation');
   assert.equal(s.countyCode,code);assert.equal(s.townOfficial,u.townOfficial);assert.equal(s.sourceSheet,e.sheet??e.worksheet);
   assert.deepEqual([s.sourceRow,...s.continuationRows],e.rows??e.excelRows);assert.equal(s.originalVillageLabel,e.originalLabelLines.join(''));
   assert.deepEqual(names(s.originalVillageLabel),[...u.originalMembers].sort());
   for(const k of FIELDS)add(stats,k,s.statistics[k]);
   for(const [id,,v] of s.votes)add(votes,id,v);
  }
  assert.deepEqual([...selected].sort(),[...scopes.get(group)].sort(),'partial printed group '+group);
  assert.deepEqual(Object.fromEntries(stats),u.statisticsAfter);assert.deepEqual(Object.fromEntries(votes),u.candidateVotesControlOnly);
  const [a,c,v,i]=FIELDS.map(k=>u.statisticsAfter[k]);assert.ok([a,c,v,i].every(x=>Number.isSafeInteger(x)&&x>=0));
  assert.equal(v+i,c);assert.ok(c<=a);assert.equal([...votes.values()].reduce((s,x)=>s+x,0),v);
  const expected=Object.fromEntries(FIELDS.filter(k=>u.priorPartialStatistics&&u.priorPartialStatistics[k]!==u.statisticsAfter[k]).map(k=>[k,{old:u.priorPartialStatistics[k],raw:u.statisticsAfter[k]}]));
  assert.deepEqual(u.oldPartialDifferences,expected);assert.equal(Object.keys(expected).length>0,held);
  return {rows:1,statisticsFields:4,stationRows:selected.size,controls:votes.size,zero:+(a===0),combined:+(u.originalMembers.length>1),noPriorPartial:+(u.priorPartialStatistics===null),samePriorPartial:+(u.priorPartialStatistics!==null&&!held)};
 }
 const sum=(a,b)=>{for(const [k,v] of Object.entries(b))a[k]=(a[k]||0)+v;return a};
 // The former held list is immutable evidence, not an additional active data layer.
 const h=manifest.held;assert.equal(h.file,'sources/villages/2026-council-reporting-held.json');assert.equal(sha(h.file),h.sha256);
 const held=read(h.file);assert.equal(held.length,8);
 const sr=manifest.scopeResolution;
 assert.deepEqual(sr,{file:'sources/villages/2026-council-reporting-scope-resolution-candidate.json',sha256:'2b027813cb69bbc549e9113c8dd30255401725a1961a1f5a8044dd7cc20955e5',rows:8,statisticsFields:32,baselineMain:'78c81dac032e9ca11d89b8e4930c516eb1d23344',researchPR:828,researchHead:'e44e85efc175e2d24ef65aa3233f040aa29ba6c2',priorHeldArchiveRetained:true,remainingUnresolvedHeldRows:0});
 assert.equal(sha(sr.file),sr.sha256);
 const receipt=read(sr.file);assert.equal(receipt.baselineMain,sr.baselineMain);assert.equal(receipt.sourceReview.researchHead,sr.researchHead);assert.equal(receipt.sourceReview.officialArchiveSha256,ZIP);
 assert.deepEqual(receipt.counts,{candidatePrintedGroups:8,candidatePrintedStatisticsFields:32,stationEvidenceRows:26,newVillageVoteCells:0,newPrecinctVoteCells:0,newLegalMappings:0,newExactBoundaries:0,productionWrites:0});
 assert.equal(receipt.records.length,8);
 const archived=new Map(held.map(u=>[groupKey(u.contestId,u.townOfficial,u.originalMembers),u]));
 const resolved=new Map(),resolvedTotals={};
 assert.equal(archived.size,8);
 for(const rec of receipt.records){
  const u=rec.unit,k=groupKey(u.contestId,u.townOfficial,u.originalMembers),e=rec.scopeEvidence;
  assert.ok(archived.has(k)&&!resolved.has(k));assert.deepEqual(u,archived.get(k));
  assert.deepEqual(rec.key,JSON.parse(k));assert.equal(rec.decision,'accept_original_printed_scope_only_preserve_old_partial_and_legal_mapping_unknown');
  assert.equal(rec.expectedAbsentInTarget,true);assert.equal(rec.targetFile,'assets/village-precincts/2026-council-reporting-'+u.countyCode+'-'+u.ballot+'.json');
  assert.equal(e.contestId,u.contestId);assert.equal(e.countyCode,u.countyCode);assert.equal(e.town,u.townOfficial);assert.deepEqual([...e.originalMembers].sort(),[...u.originalMembers].sort());
  assert.equal(e.workbookSha256,u.workbookSha256);assert.equal(e.workbookMember,u.originalWorkbook);
  assert.equal(e.status,'scope_difference_preserve_both_no_legal_mapping');
  const old={},printed={},votes={},ids=new Set(),oldIds=[],printedIds=[];
  for(const row of e.stationEvidence){
   assert.ok(!ids.has(row.station));ids.add(row.station);
   const r=raw.get(u.ballot+':'+u.contestId+':'+row.station);assert.ok(r);
   assert.equal(r.townOfficial,u.townOfficial);assert.equal(r.sourceSheet,row.sheet);assert.deepEqual([r.sourceRow,...r.continuationRows],row.excelRows);
   assert.deepEqual(r.statistics,row.statistics);assert.ok(row.inOldPartial||row.inPrinted);
   if(row.inOldPartial){oldIds.push(row.station);for(const f of FIELDS)old[f]=(old[f]||0)+r.statistics[f]}
   if(row.inPrinted){printedIds.push(row.station);for(const f of FIELDS)printed[f]=(printed[f]||0)+r.statistics[f];for(const [id,,v] of r.votes)votes[id]=(votes[id]||0)+v}
  }
  assert.deepEqual(old,e.oldPartial);assert.deepEqual(old,u.priorPartialStatistics);
  assert.deepEqual(printed,e.newReporting);assert.deepEqual(printed,u.statisticsAfter);
  assert.deepEqual(votes,e.existingCandidateVotesUnchanged);assert.deepEqual(votes,u.candidateVotesControlOnly);
  assert.deepEqual(Object.fromEntries(FIELDS.map(f=>[f,printed[f]-old[f]])),e.delta);
  assert.deepEqual(printedIds.sort(),u.stationEvidence.map(x=>x.station).sort());
  assert.deepEqual(printedIds.filter(x=>!oldIds.includes(x)).sort(),[...e.addedStations].sort());
  assert.deepEqual(oldIds.filter(x=>!printedIds.includes(x)).sort(),[...e.omittedStations].sort());
  resolved.set(k,rec);
 }
 let resolvedEvidenceRows=0;for(const r of resolved.values())resolvedEvidenceRows+=r.scopeEvidence.stationEvidence.length;assert.equal(resolvedEvidenceRows,26);
 assert.equal(manifest.files.length,8);
 for(const entry of manifest.files){
  const code=entry.countyCode,b=entry.ballot,key=code+':'+b;assert.ok(Object.hasOwn(EXPECTED,key)&&!output[key]);
  assert.equal(entry.file,'assets/village-precincts/2026-council-reporting-'+code+'-'+b+'.json');assert.equal(sha(entry.file),entry.sha256);
  const d=read(entry.file);assert.equal(d.date,DATE);assert.equal(d.grain,manifest.grain);assert.equal(d.countyCode,code);assert.equal(d.ballot,b);
  const g={};let resolvedRows=0;
  for(const u of d.units){
   const k=groupKey(u.contestId,u.townOfficial,u.originalMembers),rec=resolved.get(k);
   if(rec){assert.equal(rec.targetFile,entry.file);assert.deepEqual(u,rec.unit);resolvedRows++}
   const counts=verifyUnit(u,code,b,!!rec);
   sum(g,counts);if(rec)sum(resolvedTotals,counts);
  }
  assert.equal(resolvedRows,RESOLVED[key]||0);assert.equal(entry.scopeResolvedRows||0,resolvedRows);
  assert.equal(g.rows,EXPECTED[key]);assert.deepEqual(g,entry.counts);
  output[key]={file:entry.file,...g,scopeResolvedRows:resolvedRows};
 }
 const totals={};for(const g of Object.values(output)){const {file,scopeResolvedRows,...counts}=g;sum(totals,counts)}
 assert.equal(totals.rows,1493);assert.equal(totals.statisticsFields,5972);assert.equal(totals.noPriorPartial,679);assert.equal(totals.samePriorPartial,806);
 assert.equal(totals.rows,totals.noPriorPartial+totals.samePriorPartial+resolved.size);
 assert.equal(seenGroups.size,1493);assert.equal(seenStations.size,3107);
 assert.deepEqual(totals,manifest.totals);assert.deepEqual(resolvedTotals,h.counts);
 return {file:FILE,grain:manifest.grain,groups:output,...totals,heldRows:sr.remainingUnresolvedHeldRows,scopeResolvedRows:resolved.size,archivedHeldRows:held.length,scopeResolutionFile:sr.file,excludedEarlierConflictGroups:44,excludedKaohsiungReportingGroups:221};
}
module.exports={audit};
