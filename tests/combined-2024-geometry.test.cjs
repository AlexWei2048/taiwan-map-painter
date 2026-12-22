'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../history-village-core.js'),registry=require('../assets/village-geography.json');
const csv=(b,f)=>require('node:zlib').gunzipSync(require('node:fs').readFileSync(require('node:path').resolve(__dirname,'../sources/villages/raw/2024',b,f+'.csv.gz'))).toString().trim().split(/\r?\n/).map(s=>s.replaceAll('"','').split(','));
const code=r=>r[0]+r[1]+r[3]+r[4];
for(const ballot of ['plains','mountain'])test('2024 '+ballot+' named combined polygons reconcile with original CEC base and profile',()=>{
 const names=new Map(csv(ballot,'elbase').map(r=>[code(r),r[5]]));
 const profiles=new Map(csv(ballot,'elprof').filter(r=>r[5]==='0000').map(r=>[code(r),r.slice(6,10).map(Number)]));
 for(const [i,county] of ['09020','10004','10007','10016','64000'].entries()){
  const s=require('../assets/village-elections/2024-legislative-'+ballot+'/'+county+'.json');
  const plan=C.shardGeometrySelection(registry,s);
  assert.equal(plan.date,'2023-09-28');
  const fs=plan.files.flatMap(f=>require('../'+f)).filter(f=>f.county===s.county);
  const groups=C.shardCombinedReferences(s,fs),single=C.shardReferenceMatches(s,fs);
  assert.equal(groups.size,(ballot==='plains'?[6,1,2,6,78]:[6,1,3,7,70])[i]);
  const seen=new Set([...single.values()].map(f=>f.id));
  for(const [key,f] of groups){
   const u=s.units.find(v=>v.id===key);
   assert.equal(names.get(u.sourceCode),u.nameOfficial);
   assert.deepEqual(profiles.get(u.sourceCode),['valid_votes','invalid_votes','ballots_cast','registered_voters'].map(k=>u.statistics[k]));
   assert.equal(u.votes.reduce((n,v)=>n+v[1],0),u.statistics.valid_votes);
   assert.equal(f.memberIds.length,u.memberSourceCodes.length);
   for(const [j,c] of u.memberSourceCodes.entries()){
    assert.equal(names.get(c),u.nameOfficial.split('、')[j]);
    if(profiles.has(c))assert.deepEqual(profiles.get(c),[0,0,0,0],c);
    assert.ok(!seen.has(f.memberIds[j]));seen.add(f.memberIds[j]);
   }
  }
 }
});
test('reject changed names, member codes, overlapping votes and ambiguous source rows',()=>{
 const s=require('../assets/village-elections/2024-legislative-plains/09020.json');
 const fs=require('../assets/village-history/2023-09-28/09020.json');
 for(const mutate of [(u,g)=>u.votes[0][1]++,(u,g)=>u.statistics.registered_voters++,(u,g)=>g.nameOfficial='错误',(u,g)=>g.memberSourceCodes.reverse(),(u,g,t)=>t.units.push({...u})]){
  const t=structuredClone(s),g=t.units.find(u=>u.unitType==='combined');
  mutate(t.units[0],g,t);assert.equal(C.shardCombinedReferences(t,fs).has(g.id),false);
 }
});
for(const ballot of ['plains','mountain'])test('Chiayi '+ballot+' preserves both 0A01 district totals, rejects overlapping village votes',()=>{
 const s=require('../assets/village-elections/2024-legislative-'+ballot+'/10020.json');
 const fs=require('../assets/village-history/2023-09-28/10020.json');
 const names=new Map(csv(ballot,'elbase').map(r=>[code(r),r[5]]));
 const profiles=new Map(csv(ballot,'elprof').filter(r=>r[5]==='0000').map(r=>[code(r),r.slice(6,10).map(Number)]));
 for(const u of s.units){
  assert.equal(names.get(u.sourceCode),u.nameOfficial);
  assert.deepEqual(profiles.get(u.sourceCode),['valid_votes','invalid_votes','ballots_cast','registered_voters'].map(k=>u.statistics[k]));
  assert.equal(u.votes.reduce((n,v)=>n+v[1],0),u.statistics.valid_votes);
 }
 const groups=C.shardCombinedReferences(s,fs);
 assert.deepEqual([...groups.values()].map(f=>f.memberIds.length),[39,45]);
 assert.equal(C.shardReferenceMatches(s,fs).size,0);
 const bad=structuredClone(s);bad.units[0].statistics.registered_voters++;
 assert.equal(C.shardCombinedReferences(bad,fs).size,0);
});
