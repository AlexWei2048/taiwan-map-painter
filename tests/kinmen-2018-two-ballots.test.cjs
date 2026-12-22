const test=require('node:test'),a=require('node:assert/strict'),V=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),g=require('../assets/village-geography.json'),fs=require('node:fs');
test('2018 Kinmen direct village table and pinned 37 reference polygons; only Wuqiu alias at code 09020060',()=>{
 for(const [o,n] of [['council',538],['township',135]]){
  const s=require('../assets/village-elections/2018-'+o+'-regional/09020.json'),p=V.shardGeometrySelection(g,s);
  a.deepEqual([s.units.length,s.units.reduce((n,u)=>n+u.votes.length,0)],[37,n]);a.deepEqual(V.validate(s),[]);a.deepEqual(R.reconcile(s).issues,[]);
  a.deepEqual([p.status,p.date,p.exactElectionDayBoundary],['historical_reference','2018-11-30',false]);a.equal(V.shardReferenceMatches(s,p.files.flatMap(k=>JSON.parse(fs.readFileSync(k)))).size,37);
  const u=s.units.find(u=>u.townCode==='09020060'&&u.nameOfficial==='大坵村');a.equal(u.townOfficial,'烏坵鄉');if(o==='township'){a.equal(u.contestId,'2018-township:金门县:regional:乌丘乡');a.equal(u.votes[0][1],96);}
  const wrong=structuredClone(s);wrong.office='mayor';a.equal(V.shardGeometrySelection(g,wrong).status,'boundary_pending');
  const bad=structuredClone(s);bad.units.find(u=>u.townCode==='09020060').townCode='09020010';a.ok(R.reconcile(bad).issues.length);
 }
});
