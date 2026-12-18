const assert = require('node:assert/strict');
const test = require('node:test');
const towns = ['马公市', '湖西乡', '白沙乡', '西屿乡', '望安乡', '七美乡'];
const end = [44, 67, 82, 94, 104, 110];
for (const [office, name, formalName, countyVotes] of [
  ['legislative', 'legislative-regional', 'legislative', [5519, 1022, 21534, 330, 11617]],
  ['mayor', 'mayor', 'local', [22094, 14477, 3364]],
]) {
  test('2001 Penghu ' + office + ': original precincts reconcile to all six towns and county', () => {
    const a = require('../assets/historical-election-returns/2001-penghu-' + name + '.json');
    const baseline = require('../assets/history-' + formalName + '-2001.json');
    assert.equal(a.office, office);
    assert.equal(a.electionDate, '2001-12-01');
    assert.equal(a.precincts.length, 110);
    assert.equal(a.candidates.length, countyVotes.length);
    for (const source of Object.values(a.sources)) assert.match(source.sha256, /^[a-f0-9]{64}$/);
    a.precincts.forEach((p, i) => {
      assert.equal(p.station, String(i + 1).padStart(4, '0'));
      assert.equal(p.town, towns[end.findIndex(n => i + 1 <= n)]);
      assert.equal(p.scope, 'polling-place-only');
      assert.deepEqual(Object.keys(p), ['station','town','scope','votes','printedSubtotal']);
      assert.equal(p.votes.length, countyVotes.length);
      assert.ok(p.votes.every(n => Number.isSafeInteger(n) && n >= 0));
      assert.equal(p.votes.reduce((s,n)=>s+n,0), p.printedSubtotal);
    });
    const sums = rs => a.candidates.map((_,i) => rs.reduce((s,r)=>s+r.votes[i],0));
    const formal = (level, town='') => a.candidates.map(({number}) => {
      const rows=baseline.rows.filter(r=>r.type===office && r.electorate==='regional' && r.county===a.county && r.level===level && String(r.number)===String(number) && (!town || r.town===town));
      assert.equal(rows.length,1, `${office} ${level} ${town} #${number}`);
      return rows[0].votes;
    });
    for (const town of towns) assert.deepEqual(sums(a.precincts.filter(p=>p.town===town)),formal('town',town),town);
    assert.deepEqual(sums(a.precincts),countyVotes);
    assert.deepEqual(sums(a.precincts),formal('county'));
  });
}
