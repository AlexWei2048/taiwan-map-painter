const test = require('node:test');
const assert = require('node:assert/strict');
const archive = require('../assets/history-local-1994-council.json');
const evidence = require('../reports/1994-taipei-council-official-results-crosscheck-20261201.json');

test('1994 Taipei County official returns match all 145 archived candidates', () => {
  const districts = archive.districts.filter(d => d.county === '臺北縣');
  assert.equal(districts.length, 12);
  assert.equal(evidence.records.length, 12);
  const differences = [];
  let candidates = 0, elected = 0, votes = 0;
  for (const record of evidence.records) {
    const d = districts.find(x => x.number === record.district);
    assert.ok(d);
    assert.equal(record.candidates.length, d.candidates.length);
    for (const row of record.candidates) {
      const archived = d.candidates.find(c => c[0] === row[0]);
      assert.ok(archived);
      if (row[1] !== archived[1]) differences.push([record.district,row[0],row[1],archived[1]]);
      assert.deepEqual([row[0], ...row.slice(2)], [archived[0], ...archived.slice(2)]);
      candidates++;
      elected += Number(row[5]);
      votes += row[2];
    }
    assert.equal(record.candidates.reduce((sum,c) => sum+c[2],0), d.valid_votes);
  }
  assert.deepEqual(differences, [[5,2,'吳參寶','吳叁寶']]);
  assert.deepEqual({contests:districts.length,candidates,elected,votes}, evidence.totals);
  assert.deepEqual(evidence.totals, {contests:12,candidates:145,elected:65,votes:1217977});
});

test('two 1994 Taipei County non-incumbencies retain individual evidence', () => {
  for (const [number,ballot,name,votes] of [[11,3,'宋進財',1555],[12,2,'張金榮',905]]) {
    const d = archive.districts.find(d => d.county === '臺北縣' && d.number === number);
    const s = d.incumbent_sources[String(ballot)];
    assert.equal(s.value,false);
    assert.equal(s.original_name,name);
    assert.equal(s.votes,votes);
    assert.equal(s.ballot_number,ballot);
    assert.ok(s.source_url.startsWith('https://'));
    assert.ok(s.source_locator);
    assert.equal(s.additional_source,evidence.sourceUrl);
  }
});
