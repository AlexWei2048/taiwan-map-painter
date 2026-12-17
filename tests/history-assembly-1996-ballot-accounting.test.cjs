'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {createHash} = require('node:crypto');
const {resolve} = require('node:path');
const read = name => readFileSync(resolve(__dirname, '..', name));
const file = 'sources/history-expansion/national-assembly-1996-regional-raw-reconciled.json';
const proofDir = 'sources/history-expansion/research/1996-assembly-taipei-county-original-towns/';
const core = ['registered_voters', 'ballots_cast', 'valid_votes', 'invalid_votes'];
const optional = ['issued_not_cast', 'issued_ballots', 'unused_ballots'];
const keys = [...core, ...optional];

test('1996 Taipei County regional ballot accounting preserves the three distinct original quantities', () => {
  const source = JSON.parse(read(file));
  const proof = JSON.parse(read(proofDir + 'accounting-intake.json'));
  assert.equal(source.date, '1996-03-23');
  assert.equal(source.ballot, 'regional');
  assert.equal(createHash('sha256').update(read(proofDir + 'original-taipei-county.pdf')).digest('hex'), proof.sourceDigest);
  const districts = source.districts.filter(entry => entry.countyCode === '03|001');
  assert.equal(districts.length, 7);
  const units = new Map(districts.flatMap(d => [[d.code, d], ...d.towns.map(t => [t.code, t])]));
  assert.equal(units.size, 36);
  const county = Object.fromEntries(keys.map(k => [k, 0]));
  let explicitZeros = 0;
  const seen = new Set();
  for (const e of proof.rows) {
    const row = units.get(e.code);
    assert.ok(row, e.code);
    assert.ok(!seen.has(e.code), e.code);
    seen.add(e.code);
    for (const k of core) assert.equal(row[k], e.unchangedCore[k], e.code + ' ' + k);
    for (const k of optional) {
      assert.ok(Object.hasOwn(row, k), 'missing original field: ' + e.code + ' ' + k);
      assert.equal(row[k], e.optionalDeltas[k].value, e.code + ' ' + k);
      explicitZeros += Number(row[k] === 0);
    }
    assert.equal(row.valid_votes + row.invalid_votes, row.ballots_cast);
    assert.equal(row.ballots_cast + row.issued_not_cast, row.issued_ballots);
    assert.equal(row.issued_ballots + row.unused_ballots, row.registered_voters);
  }
  assert.equal(seen.size, units.size);
  assert.equal(explicitZeros, 18);
  for (const d of districts) for (const k of keys) {
    assert.equal(d.towns.reduce((n, t) => n + t[k], 0), d[k], d.code + ' ' + k);
    county[k] += d[k];
  }
  assert.deepEqual(county, proof.countyControlOnly);
});
