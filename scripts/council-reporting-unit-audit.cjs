'use strict';
// Original printed reporting units are NOT legal village assignments or full village shards.
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..');
const FILE='assets/village-precincts/2026-council-reporting-intake.json';
const FIELDS=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const CODES=['10007','64000','67000','68000'],BALLOTS=['plains','mountain'];
const DATE='2026-11-28',ZIP='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d';
const EXPECTED={'10007:plains':238,'10007:mountain':164,'64000:plains':296,'64000:mountain':293,'67000:plains':109,'67000:mountain':118,'68000:plains':98,'68000:mountain':169};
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
  assert.ok(!ds.counties.some(c=>CODES.includes(c.code)),'formal village shard added; review overlaps first');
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
 assert.equal(manifest.files.length,8);
 for(const entry of manifest.files){
  const code=entry.countyCode,b=entry.ballot,key=code+':'+b;assert.ok(Object.hasOwn(EXPECTED,key)&&!output[key]);
  assert.equal(entry.file,'assets/village-precincts/2026-council-reporting-'+code+'-'+b+'.json');assert.equal(sha(entry.file),entry.sha256);
  const d=read(entry.file);assert.equal(d.date,DATE);assert.equal(d.grain,manifest.grain);assert.equal(d.countyCode,code);assert.equal(d.ballot,b);
  const g={};for(const u of d.units)sum(g,verifyUnit(u,code,b,false));
  assert.equal(g.rows,EXPECTED[key]);assert.deepEqual(g,entry.counts);
  output[key]={file:entry.file,...g};
 }
 const h=manifest.held;assert.equal(h.file,'sources/villages/2026-council-reporting-held.json');assert.equal(sha(h.file),h.sha256);
 const held=read(h.file);assert.equal(held.length,8);const heldTotals={};for(const u of held)sum(heldTotals,verifyUnit(u,u.countyCode,u.ballot,true));
 const totals={};for(const g of Object.values(output)){const {file,...counts}=g;sum(totals,counts)}
 assert.equal(totals.rows,1485);assert.equal(totals.statisticsFields,5940);assert.equal(totals.noPriorPartial,679);assert.equal(totals.samePriorPartial,806);
 assert.equal(seenGroups.size,1493);assert.equal(seenStations.size,3107);
 assert.deepEqual(totals,manifest.totals);assert.deepEqual(heldTotals,h.counts);
 return {file:FILE,grain:manifest.grain,groups:output,...totals,heldRows:held.length,excludedEarlierConflictGroups:44,excludedKaohsiungReportingGroups:221};
}
module.exports={audit};
