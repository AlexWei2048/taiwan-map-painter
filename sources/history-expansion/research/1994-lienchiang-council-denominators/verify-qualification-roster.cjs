const assert = require('node:assert/strict');
const fs = require('node:fs');
const e = require('./qualification-roster.json');
const c = JSON.parse(fs.readFileSync('assets/history-local-1994-council.json'));
const t = JSON.parse(fs.readFileSync('assets/history-local-1994.json'));
const cRows = c.districts.filter(d => d.county === e.county);
assert.equal(cRows.length, e.council.length);
assert.equal(e.council.flatMap(d => d.qualified_preliminary_order).length,e.final_pass_counts.county_council);
assert.equal(e.township.length,e.final_pass_counts.township_head);
assert.equal(new Set(e.council.flatMap(d=>d.qualified_preliminary_order)).size,15);
for (const d of e.council) {
  assert.deepEqual([...d.qualified_preliminary_order].sort(),[...d.ballot_order].sort());
  const a=cRows.find(row=>row.number===d.district);
  assert.equal(a.scope,d.town);
  assert.deepEqual(a.candidates.map(row=>row.slice(0,2)),d.ballot_order.map((name,i)=>[i+1,name]));
}
for (const d of e.township) {
  const rows=t.candidacies.filter(r=>r.contest_id==='1994-township:连江县:regional:'+d.repo_town);
  assert.deepEqual(rows.map(r=>r.candidate_name_official),[d.qualified_preliminary_name]);
  assert.equal(d.ballot_number_observed,null);
}
console.log('4 county-council districts / 15 candidate names and ballot positions / 4 township-head names: matched. No voting results asserted.');
