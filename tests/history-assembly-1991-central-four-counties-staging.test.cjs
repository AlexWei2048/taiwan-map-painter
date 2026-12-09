'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),base='../sources/history-expansion/national-assembly-1991-';
const d=require(base+'central-four-counties-secondary-staging.json'),s=require(base+'seat-distribution-staging.json'),p=[...require(base+'five-counties-secondary-staging.json').districts,...require(base+'east-islands-minority-secondary-staging.json').districts];
test('1991 four central counties preserve eight provisional results and never claim original verification',()=>{assert.equal(d.status,'secondary-candidate-results-staging');assert.equal(d.districts.length,8);assert.equal(d.totals.candidates,55);assert.equal(d.totals.elected,26);assert.equal(d.totals.validVotes,1016695);for(const g of d.districts){const ref=s.districts.find(x=>x.county===g.county&&x.number===g.number);assert.deepEqual(g.partySeats,ref.partySeats);assert.equal(g.candidates.reduce((n,c)=>n+c.votes,0),g.statistics.valid_votes);assert.equal(g.statistics.ballots_cast,g.statistics.valid_votes+g.statistics.invalid_votes);assert.ok(Math.abs(g.statistics.calculatedTurnout-g.statistics.publishedTurnout)<.011);assert.ok(g.candidates.every(c=>{const records=require('../sources/history-expansion/research/1991-assembly-gazette-winners-page49/evidence.json').records;const e=records.find(r=>r.county===g.county&&r.district===g.number&&r.name===c.name&&r.ballotNumberInReference===c.number);return c.incumbent===null&&(e?((c.officialWinnerNotice?.genderConflict===true?(['許恒慈','蘇治洋'].includes(c.name)&&c.gender===null&&c.officialWinnerNotice.genderAsTranscribed===e.gender&&c.officialWinnerNotice.genderFromRegistration==='女'&&e.gender==='男'):c.gender===e.gender)&&c.recommendedParty===e.recommendedParty&&c.votes===e.votes&&c.elected===true&&c.electedVerification==='official-winner-notice-transcription'&&c.officialWinnerNotice?.referenceNumberOnly===true):(c.gender===null&&c.recommendedParty===null&&c.electedVerification==='secondary-only'&&!c.officialWinnerNotice));}));assert.equal(g.officialTownScope,null);assert.equal(g.townReturns,null);assert.equal(g.officialRosterStatus,'pending');assert.ok(!p.some(x=>x.county===g.county&&x.number===g.number));} });

test('two Yunlin gender corrections preserve the earlier transcription and original folios',()=>{
 const rows=d.districts.flatMap(g=>g.candidates).filter(c=>c.officialWinnerNotice?.genderRecheck);
 assert.deepEqual(rows.map(c=>[c.name,c.officialWinnerNotice.genderRecheck.printedPage]),[['許恒慈',51],['蘇治洋',52]]);
 for(const c of rows){
  assert.equal(c.gender,'女');
  assert.equal(c.officialWinnerNotice.genderAsTranscribed,'女');
  assert.equal(c.officialWinnerNotice.genderFromRegistration,'女');
  assert.equal(c.officialWinnerNotice.previousGenderTranscription,'男');
  assert.equal(c.officialWinnerNotice.genderConflict,false);
 }
});
