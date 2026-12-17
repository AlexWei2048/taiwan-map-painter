'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const root = path.resolve(__dirname, '..');
const dir = 'assets/village-precincts/';
const p = dir + '2026-council-';
const bytes = file => fs.readFileSync(path.join(root, file));
const load = file => JSON.parse(bytes(file));
const sha = buffer => crypto.createHash('sha256').update(buffer).digest('hex');
const fields = ['registered_voters', 'ballots_cast', 'valid_votes', 'invalid_votes'];
const tally = () => Object.fromEntries(fields.map(k => [k, 0]));
const add = (a, b) => fields.forEach(k => { a[k] += b[k]; });
const scope = {plains: [7, 8, 9, 10, 11], mountain: [12, 13, 14, 15, 16]};
const votesExpected = {plains: 928, mountain: 550};
const ids = b => scope[b].map(d => 'council:10014:' + String(d).padStart(2, '0'));
const wbHash = '6c13e69e43e10e5134ffd435e9a6ca612c752c8ff1c827fd6b03d07feb23d22c';
const study = '65c5692c3902049fa936c4e6ec173a6e0a34f4b8';
function audit() {
 const m = load(p + 'indigenous-10014-intake.json');
 const h = load('assets/history-2026.json');
 assert.deepEqual([m.schemaVersion, m.stationRows, m.voteCells, m.statisticsFields, m.districts], [1, 472, 1478, 1888, 10]);
 assert.deepEqual([m.newVillageVoteCells, m.newVillageMappings, m.newExactBoundaries], [0, 0, 0]);
 assert.equal(m.sourceHeads['806'], study);
 assert.equal(m.sourceWorkbook.sha256, wbHash);
 const raw = bytes(m.sourceWorkbook.path);
 assert.equal(sha(raw), m.sourceWorkbook.gzipSha256);
 assert.equal(sha(zlib.gunzipSync(raw)), wbHash);
 assert.deepEqual(Object.keys(m.groups).sort(), ['10014:mountain', '10014:plains']);
 const results = {};
 for (const [b, districts] of Object.entries(scope)) {
  const g = m.groups['10014:' + b];
  const file = p + b + '-10014.json';
  assert.equal(g.file, file);
  assert.equal(sha(bytes(file)), g.sha256);
  assert.deepEqual(g.contests, ids(b));
  const sh = load(file);
  assert.deepEqual([sh.schemaVersion, sh.dataset, sh.year, sh.date, sh.office, sh.countyCode, sh.ballot, sh.coverage, sh.noVillageAllocation],
   [2, '2026-council-' + b + '-10014', 2026, '2026-11-28', 'council', '10014', b, 'all_contests_in_county_ballot', true]);
  assert.deepEqual(sh.statisticsFields, fields);
  assert.deepEqual(sh.voteFields, ['candidateId', 'ballotNumber', 'votes', 'sourceColumn']);
  assert.deepEqual(sh.source.taitung, Object.fromEntries(Object.keys(sh.source.taitung).map(k => [k, m.sourceWorkbook[k]])));
  assert.equal(sh.source.taitung.sha256, wbHash);
  assert.equal(sh.source.taitung.sourceHead, study);
  const official = h.contests.filter(c => c.election_id === '2026-council' && c.contest_id.startsWith('council:10014:') && c.electorate === b);
  assert.deepEqual(official.map(c => c.contest_id).sort(), ids(b));
  const other = fs.readdirSync(path.join(root, dir)).filter(x => new RegExp('^2026-council-' + b + '(?:-[0-9]+)?[.]json$').test(x) && dir + x !== file);
  assert.ok(other.includes('2026-council-' + b + '.json'));
  for (const candidate of other) for (const row of load(dir + candidate).stations) {
   assert.ok(row.countyCode !== '10014' && !row.contestId.startsWith('council:10014:'), candidate + ' duplicate county');
  }
  const index = new Map(); let nVotes = 0;
  for (const [i, id] of ids(b).entries()) {
   const n = districts[i], contest = official.find(c => c.contest_id === id);
   const roster = h.candidacies.filter(c => c.contest_id === id);
   const byNo = new Map(roster.map(c => [Number(c.ballot_number), c]));
   assert.equal(byNo.size, roster.length);
   const sums = new Map(roster.map(c => [c.candidacy_id, 0]));
   const rows = sh.stations.filter(s => s.contestId === id), positions = new Set(), counters = tally();
   let contestVotes = 0;
   for (const s of rows) {
    assert.deepEqual([s.countyCode,s.unitId,s.scopeStatus,s.sourceKey], ['10014', null, 'source_scope_only_no_village_assignment', 'taitung']);
    assert.match(s.station, /^[0-9]{4}$/);
    assert.equal(typeof s.townOfficial, 'string');
    assert.ok(s.townOfficial.length > 0);
    assert.deepEqual(s.originalLabels,[s.originalVillageLabel]);
    const loc = s.sourceLocator, key = s.contestId + '/' + s.station;
    assert.ok(!index.has(key));
    assert.equal(loc.sheet, '第' + n + '選舉區');
    assert.ok(Number.isInteger(loc.row) && loc.row >= 4 && !positions.has(loc.row));
    assert.deepEqual(loc.continuationRows, []);
    index.set(key, s); positions.add(loc.row);
    const q = s.statistics;
    assert.deepEqual(Object.keys(q).sort(), [...fields].sort());
    for (const k of fields) assert.ok(Number.isSafeInteger(q[k]) && q[k] >= 0);
    assert.equal(q.valid_votes + q.invalid_votes, q.ballots_cast);
    assert.ok(q.ballots_cast <= q.registered_voters);
    assert.equal(s.votes.length, roster.length);
    const numbers = new Set(); let valid = 0;
    for (const [cid, no, v, col] of s.votes) {
     assert.equal(byNo.get(no)?.candidacy_id, cid);
     assert.ok(sums.has(cid) && !numbers.has(no));
     assert.ok(Number.isSafeInteger(v) && v >= 0);
     assert.equal(col, String.fromCharCode(67 + no));
     numbers.add(no); sums.set(cid, sums.get(cid) + v); valid += v; contestVotes++;
    }
    assert.equal(valid, q.valid_votes); add(counters, q);
   }
   assert.deepEqual(counters, Object.fromEntries(fields.map(k => [k, contest[k]])));
   assert.deepEqual({stationRows:rows.length, voteCells:contestVotes, statistics:counters}, g.districtControls[id]);
   for (const c of roster) assert.equal(sums.get(c.candidacy_id), c.votes, c.candidacy_id);
   nVotes += contestVotes;
  }
  assert.deepEqual([sh.stations.length,index.size,nVotes,g.stationRows,g.voteCells,g.statisticsFields],[236,236,votesExpected[b],236,votesExpected[b],944]);
  const printed = load(p + 'reporting-10014-' + b + '.json').units;
  const consumed = new Set();
  assert.equal(printed.length, 139);
  for (const unit of printed) {
   const q = tally();
   for (const ref of unit.stationEvidence) {
    const key = unit.contestId + '/' + ref.station, row = index.get(key);
    assert.ok(row && !consumed.has(key), key);
    assert.equal(row.townOfficial, unit.townOfficial);
    assert.ok(unit.originalMembers.includes(row.originalVillageLabel));
    assert.ok(ref.rows.includes(row.sourceLocator.row));
    consumed.add(key); add(q, row.statistics);
   }
   assert.deepEqual(q, unit.statisticsAfter);
  }
  assert.equal(consumed.size, index.size);
  results[b] = {rows: index.size, voteCells: nVotes, statisticsFields: g.statisticsFields, districts: districts.length, priorReportingUnitsReconciled: printed.length};
 }
 return results;
}
if (require.main === module) console.log(JSON.stringify(audit()));
module.exports = {audit};
