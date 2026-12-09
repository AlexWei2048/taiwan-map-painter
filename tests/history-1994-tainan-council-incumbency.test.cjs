'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const archive = require('../assets/history-local-1994-council.json');
const evidence = require('../sources/history-expansion/research/1994-tainan-city-incumbency/accepted-incumbency-followup-20261209.json');

test('1994 original Tainan council incumbencies follow dated attendance and official career records', () => {
  const districts = archive.districts.filter(district => district.county === evidence.county);
  assert.equal(districts.length, 6);
  assert.equal(districts.flatMap(district => district.candidates).length, 82);
  assert.equal(districts.reduce((sum, district) => sum + district.valid_votes, 0), 319048);
  assert.equal(districts.reduce((sum, district) => sum + district.seats, 0), 41);
  assert.deepEqual(evidence.records.map(row => row.value), [true, false]);
  for (const row of evidence.records) {
    const district = districts.find(entry => entry.number === row.district);
    const candidate = district.candidates.find(entry => entry[0] === row.ballot_number);
    assert.deepEqual([candidate[1], candidate[2], candidate[5]], [row.original_name, row.votes, row.elected]);
    const field = district.incumbent_sources[String(row.ballot_number)];
    assert.equal(field.value, row.value);
    assert.equal(field.source_url, row.source.url);
    assert.equal(field.source_sha256, row.source.sha256);
    assert.equal(field.corroboration_sha256, row.corroboration.sha256);
    assert.equal(field.election_date, evidence.election_date);
  }
});
