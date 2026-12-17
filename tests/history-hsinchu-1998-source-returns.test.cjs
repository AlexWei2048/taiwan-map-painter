'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { resolve } = require('node:path');
const root = resolve(__dirname, '..');
test('pinned 1998 Hsinchu CSV values reproduce the download exactly', () => {
 const stdout = execFileSync('python3', ['scripts/build_1998_hsinchu_source_returns.py', '--check'], { cwd: root, encoding: 'utf8' });
 const { contests, villageRows, villageVoteCells, townRows, townVoteCells } = JSON.parse(stdout);
 assert.deepEqual([contests, villageRows, villageVoteCells, townRows, townVoteCells], [24, 415, 2292, 7, 21]);
});
test('report grain cannot leak into the mapped or precinct layers', () => {
 const doc = require('../assets/village-historical-returns/1998-hsinchu-county.json');
 assert.equal(doc.coverage, 'source_reporting_units_download_only');
 for (const key of ['historicalGeographyVerified', 'includesMappedVillageIds', 'includesPollStatistics', 'includesPrecincts']) assert.equal(doc[key], false);
 const town = doc.contests.filter(c => c.level === 'town');
 assert.equal(town.length, 1);
 assert.match(town[0].contestId, /:mountain:第10选举区$/);
 assert.equal(town[0].parentValidVotes, 3261);
 assert.ok(town[0].units.every(row => row[1] === null));
 assert.ok(doc.contests.filter(c => c.level === 'village').every(c => c.units.every(row => row[1] !== null)));
 const villageManifest = require('../assets/village-elections/manifest.json');
 assert.ok(!JSON.stringify(villageManifest).includes('village-historical-returns/1998-hsinchu-county.json'));
});
