const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),crypto=require('crypto');
const C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),registry=require('../assets/village-geography.json');
for(const ballot of ['plains','mountain'])test('Chiayi 2016 A001 '+ballot+' whole districts only',()=>{
 const s=require('../assets/village-elections/2016-legislative-'+ballot+'/10020.json');
 assert.deepEqual(C.validate(s),[]);assert.deepEqual(R.reconcile(s).issues,[]);
 const plan=C.shardGeometrySelection(registry,s);
 assert.equal(plan.exactElectionDayBoundary,false);
 const bytes=fs.readFileSync(plan.files[0]);
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),plan.sha256);
 const g=JSON.parse(bytes),groups=C.shardCombinedReferences(s,g);
 assert.equal(C.shardReferenceMatches(s,g).size,0);
 assert.deepEqual([...groups.values()].map(x=>x.memberIds.length),[39,45]);
 const party=require('../assets/village-elections/2016-legislative-party/10020.json'),m=C.shardReferenceMatches(party,g);
 for(const [i,u] of s.units.entries()){
  const f=groups.get(u.id);assert.ok(f.d);assert.equal(f.reportingLevel,'town');
  const rows=party.units.filter(v=>v.townCode===u.townCode);
  assert.deepEqual(new Set(rows.map(v=>v.nameOfficial)),new Set(u.nameOfficial.split('、')));
  assert.deepEqual(new Set(rows.map(v=>m.get(v.id).id)),new Set(f.memberIds));
  const r=C.result(u,s.candidates,{basis:'party'});
  assert.equal(r.chosen.votes,(ballot==='plains'?[18,24]:[57,23])[i]);
  assert.equal(r.chosen.party,['中国国民党','民主进步党'][i]);
 }
 for(const key of ['nameOfficial','townCode','originalReportingKey','unitType']){
  const bad=structuredClone(s);bad.units[0][key]='x';assert.equal(C.shardCombinedReferences(bad,g).size,0);
 }
 const wrong=structuredClone(g);wrong[0].nameOfficial='x';assert.equal(C.shardCombinedReferences(s,wrong).size,0);
 assert.equal(C.shardCombinedReferences(s,g.slice(1)).size,0);
});
