const test = require('node:test');
const assert = require('node:assert/strict');
const archive = require('../sources/history-expansion/national-assembly-by-elections-staging.json');
const evidence = require('../sources/history-expansion/research/1999-assembly-by-election-official-yilan/evidence.json');
test('1999 Yilan assembly by-election original return reconciles without promoting staged statistics', () => {
  const row = archive.records.find(r => r.date === '1999-03-27' && r.county === '宜蘭縣' && r.district === '第一選舉區');
  assert.equal(archive.status, 'source-staging-not-public');
  assert.deepEqual(row.candidates.map(c => c.gender), ['男','女']);
  assert.equal(row.townVotes.length, 6);
  assert.deepEqual(row.townVotes, evidence.main_verification.town_votes);
  for (const candidate of row.candidates) {
    assert.equal(row.townVotes.reduce((s,t) => s + t.candidates.find(c => c.number === candidate.number).votes, 0), candidate.votes);
    assert.equal(candidate.incumbent, null);
  }
  assert.equal(row.candidates.reduce((s,c) => s+c.votes,0),39621);
  assert.equal(row.statistics.registered_voters,154543);
  assert.equal(row.statistics.ballots_cast,39973);
  assert.equal(row.statistics.invalid_votes,352);
  assert.equal(row.verification,'official-votes-and-winners; other-fields-secondary');
  assert.ok(row.townVotes.every(t => !('statistics' in t)));
});

test('1999 Yilan town evidence is displayed in coverage, not counted twice or upgraded to full original statistics',()=>{const C=require('../history-coverage.js'),v=C.assemblyByElectionCoverage(archive),year=v.results[v.years.indexOf(1999)],row=v.records.find(r=>r.county==='宜蘭縣');assert.equal(row.town,'verified');assert.equal(row.sourceReview,'pending');assert.equal(year.all.townRows,12);assert.equal(year.all.metrics.find(x=>x.label==='分乡镇候选人票表').complete,1);assert.equal(year.all.metrics.find(x=>x.label==='公告核对文字选区范围').complete,2);assert.equal(year.all.status,'partial');assert.equal(v.records.find(r=>r.county==='臺南市').town,'pending');const bad=JSON.parse(JSON.stringify(archive));bad.records.find(r=>r.county==='宜蘭縣').townVotes[0].candidates[0].votes++;assert.throws(()=>C.assemblyByElectionCoverage(bad),/分乡候选票/);});
