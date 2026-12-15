const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
test('Hualien station archives are exact, distinct and not new village claims',()=>{
 const m=JSON.parse(fs.readFileSync('assets/village-precincts/hualien-intake.json'));
 assert.equal(m.countyCode,'10015');assert.equal(m.files.length,9);assert.equal(m.newVillageMappings,0);assert.equal(m.newExactBoundaries,0);
 let votes=0,stats=0;const keys=new Set();
 for(const f of m.files){
  const raw=fs.readFileSync(f.file),j=JSON.parse(raw);
  assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),f.sha256);
  assert.equal(j.status,'station_archive');assert.equal(j.noNewVillageMapping,true);assert.equal(j.stations.length,f.stationRows);
  assert.equal(j.year,f.year);assert.equal(j.office,f.office);assert.equal(j.ballot,f.ballot);
  for(const r of j.stations){
   const k=[j.year,j.office,j.ballot,r.station].join(':');assert(!keys.has(k));keys.add(k);
   const s=r.statistics;for(const field of ['registered_voters','ballots_cast','valid_votes','invalid_votes'])assert(Number.isSafeInteger(s[field])&&s[field]>=0);
   assert.equal(s.valid_votes+s.invalid_votes,s.ballots_cast);assert(s.ballots_cast<=s.registered_voters);
   const v=r.votes||[];if(v.length)assert.equal(v.reduce((a,b)=>a+b.votes,0),s.valid_votes);
   if(j.year===2026&&j.office!=='mayor')assert.equal(v.length,0);
   if(j.office==='council')assert.equal(r.existingVillageId??null,null);
   votes+=v.length;stats+=4;
  }
 }
 assert.equal(keys.size,2920);assert.equal(votes,8740);assert.equal(stats,11680);
});
test('observation download is wired without interpreting stations as villages',()=>{
 const s=fs.readFileSync('history-observation-ui.js','utf8');assert(s.includes("stationArchiveDownload(downloadBar,c,st,ballot)"));assert(s.includes("assets/village-precincts/hualien-intake.json"));assert(s.includes("并非村里边界"));
});
