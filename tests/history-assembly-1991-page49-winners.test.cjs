const assert=require('node:assert/strict');
const evidence=require('../sources/history-expansion/research/1991-assembly-gazette-winners-page49/evidence.json');
const data=[require('../sources/history-expansion/national-assembly-1991-central-four-counties-secondary-staging.json'),require('../sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json'),require('../sources/history-expansion/national-assembly-1991-five-counties-secondary-staging.json')];
const records=evidence.records;
assert.equal(records.length,26);
const groups=new Map();
for(const r of records){const hits=data.flatMap(f=>f.districts.filter(d=>d.county===r.county&&d.number===r.district).flatMap(d=>d.candidates.filter(c=>c.name===r.name&&c.number===r.ballotNumberInReference).map(c=>({c,d}))));assert.equal(hits.length,1);const {c,d}=hits[0];assert.equal(c.votes,r.votes);assert.equal(c.recommendedParty,r.recommendedParty);assert.equal(c.gender,c.officialWinnerNotice.genderConflict?null:r.gender);assert.equal(c.elected,true);assert.equal(c.officialWinnerNotice.referenceNumberOnly,true);assert.equal(c.electedVerification,'official-winner-notice-transcription');assert.equal(d.officialRosterStatus,'pending');groups.set(r.county+'|'+r.district,d);}
assert.equal(groups.size,7);
for(const d of groups.values()){assert.equal(d.officialWinnerRoster.count,d.partySeats.reduce((a,b)=>a+b,0));assert.equal(d.candidates.filter(c=>c.officialWinnerNotice).length,d.officialWinnerRoster.count);assert.equal(d.officialStatisticsStatus,'pending');}
assert.deepEqual(data.map(f=>f.districts.flatMap(d=>d.candidates).filter(c=>c.officialWinnerNotice?.source==='sources/history-expansion/research/1991-assembly-gazette-winners-page49/evidence.json').length),[17,6,3]);
console.log('PASS: 26 winners, 7 complete winner-only rosters; full candidate tables remain pending');

const test=require('node:test'),fs=require('node:fs/promises'),path=require('node:path'),C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),root=path.join(__dirname,'..');
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(root,p.split('?')[0]),'utf8'))});
test('1991 official winner notice increases only winner-name coverage for seven staged districts',async()=>{
 const r=await C.loadExpansionCoverage('national-assembly',1991,norm,fetcher);
 assert.equal(r.all.officialWinnerNoticeEvidence.winners,26);
 assert.equal(r.all.officialWinnerNoticeEvidence.districts,7);
 assert.equal(r.all.officialWinnerNoticeEvidence.completeCandidateRoster,false);
 assert.equal(r.all.metrics.find(m=>m.label==='区域当选人姓名').complete,217);
 for(const [county,n] of [['南投县',6],['云林县',8],['嘉义县',6],['嘉义市',3],['原台南县',11]]){
  const e=r.counties.find(e=>e.county===county);
  assert.equal(e.metrics.find(m=>m.label==='区域当选人姓名').complete,n);
  assert.equal(e.metrics.find(m=>m.label==='区域候选人完整票表').complete,0);
  assert.equal(e.officialWinnerNoticeEvidence.winners,county==='南投县'?3:county==='原台南县'?6:n);
  if(county==='云林县'){
   assert.equal(e.officialWinnerNoticeEvidence.genderFields,8);
   assert.equal(e.officialWinnerNoticeEvidence.genderConflicts,0);
   assert.ok(e.coverageNotes.some(note=>note.includes('早期男值为转录误差')));
  }
 }
});
test('winner notice refuses changed source votes',async()=>{
 const bad=async p=>{const response=await fetcher(p);if(!p.includes('1991-assembly-gazette-winners-page49/evidence.json'))return response;const v=await response.json();v.records[0].votes++;return {ok:true,json:async()=>v}};
 await assert.rejects(()=>C.loadExpansionCoverage('national-assembly',1991,norm,bad),/首次当选公告补证核验失败/);
});
