'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),p=require('node:path'),crypto=require('node:crypto');
const root=p.resolve(process.argv[2]), read=f=>JSON.parse(fs.readFileSync(p.join(root,f),'utf8'));
const local=f=>JSON.parse(fs.readFileSync(p.join(__dirname,f),'utf8'));
const raw=fs.readFileSync(p.join(__dirname,'raw/cec-38157.pdf'));
assert.equal(raw.subarray(0,5).toString(),'%PDF-');
const evidence=local('runtime-evidence.json'),intake=local('runtime-candidate.json');
assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),evidence.sha256);
const src='sources/history-expansion/national-assembly-1991-taoyuan-taichung-changhua-secondary-staging.json';
const source=read(src),data=source.archive1991||source;
assert.equal(data.date||data.electionDate,'1991-12-21');
const groups=data.districts.filter(x=>(x.county||data.county)==='臺中縣'&&x.number===3);
assert.equal(groups.length,1);const group=groups[0];
assert.equal(group.candidates.length,6);
assert.equal(group.candidates.reduce((n,row)=>n+row.votes,0),group.statistics.valid_votes);
assert.equal(group.statistics.valid_votes,167071);
assert.deepEqual(group.candidates.filter(x=>x.elected).map(x=>x.number).sort((a,b)=>a-b),[1,2,3,5]);
const evidenceFile='sources/history-expansion/national-assembly-1991-central-winner-review.json';
const archived=read(evidenceFile);
assert.equal(archived.source.sha256,evidence.sha256);
const winners=archived.records.filter(x=>x.county==='臺中縣'&&x.district===3);
assert.deepEqual(winners.map(x=>x.referenceBallotNumber).sort((a,b)=>a-b),[1,2,3,5]);
(async()=>{
 const runtime=await require(p.join(root,'history-candidate-archive.js')).load1991(async f=>({ok:true,json:async()=>read(f)}));
 const rows=runtime.filter(x=>x.county==='臺中縣'&&x.district==='第3选区'&&x.ballot==='regional');
 assert.equal(rows.length,6);
 for(const x of intake.proposals){
   const staged=group.candidates.find(v=>v.number===x.ballot);
   const row=rows.find(v=>v.number===x.ballot);
   assert.deepEqual([staged.name,staged.votes,staged.elected],[x.name,x.votes,x.proposed]);
   assert.equal(staged.electedVerification,'official-initial-announcement');
   assert.deepEqual([row.name,row.votes,row.reportedElected],[x.name,x.votes,x.proposed]);
   assert.equal(winners.some(w=>w.referenceBallotNumber===x.ballot && w.referenceName===x.name),x.proposed);
   assert.ok(row.elected===null||row.elected===x.proposed,'Existing effective value differs from candidate');
 }
 const gap=intake.proposals.filter(x=>rows.find(r=>r.number===x.ballot).elected===null).map(x=>x.ballot);
 console.log(JSON.stringify({sourceVotes:167071,officialSeats:4,runtimeGroupRows:6,missingCertifiedCandidateBallots:gap,existingArchiveFlagsAlreadyCorrect:2,stagingVoteChanges:0,heldNoticeName:archived.records.find(x=>x.county==='臺中縣'&&x.district===3&&x.referenceBallotNumber===5).announcementName},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
