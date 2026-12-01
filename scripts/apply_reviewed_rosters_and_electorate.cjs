'use strict';
// Guarded replay: fill only reviewed missing identities; preserve all candidate arrays.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const write=(p,value,pretty=true)=>{const next=JSON.stringify(value,null,pretty?2:undefined)+'\n';if(fs.readFileSync(path.join(root,p),'utf8')!==next)fs.writeFileSync(path.join(root,p),next)};
const rosterFile='sources/history-1994-official-term-nonmatches-20261201.json',source=read(rosterFile);
const assetFile='assets/history-local-1994-council.json',archive=read(assetFile),originalArrays=archive.districts.map(d=>d.candidates);
let added=0;
for(const county of source.counties){
 assert.equal(county.officialRosterNames.length,county.rosterCount);
 assert.equal(new Set(county.officialRosterNames).size,county.rosterCount);
 assert.deepEqual(county.pages.flatMap(p=>p.names),county.officialRosterNames);
 for(const row of county.newRecords){
  assert.equal(row.value,false);assert.ok(!county.officialRosterNames.includes(row.name.normalize('NFKC').trim()));
  const d=archive.districts.find(d=>d.county===row.county&&d.number===row.district),c=d?.candidates.find(c=>c[0]===row.ballot);
  assert.ok(c);assert.deepEqual([c[1],c[2]],[row.name,row.votes]);
  d.incumbent_sources||={};const previous=d.incumbent_sources[String(row.ballot)];
  if(previous){assert.equal(previous.value,false,'refuse to overwrite a later differing identity');continue}
  d.incumbent_sources[String(row.ballot)]={value:false,source_url:county.pages[0].url,source_urls:county.pages.map(p=>p.url),source_sha256:county.pages.map(p=>p.sha256),source_report:rosterFile,method:source.method,confidence:source.confidence,election_date:source.electionDate,original_name:row.name,ballot_number:row.ballot,votes:row.votes,evidence:source.limitation};added++;
 }
}
assert.equal(source.counties.reduce((n,c)=>n+c.newRecords.length,0),62);
assert.deepEqual(archive.districts.map(d=>d.candidates),originalArrays);
write(assetFile,archive);
const fieldFile='reports/2002-taipei-district10-original-electorate-20261201.json',field=read(fieldFile),shardPath='assets/history-local-2002.json',shard=read(shardPath),before=structuredClone(shard);
assert.deepEqual(field.originalDistrictRow,[227486,92788,91663,1125]);
assert.deepEqual(field.fields.map(f=>field.towns.reduce((n,t)=>n+t[f],0)),field.originalDistrictRow);
const d=shard.contests.find(c=>c.contest_id===field.contestId);assert.ok(d);
assert.ok([227304,227486].includes(d.registered_voters),'later district electorate must be reviewed');
assert.deepEqual(field.fields.slice(1).map(f=>d[f]),field.originalDistrictRow.slice(1));
d.registered_voters=227486;
d.registered_voters_source={source_url:field.sourceUrl,source_sha256:field.sourceSha256,source_locator:'PDF第1頁，第十選舉區，選舉人數欄',previous_value:227304,report:fieldFile,method:'official_original_overview_and_named_town_totals'};
const prior=before.contests.find(c=>c.contest_id===field.contestId);prior.registered_voters=d.registered_voters;prior.registered_voters_source=d.registered_voters_source;
assert.deepEqual(shard,before);write(shardPath,shard,false);
const townPath='assets/history-council-town-2002.json',town=read(townPath);
town.baseSnapshotSha256=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,shardPath))).digest('hex');write(townPath,town,false);
const evidencePath='reports/coverage-evidence-v2.json',evidence=read(evidencePath),entry=evidence.entries.find(e=>e.year===2002&&e.office==='council'&&e.county==='台北县');
assert.ok(entry&&(entry.sourceConflict||entry.resolvedSourceConflict?.report==='sources/history-2002-taipei-nccu-adjudication-20261201.json'));
const old=entry.conflictNote;
if(!old.includes(fieldFile)){
 assert.ok(old.includes('227304')&&old.includes('182'));
 entry.previousConflictNotes=[...(entry.previousConflictNotes||[]),{note:old,supersededBy:fieldFile}];
 entry.conflictNote='2002年台北县第10选区选举人数已据官方原始概况表及政大五乡镇合计，从227304修正为227486；五乡镇选举人数已恢复。原差182问题已有原件支持，不再留空。政大选区概况另记投票数92727、有效票91603、无效票1124，与原始概况表92788、91663、1125不一致；原件第5区及少数民族区统计亦有差异，保留全县来源冲突，未整表替换。证据：'+fieldFile;
 entry.electorateResolutionReport=fieldFile;
}
write(evidencePath,evidence);
console.log(JSON.stringify({newNonincumbentFields:added,reviewedNonincumbentFields:62,correctedDistrictFields:1,restoredTownFields:5,countyConflictRetained:entry.sourceConflict}));
