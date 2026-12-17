'use strict';
// Check Taipei original printed reporting rows separately from legal villages and votes.
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..'),FILE='assets/village-precincts/2026-council-reporting-extension-831.json';
const HEAD='7efb576bfa8c17ad817a6d0dd580f172ea1a1faf',GRAIN='original_printed_reporting_unit_not_legal_village_mapping';
const XLS='d65ca9113e6ad4af2e9ac13091ab77d6ace36f7de522c280db08483bd1345612',ZIP='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d';
const F=['registered_voters','ballots_cast','valid_votes','invalid_votes'].sort(),sorted=x=>[...x].sort();
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const sha=p=>digest(fs.readFileSync(path.join(ROOT,p)));
const label=s=>s.split(/、|，|,|\n/).map(x=>x.trim()).filter(Boolean);
function audit(read,prior){
 const m=read(FILE);assert.equal(m.researchPR,831);assert.equal(m.researchHead,HEAD);assert.equal(m.grain,GRAIN);
 assert.equal(m.date,'2026-11-28');assert.equal(m.office,'council');assert.equal(m.sourceArchive.sha256,ZIP);
 for(const k of ['newVotes','newVillageMappings','newBoundaries'])assert.equal(m[k],0);
 const receiptPath='sources/villages/2026-taipei-council-reporting-831-replay.json';
 assert.equal(m.receipt.file,receiptPath);assert.equal(m.receipt.sha256,sha(receiptPath));
 const rec=read(receiptPath);
 assert.equal(rec.researchHead,HEAD);assert.equal(rec.baselineMain,m.baselineMain);assert.equal(rec.workbookSha256,XLS);
 assert.equal(rec.verifiedOriginalGroups,8);assert.equal(rec.verifiedPhysicalStationRows,18);assert.equal(rec.verifiedOriginalStatistics,32);
 assert.equal(rec.heldSourceScopes,39);assert.equal(rec.priorConflictsHeld,2);
 const groups={},totals={},keys=new Set();assert.equal(m.files.length,2);
 for(const f of m.files){
  const b=f.ballot,code='63000',group=code+':'+b,contest='council:63000:'+(b==='plains'?'07':'08');
  assert.ok(['plains','mountain'].includes(b)&&!groups[group]&&!prior.groups[group]);assert.equal(f.countyCode,code);
  assert.equal(f.file,'assets/village-precincts/2026-council-reporting-63000-'+b+'.json');
  assert.equal(f.controlFile,'assets/village-precincts/2026-council-'+b+'.json');
  assert.equal(f.sha256,sha(f.file));assert.equal(f.controlSha256,sha(f.controlFile));
  const raw=read(f.controlFile),packed=read(f.file);
  assert.equal(raw.ballot,b);assert.equal(packed.ballot,b);assert.equal(packed.countyCode,code);
  assert.equal(packed.grain,GRAIN);assert.deepEqual(packed.sourceArchive,m.sourceArchive);
  const controls=raw.stations.filter(r=>r.countyCode===code&&r.contestId===contest);
  const byNo=new Map(controls.map(r=>[r.station,r]));assert.equal(byNo.size,1790);assert.equal(controls.length,byNo.size);
  const counts={rows:0,statisticsFields:0,stationRows:0,controls:0,zero:0,combined:0,noPriorPartial:0},used=new Set();
  assert.equal(packed.units.length,4);
  for(const u of packed.units){
   assert.equal(u.contestId,contest);assert.equal(u.researchPR,831);assert.equal(u.researchHead,HEAD);
   assert.equal(u.ballot,b);assert.equal(u.countyCode,code);assert.equal(u.electionDate,m.date);
   assert.equal(u.scopeStatus,GRAIN);assert.equal(u.unitId,null);
   assert.equal(u.mappingNotProposed,true);assert.equal(u.boundaryNotProposed,true);
   assert.equal(u.workbookSha256,XLS);assert.equal(u.sourceArchiveSha256,ZIP);
   assert.equal(u.fullyMappedStatisticsBefore,null);assert.equal(u.priorPartialStatistics,null);
   const [member]=u.originalMembers;assert.ok(member);assert.equal(u.originalMembers.length,1);
   const k=digest(JSON.stringify([m.date,contest,u.townOfficial,u.originalMembers])).slice(0,24);
   assert.equal(u.reportingKey,k);assert.ok(!keys.has(k));keys.add(k);
   const vicinity=controls.filter(r=>r.townOfficial===u.townOfficial);
   const exact=vicinity.filter(r=>label(r.originalVillageLabel).join('、')===member);
   assert.ok(exact.length);assert.ok(!vicinity.some(r=>r.statistics.registered_voters>0&&label(r.originalVillageLabel).includes(member)));
   assert.deepEqual(sorted(u.stationEvidence.map(e=>e.station)),sorted(exact.map(r=>r.station)));
   assert.deepEqual(sorted(Object.keys(u.statisticsAfter)),F);
   assert.ok(Object.values(u.statisticsAfter).every(v=>v===0));
   for(const e of u.stationEvidence){
    const r=byNo.get(e.station);assert.ok(r&&!used.has(e.station));used.add(e.station);
    assert.equal(r.unitId,null);assert.equal(r.townOfficial,u.townOfficial);assert.equal(r.sourceSheet,e.sheet);
    assert.deepEqual([r.sourceRow,...r.continuationRows],e.rows);assert.deepEqual(label(r.originalVillageLabel),e.originalLabelLines);
    assert.deepEqual(r.statistics,u.statisticsAfter);assert.deepEqual(Object.fromEntries(r.votes.map(v=>[v[0],v[2]])),u.candidateVotesControlOnly);
   }
   counts.rows++;counts.statisticsFields+=4;counts.stationRows+=u.stationEvidence.length;
   counts.controls+=Object.keys(u.candidateVotesControlOnly).length;counts.zero++;counts.noPriorPartial++;
  }
  assert.deepEqual(counts,f.counts);groups[group]={file:f.file,...counts};
  for(const [k,v] of Object.entries(counts))totals[k]=(totals[k]||0)+v;
 }
 assert.deepEqual(totals,m.totals);
 return {file:FILE,groups,...totals};
}
module.exports={audit};
