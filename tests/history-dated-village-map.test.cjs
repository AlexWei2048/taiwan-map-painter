const test=require('node:test'),assert=require('node:assert/strict'),V=require('../history-village-core.js');
const registry=require('../assets/village-geography.json'),manifest=require('../assets/village-elections/manifest.json');
const read=p=>require('../'+p);
test('Historical reference layers are restricted to the relevant dates and ballots and preserve previous matches',()=>{
 const prior={...registry,versions:registry.versions.filter(v=>!v.version.startsWith('atlas-'))};
 const stats={};let gains=0,groups=0;
 for(const d of manifest.datasets)for(const e of d.counties){
  const s=read(e.file),plan=V.shardGeometrySelection(registry,s);
  const old=V.shardGeometrySelection(prior,s);
  if(!plan.version?.startsWith('atlas-')){assert.deepEqual(plan,old);continue}
  assert.equal(plan.status,'historical_reference');assert.ok(plan.date<=s.electionDate);
  const f=plan.files.flatMap(read),prev=old.files.flatMap(read).filter(x=>x.county===s.county);
  assert.ok(f.every(x=>x.county===s.county&&x.id.startsWith(x.townId)&&x.id!=='10013280006'&&x.d.endsWith('Z')&&x.box.every(Number.isFinite)));
  assert.equal(new Set(f.map(x=>x.id)).size,f.length);
  const m=V.shardReferenceMatches(s,f),b=V.shardCombinedReferences(s,f);
  const a=V.shardReferenceMatches(s,prev),c=V.shardCombinedReferences(s,prev);
  for(const id of a.keys())assert.ok(m.has(id),id);
  for(const id of c.keys())assert.ok(b.has(id),id);
  for(const [id,x] of m){
   const p=id.split(':');if(p.length===5)assert.equal(x.id,p[0]+p[1]+p[3]+p[4].slice(-3),id);
   assert.ok(!b.has(id));
  }
  gains+=m.size-a.size;groups+=b.size-c.size;
  stats[d.id]=(stats[d.id]||0)+m.size;
 }
 assert.deepEqual(stats,{'2014-mayor-regional':177,'2016-president-regional':7794,'2020-president-regional':7706,'2022-mayor-regional':7724,'2022-township-regional':3219});
 assert.deepEqual([gains,groups],[271,23]);
});
