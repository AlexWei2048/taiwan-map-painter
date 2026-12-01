'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),L=require('../history-local.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const write=(p,v,pretty=true)=>fs.writeFileSync(path.join(root,p),JSON.stringify(v,null,pretty?2:undefined)+'\n');
const file='sources/history-2002-taipei-nccu-adjudication-20261201.json',proof=read(file),p='assets/history-local-2002.json',s=read(p),before=structuredClone(s);
const text=v=>norm(String(v).normalize('NFKC')).replace(/\s+/g,'');
const party=v=>String(v).startsWith('無黨籍')?'无党籍':text(v);
const alias=(d,b,n)=>d===1&&b===11&&text(n)==='王溪斗'?'王溪鬪':text(n);
assert.equal(proof.districts.length,12);assert.equal(proof.districts.reduce((n,d)=>n+d.sourceCandidates.length,0),167);
for(const change of proof.acceptedDistrictChanges){
 const d=s.contests.find(d=>d.county_name==='台北县'&&d.district_number===change.district&&d.election_id==='2002-council');
 assert.ok([change.previous,change.accepted].includes(d[change.field]),'newer district value requires review');d[change.field]=change.accepted;
 const old=before.contests.find(x=>x.contest_id===d.contest_id);old[change.field]=change.accepted;
}
assert.deepEqual(s,before,'only two reviewed district fields may change');
const evidencePath='reports/coverage-evidence-v2.json',e=read(evidencePath),checks=[],candidateIds=[],contestIds=[];
for(const d of proof.districts){
 const actual=s.contests.find(x=>x.contest_id===d.contestId);assert.ok(actual);
 assert.deepEqual(proof.fields.map(f=>actual[f]),d.acceptedProfile);
 assert.equal(d.sourceCandidates.reduce((n,r)=>n+Number(r[6]),0),d.acceptedProfile[2]);
 if(d.sourceTownTotals)assert.deepEqual(d.sourceTownTotals,d.acceptedProfile);
 else {assert.equal(d.district,7);assert.deepEqual(d.overviewProfile,d.acceptedProfile)}
 const members=s.candidacies.filter(c=>c.contest_id===actual.contest_id);assert.equal(members.length,d.sourceCandidates.length);contestIds.push(actual.contest_id);
 for(const row of d.sourceCandidates){
  const number=Number(row[2]),c=members.find(c=>Number(c.ballot_number)===number);assert.ok(c);
  assert.equal(alias(d.district,number,row[1]),text(c.candidate_name));
  const expected=[party(row[5]),row[3]==='F'?'女':'男',Number(row[6]),row[8]==='Y'];
  assert.deepEqual([c.party_name,c.gender,c.votes,c.elected_official],expected);
  candidateIds.push(c.candidacy_id);
  checks.push({year:2002,office:'council',county:'台北县',kind:'candidate_record:'+c.candidate_name,label:'第'+d.district+'区 '+number+'号：政大逐人党籍／性别／得票／当选',expected,source:proof.countySource.url,source_sha256:proof.countySource.sha256,report:file,contest_id:d.contestId,ballotNumber:number,originalName:row[1],note:'按县市、选区、号次、姓名匹配；源名异文及纸表票数差异见逐项裁定。现任字段和边界未由此认证。'});
 }
}
assert.equal(new Set(candidateIds).size,167);write(p,s,false);
const townPath='assets/history-council-town-2002.json',town=read(townPath);town.baseSnapshotSha256=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');write(townPath,town,false);
const entry=e.entries.find(x=>x.year===2002&&x.office==='council'&&x.county==='台北县');assert.ok(entry);
assert.ok(!entry.resolvedSourceConflict||entry.resolvedSourceConflict.report===file,'a later source decision must not be replaced');
assert.ok(!(entry.sourceConflict&&entry.resolvedSourceConflict?.report===file),'a new conflict after this adjudication requires review');
if(entry.resolvedSourceConflict?.report!==file)entry.resolvedSourceConflict={previousNote:entry.conflictNote,previousSourceConflict:entry.sourceConflict,report:file,resolvedAt:'2026-12-01',method:'NCCU candidate and named-town detail priority; field-level source adjudication',limitation:proof.resolution};
Object.assign(entry,{sourceConflict:false,sourceVerified:true,rosterVerified:true,referenceOnly:false,expectedContests:12,expectedCandidates:167,contestIds,candidateIds,source:proof.countySource.url,rosterVerificationReport:file,
 conflictNote:'来源已逐项裁定，差异仍保存在 '+file+'；前轮人数证据 reports/2002-taipei-district10-original-electorate-20261201.json。并非所有原始来源彼此一致。',
 note:'政大167人按区、号次、姓名匹配，四项候选字段核对；11组选区乡镇概况与候选有效票对账，第7区空表未当零。来源差异按既定优先级裁定并保留。现任、边界等仍独立核验。'});
e.verifiedChecks=e.verifiedChecks.filter(c=>c.report!==file);e.verifiedChecks.push(...checks);write(evidencePath,e);
console.log(JSON.stringify({adjudicatedCountyConflicts:1,correctedDistrictFields:2,verifiedCandidates:checks.length,sourceDisagreementsPreserved:true}));
