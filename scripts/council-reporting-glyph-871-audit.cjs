'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),prefix='assets/village-precincts/2026-council-reporting-',file=prefix+'extension-871.json';
const receipt='sources/villages/2026-council-reporting-871-replay.json',head='72b3a5db735842fda9ac050935609de9c435300e',base='598da9823883e0f59ec00f0fdaafa12e08406841';
const grain='original_printed_reporting_unit_not_legal_village_mapping',zip='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d',fields=['ballots_cast','invalid_votes','registered_voters','valid_votes'];
const digest=x=>crypto.createHash('sha256').update(x).digest('hex'),sha=f=>digest(fs.readFileSync(path.join(root,f)));
const sorted=x=>[...x].sort(), labels=s=>s.split(/[、，,\n]/).map(x=>x.trim()).filter(Boolean), key=(c,s)=>c+'|'+s;
const expected={'66000:plains':1,'66000:mountain':1,'67000:plains':1,'67000:mountain':2,'64000:mountain':1,'10007:mountain':1};
function audit(read,prior){
 const m=read(file);assert.equal(m.receipt.file,receipt);assert.equal(m.receipt.sha256,sha(receipt)); const r=read(receipt);
 for(const x of [m,r]){
  assert.equal(x.researchPR,871);assert.equal(x.researchHead,head);assert.equal(x.baselineMain,base);
  assert.equal(x.date,'2026-11-28');assert.equal(x.office,'council');assert.equal(x.grain,grain);
  assert.equal(x.sourceArchive.sha256,zip);assert.equal(x.sourceArchive.url,'https://vote.cec.gov.tw/home/assets/all.zip');
  for(const name of ['newVotes','newVillageMappings','newBoundaries'])assert.equal(x[name],0);
 }
 assert.deepEqual(r.counts,{newOriginalGroups:7,newStatisticsFields:28,sameValueEvidenceGroups:2,physicalRowsReplayed:16});
 assert.equal(r.sameValueEvidence.length,2);assert.equal(r.additions.length,7);
 for(const u of r.sameValueEvidence){assert.deepEqual(u.statisticsAfter,u.priorPartialStatistics);assert.ok(u.statisticsAfter.registered_voters>0);}
 assert.deepEqual(sorted(m.files.map(x=>x.countyCode+':'+x.ballot)),sorted(Object.keys(expected)));
 const groups={},totals={},newKeys=new Set();
 for(const entry of m.files){
  const {countyCode:c,ballot:b}=entry,k=c+':'+b;const priorGroup=prior.groups[k],oldFile=priorGroup?.file??null;
  assert.equal(entry.baseFile,oldFile);assert.equal(entry.baseSha256,oldFile?sha(oldFile):null);
  assert.equal(entry.file,prefix+c+'-'+b+(oldFile?'-expanded':'')+'.json');
  assert.equal(entry.sha256,sha(entry.file));
  assert.equal(entry.controlFile,'assets/village-precincts/2026-council-'+b+'.json');assert.equal(entry.controlSha256,sha(entry.controlFile));
  const now=read(entry.file), old=oldFile?read(oldFile):null;
  assert.equal(now.grain,grain);assert.equal(now.date,m.date);assert.equal(now.countyCode,c);assert.equal(now.ballot,b);
  const priorRows=old?.units??[]; assert.equal(entry.oldRows,priorGroup?.rows??0);assert.equal(entry.oldRows,priorRows.length);
  if(old)assert.deepEqual({...now,units:priorRows},old);
  assert.deepEqual(now.units.slice(0,entry.oldRows),priorRows);
  const additions=now.units.slice(entry.oldRows);assert.equal(additions.length,expected[k]);
  assert.deepEqual(additions,r.additions.filter(u=>u.countyCode===c&&u.ballot===b));
  const stations=read(entry.controlFile).stations.filter(s=>s.countyCode===c);
  const used=new Set(priorRows.flatMap(u=>u.stationEvidence.map(s=>key(u.contestId,s.station))));
  const delta={rows:0,statisticsFields:0,stationRows:0,controls:0,zero:0,combined:0,noPriorPartial:0};
  const mapped=c==='66000'?read('assets/village-elections/2026-council-'+b+'/66000.json').units:[];
  for(const u of additions){
   assert.equal(u.taskId,'village:2026-council-'+b+':'+c);
   assert.equal(u.scopeStatus,grain);assert.equal(u.unitId,null);assert.equal(u.mappingNotProposed,true);assert.equal(u.boundaryNotProposed,true);
   assert.equal(u.priorPartialStatistics,null);assert.equal(u.fullyMappedStatisticsBefore,null);assert.deepEqual(Object.keys(u.statisticsAfter).sort(),fields);
   assert.ok(Object.values(u.statisticsAfter).every(x=>x===0));assert.ok(u.taiwanVotesCsvRows.length);
   assert.equal(u.researchHead,head);assert.equal(u.electionDate,m.date);assert.equal(u.originalMembers.length,1);assert.equal(u.rawOriginalMembers.length,1);
   assert.match(u.workbookSha256,/^[0-9a-f]{64}$/);assert.equal(u.sourceArchiveSha256,zip);
   assert.equal(u.reportingKey,digest(JSON.stringify([m.date,u.contestId,u.townOfficial,u.originalMembers])).slice(0,24));assert.ok(!newKeys.has(u.reportingKey));newKeys.add(u.reportingKey);
   const members=new Set([...u.originalMembers,...u.rawOriginalMembers]);
   for(const row of priorRows)if(row.contestId===u.contestId&&row.townOfficial===u.townOfficial)assert.ok(!row.originalMembers.some(m=>members.has(m)));
   const near=stations.filter(s=>s.townOfficial===u.townOfficial&&s.contestId===u.contestId);
   assert.ok(!near.some(s=>s.statistics.registered_voters>0&&labels(s.originalVillageLabel).some(l=>members.has(l))));
   const exact=near.filter(s=>{const l=labels(s.originalVillageLabel);return l.length===1&&members.has(l[0]);});
   assert.ok(exact.length);assert.deepEqual(sorted(exact.map(s=>s.station)),sorted(u.stationEvidence.map(s=>s.station)));
   const v={};
   for(const e of u.stationEvidence){
    const s=exact.find(x=>x.station===e.station),id=key(u.contestId,e.station);assert.ok(s&&!used.has(id));used.add(id);
    assert.equal(s.unitId,null);assert.equal(s.sourceSheet,e.sheet);assert.deepEqual([s.sourceRow,...s.continuationRows],e.rows);
    assert.deepEqual(labels(s.originalVillageLabel),e.originalLabelLines);assert.deepEqual(s.statistics,u.statisticsAfter);
    for(const [id,,val] of s.votes){assert.equal(val,0);v[id]=(v[id]||0)+val;}
   }
   assert.deepEqual(v,u.candidateVotesControlOnly);
   const seen=[...u.stationEvidence.map(x=>x.station)];
   for(const unit of mapped.filter(x=>x.contestId===u.contestId)){
    assert.ok(!unit.stationIds?.some(i=>seen.includes(i)));
    assert.ok(unit.townOfficial!==u.townOfficial||![unit.name,unit.nameOfficial].some(x=>members.has(x)));
   }
   delta.rows++;delta.statisticsFields+=4;delta.stationRows+=seen.length;delta.controls+=Object.keys(v).length;delta.zero++;delta.noPriorPartial++;
  }
  assert.deepEqual(delta,entry.counts);groups[k]={...priorGroup,file:entry.file};
  for(const [n,v] of Object.entries(delta)){totals[n]=(totals[n]||0)+v;groups[k][n]=(groups[k][n]||0)+v;}
 }
 assert.deepEqual(totals,m.totals);assert.equal(totals.rows,7);assert.equal(totals.statisticsFields,28);assert.equal(totals.stationRows,10);
 return {file,groups,...totals};
}
module.exports={audit};
