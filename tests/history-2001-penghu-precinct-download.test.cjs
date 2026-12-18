const test = require('node:test');
const assert = require('node:assert/strict');
const legislative = require('../history-legislative.js');
const local = require('../history-local.js');
test('2001 Penghu vote-only downloads apply to their own county and office', () => {
  const l={year:2001,office:'legislative',ballot:'regional',county:'澎湖县',town:'',scope:'county'};
  const m={year:2001,office:'mayor',county:'澎湖县',area:'澎湖县'};
  const a=legislative.regionalPrecinctDownload(l), b=local.regularPrecinctDownload(m);
  assert.match(a.path,/2001-penghu-legislative-regional\.json$/);
  assert.match(b.path,/2001-penghu-mayor\.json$/);
  for (const d of [a,b]) { assert.equal(d.count,110); assert.match(d.label,/逐所候选人票数/); }
  for (const x of [{ballot:'plains'},{scope:'district'},{town:'马公市'},{county:'连江县'}]) assert.equal(legislative.regionalPrecinctDownload({...l,...x}),null);
  for (const x of [{office:'council'},{area:'马公市'},{year:2004}]) assert.equal(local.regularPrecinctDownload({...m,...x}),null);
  assert.equal(legislative.regionalPrecinctDownload({...l,year:2004}).count,111);
  assert.equal(legislative.regionalPrecinctDownload({...l,year:1998}).count,110);
  assert.equal(local.regularPrecinctDownload({year:1993,office:'mayor',county:'连江县',area:'连江县'}).count,7);
});
