const assert=require('node:assert/strict');
const evidence=require('../sources/history-expansion/research/1991-assembly-gazette-winners-page49/evidence.json');
const data=[require('../sources/history-expansion/national-assembly-1991-central-four-counties-secondary-staging.json'),require('../sources/history-expansion/national-assembly-1991-south-and-taichung-city-secondary-staging.json'),require('../sources/history-expansion/national-assembly-1991-five-counties-secondary-staging.json')];
const records=evidence.records;
assert.equal(records.length,26);
const groups=new Map();
for(const r of records){const hits=data.flatMap(f=>f.districts.filter(d=>d.county===r.county&&d.number===r.district).flatMap(d=>d.candidates.filter(c=>c.name===r.name&&c.number===r.ballotNumberInReference).map(c=>({c,d}))));assert.equal(hits.length,1);const {c,d}=hits[0];assert.equal(c.votes,r.votes);assert.equal(c.recommendedParty,r.recommendedParty);assert.equal(c.gender,r.gender);assert.equal(c.elected,true);assert.equal(c.officialWinnerNotice.referenceNumberOnly,true);assert.equal(c.electedVerification,'official-winner-notice-transcription');assert.equal(d.officialRosterStatus,'pending');groups.set(r.county+'|'+r.district,d);}
assert.equal(groups.size,7);
for(const d of groups.values()){assert.equal(d.officialWinnerRoster.count,d.partySeats.reduce((a,b)=>a+b,0));assert.equal(d.candidates.filter(c=>c.officialWinnerNotice).length,d.officialWinnerRoster.count);assert.equal(d.officialStatisticsStatus,'pending');}
assert.deepEqual(data.map(f=>f.districts.flatMap(d=>d.candidates).filter(c=>c.officialWinnerNotice?.source==='sources/history-expansion/research/1991-assembly-gazette-winners-page49/evidence.json').length),[17,6,3]);
console.log('PASS: 26 winners, 7 complete winner-only rosters; full candidate tables remain pending');
