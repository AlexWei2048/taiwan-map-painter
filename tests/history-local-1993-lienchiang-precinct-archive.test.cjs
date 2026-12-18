'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const local = require('../history-local.js');
const shard = require('../assets/history-local-1993.json');
const archive = require('../assets/historical-election-returns/1993-lienchiang-mayor.json');
const precise = {year:1993, office:'mayor', county:'连江县', area:'连江县'};

test('Lienchiang precinct download is scoped to the county mayor result in 1993', () => {
  const download = local.regularPrecinctDownload(precise);
  assert.equal(download.path,'assets/historical-election-returns/1993-lienchiang-mayor.json');
  assert.equal(download.count,7);
  for (const other of [{year:1997},{office:'council'},{county:'金门县',area:'金门县'},{area:'南竿乡'},{area:''}]) {
    assert.equal(local.regularPrecinctDownload({...precise,...other}),null);
  }
  const ui = readFileSync(join(__dirname,'../history-2022.js'),'utf8');
  assert.match(ui,/if\(!legislativeMode&&!presidentialMode\)appendLocalPrecinctDownload\(\{year:actualYear,office:kind,county:f\.county,area:f\.name\}\)/);
  assert.match(ui,/el\('historyDialogMessage'\)\.append\(' · '\+archive\.count\+' 个投开票所（跨村合组保留） ',link\)/);
});

test('Lienchiang seven precincts reconcile at every level without exposing ticket controls', () => {
  const fields = ['registered_voters','ballots_cast','valid_votes','invalid_votes'];
  const sum = rr => fields.map(k=>rr.reduce((s,r)=>s+r[k],0));
  const rows = archive.precincts;
  assert.deepEqual(rows.map(x=>x.station),['0001','0002','0003','0004','0005','0006','0007']);
  assert.equal(new Set(rows.flatMap(x=>x.villagesAsPrinted)).size,22);
  for (const r of rows) {
    assert.equal(r.scope,'combined-villages');
    assert.ok(r.villagesAsPrinted.length>1);
    assert.equal(r.votes[0],r.valid_votes);
    assert.equal(r.valid_votes+r.invalid_votes,r.ballots_cast);
    assert.ok(r.ballots_cast<=r.registered_voters);
    assert.ok(!('villageId' in r));
  }
  const contest=shard.contests.find(x=>x.contest_id===archive.contestId);
  assert.deepEqual(sum(rows),fields.map(k=>contest[k]));
  for (const t of shard.townProfiles.filter(x=>x.office==='mayor'&&x.county==='连江县')) {
    assert.deepEqual(sum(rows.filter(r=>r.town===t.town)),fields.map(k=>t[k]));
  }
  assert.doesNotMatch(JSON.stringify(archive),/已領未投|领票未投|issued_not_cast|unused_ballots|ballots_issued/);
});
