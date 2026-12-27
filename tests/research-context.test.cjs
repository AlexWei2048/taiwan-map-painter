'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {historicalContext}=require('../history-by-election-core.js');
const {contests}=require('../assets/history-by-elections.json');
const {items}=require('../assets/research-checks.json');
test('Context is scoped to exact historical contests and never changes the source returns',()=>{
 const original=JSON.stringify(contests),groups={};
 for(const c of contests){
  const match=historicalContext(c.id);
  if(!match)continue;
  const [pr,title,body,label,url]=match;
  assert.match(url,/^https:\/\/[a-z.]+\.gov\.tw\//);
  assert(title&&body&&label&&items[pr].use);(groups[pr]??=[]).push(c);
 }
 assert.deepEqual(Object.fromEntries(Object.entries(groups).map(([n,v])=>[n,v.length])),{108:13,547:5,548:2,550:2});
 assert.equal(groups[547].reduce((a,c)=>a+c.scheduledSeats,0),18);
 assert(groups[547].every(c=>!c.turnout&&historicalContext(c.id)[2].includes('32.07%')));
 assert.equal(historicalContext('by:council:2004-07-17:高雄市:1'),null);
 assert.equal(historicalContext('by:township:2003-02-16:彰化县:線西鄉'),null);
 assert.equal(JSON.stringify(contests),original);
});
test('Separate statutory seats from voting, preserve the five unresolved questions',()=>{
 const quota=items[299].references.at(-1).rows;
 assert.equal(quota.length,9);assert.equal(quota.reduce((s,r)=>s+r[1],0),29);
 const code=require('node:fs').readFileSync(require.resolve('../history-coverage.js'),'utf8');
 assert(code.includes('const seats='+JSON.stringify(quota)));
 for(const n of [108,299,547,548,550]){
  assert.equal(items[n].kind,'held');assert.equal(items[n].sources.length,2);
 }
});
