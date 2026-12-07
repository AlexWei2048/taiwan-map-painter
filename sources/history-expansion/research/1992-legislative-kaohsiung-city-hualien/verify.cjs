const assert = require('node:assert/strict');
const fs = require('node:fs');
const p = require('node:path');
const root = p.resolve(process.argv[2] || p.join(__dirname, '../../../..'));
const file = (f) => require(p.join(root, f));
const {districts, hualien} = require('./evidence.json');
const {candidacies, contests} = file('assets/history-legislative-1992.json');
const local = file('assets/history-legislative-1992-local.json').ballots.regional.districts;
const meta = file('assets/history-legislative-candidates.js')[1992].candidates;
const groups = new Set();
let names = 0, winners = 0;
for (const d of districts) {
  const records = candidacies.filter(c => c.contest_id === d.id).sort((a,b)=>Number(a.ballot_number)-Number(b.ballot_number));
  const lr = local.find(a=>a.county === '高雄市' && d.id.endsWith(':' + a.district));
  const contest = contests.find(c=>c.contest_id === d.id);
  assert.equal(d.nominees.length, records.length);
  assert.deepEqual(d.nominees.map(row=>[row[0],row[2]]), records.map(c=>[Number(c.ballot_number),c.candidate_name]));
  assert.deepEqual(d.adminAreas.map(row=>row[1]).sort(), lr.towns.map(row=>row[0]).sort());
  for (const [,name] of d.adminAreas) { assert.ok(!groups.has(name)); groups.add(name); }
  names += records.length;
  assert.equal(d.winners.length, contest.seats);
  assert.deepEqual(d.winners.map(w=>w[0]).sort((a,b)=>a-b), records.filter(c=>c.elected_official).map(c=>Number(c.ballot_number)));
  for (const [no, gender, group, votes] of d.winners) {
    const c = records.find(c=>Number(c.ballot_number)===no);
    assert.equal(c.votes, votes);
    assert.equal(meta[c.candidacy_id][0], gender);
    assert.equal(c.party_name, group === '中國國民黨' ? '中国国民党' : '民主进步党');
    winners++;
  }
}
const h = contests.find(c=>c.contest_id===hualien.contestId);
assert.equal(h.seats, hualien.seatsAsDocumented);
assert.deepEqual(candidacies.filter(c=>c.contest_id===hualien.contestId && c.elected_official).map(c=>c.candidate_name),['谢深山','黄信介']);
assert.deepEqual([names,winners,groups.size],[27,12,11]);
console.log('27 original ballot/name pairs, 12 winners/votes/genders/party-labels, 11 named reporting districts, and final Hualien seats checked.');
