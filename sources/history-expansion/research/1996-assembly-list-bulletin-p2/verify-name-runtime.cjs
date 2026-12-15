'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const p = require('./name-intake.json');
const base = process.argv[2];
const adapter = require(require('node:path').resolve(base, 'history-assembly-1996.js'));
const makeFetcher = (patched) => async (path) => ({ok:true,json:async () => {
  const d = JSON.parse(fs.readFileSync(require('node:path').join(base,path),'utf8'));
  if (patched && path.endsWith('/national-assembly-1996-list-roster-staging.json')) {
    for (const c of p.changes) {
      const [,,g,,n] = c.pointer.split('/');
      const x = d.groups[Number(g)].candidates[Number(n)];
      assert.deepEqual([d.groups[g].ballot,d.groups[g].party,x.rank,x.name,x.elected,x.votes],[c.ballot,c.party,c.rank,c.expected,false,null]);
      x.name = c.value;
    }
  }
  return d;
}});
(async()=>{
  const old=adapter.workspaceSnapshot(await adapter.load(makeFetcher(false)));
  adapter.clearPending();
  const candidate=adapter.workspaceSnapshot(await adapter.load(makeFetcher(true)));
  for (const c of p.changes) {
    const [,,g,,n] = c.pointer.split('/');
    const x = candidate.listGroups[g].candidates[n];
    assert.equal(x.name,c.value);
    assert.equal(x.elected,false);
    x.name=c.expected;
  }
  assert.deepEqual(candidate,old);
  console.log('PASS: three names through the real 1996 loader; reversed snapshot matches all prior fields');
})().catch(e=>{console.error(e);process.exit(1)});
