const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),V=require('../history-village-core.js');
const registry=require('../assets/village-geography.json'),p=require('../reports/research-handoffs/20261225-kaohsiung2016-union-resolution/proof.json'),prior=require('../reports/research-handoffs/20261225-indigenous2016-kaohsiung-changhua-groups/proof.json');
const read=path=>fs.readFileSync(require('node:path').resolve(__dirname,'..',path));const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
test('2016 高雄三组原图精确并集，保留既有332单独及52整组、旧票不拆',()=>{
 const bytes=read(p.params.view.file),features=JSON.parse(bytes);assert.equal(sha(bytes),p.newFileSHA);assert.equal(features.length,388);assert.equal(sha(JSON.stringify(features.filter(x=>!p.shapes.some(y=>x.id===y.id)))),p.keptFeaturesSHA256);
 for(const old of prior.views['64000'].shapes)assert.deepEqual(features.find(f=>f.id===old.id),old);
 for(const ballot of ['plains','mountain']){
  const raw=read('assets/village-elections/2016-legislative-'+ballot+'/64000.json');assert.equal(sha(raw),p.sourceDigests[ballot]);const s=JSON.parse(raw),plan=V.shardGeometrySelection(registry,s);assert.equal(plan.sha256,p.newFileSHA);assert.equal(plan.date,'2015-10-01');assert.equal(plan.exactElectionDayBoundary,false);const b=V.shardCombinedReferences(s,features);assert.equal(b.size,55);assert.equal(V.shardReferenceMatches(s,features).size,332);
  for(const row of p.cases[ballot+'-64000']){const u=s.units.find(x=>x.id===row.id),shape=p.shapes.find(x=>x.reportingId===row.id),g=b.get(row.id);assert.ok(g?.wholeGroupOnly);assert.deepEqual(g.memberIds,shape.memberIds);assert.deepEqual(u.votes,row.votes);assert.deepEqual(u.statistics,row.statistics);assert.ok(!features.some(x=>shape.memberIds.includes(x.id)));}assert.ok(!b.has('64:000:01:260:A003'));
  const changed=structuredClone(s);changed.units.find(x=>x.id===p.cases[ballot+'-64000'][0].id).votes[0][1]++;assert.equal(V.shardCombinedReferences(changed,features).size,0);
  const bad=structuredClone(features);bad.find(x=>x.id===p.shapes[0].id).d+='M0,0L1,0L0,1Z';assert.equal(V.shardCombinedReferences(s,bad).size,0);
 }
});

test('updated exact geometry asset uses an isolated cache key',()=>{const js=read('history-villages.js').toString();assert.ok(js.includes("path==='assets/village-history/2015-10-01/64000-2016-indigenous-whole-groups.json'?'?v=20261225-kaohsiung2016-union-v1':'?v=20261212-historical1'"));});
