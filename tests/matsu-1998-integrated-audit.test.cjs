const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),p=require('node:path'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs');
const read=x=>JSON.parse(fs.readFileSync(p.join(__dirname,'..',x)));
test('1998 Lienchiang original council groups pass formal parent reconciliation without changing any vote or four-statistic value',()=>{
 const s=read('assets/village-elections/1998-council-regional/09007.json');
 a.deepEqual(C.validate(s),[]);const result=R.reconcile(s);a.deepEqual(result.issues,[]);a.ok(result.checks>0);
 a.equal(s.units.length,8);a.equal(s.units.filter(x=>x.unitType==='combined').length,7);
 a.equal(s.units.reduce((n,u)=>n+u.votes.length,0),42);a.equal(s.units.reduce((n,u)=>n+Object.values(u.statistics).filter(Number.isSafeInteger).length,0),32);
 for(const mutate of [x=>x.units[1].votes[0][1]++,x=>x.units[1].statistics.registered_voters++,x=>x.units[1].originalScopeLabel='介壽村',x=>x.historicalReferenceScope.scopeEvidenceSHA256='0'.repeat(64),x=>x.units[1].unitType='village']){
  const x=structuredClone(s);mutate(x);a.ok(R.reconcile(x).issues.length>0);
 }
});
test('1998 Lienchiang manifest records original combined reporting without doubled individual villages and cache revision is scoped',()=>{
 const m=read('assets/village-elections/manifest.json');
 for(const [id,want] of [['1998-council-regional',[8,1,7]],['1998-township-regional',[4,1,3]]]){
  const row=m.datasets.find(x=>x.id===id).counties.find(x=>x.code==='09007');
  a.deepEqual([row.units,row.villages,row.combined],want);
 }
 const ui=fs.readFileSync(p.join(__dirname,'..','history-villages.js'),'utf8');
 a.ok(ui.includes("['assets/village-elections/1998-council-regional/09007.json','assets/village-elections/1998-township-regional/09007.json'].includes(entry.file)?'?v=20261225-matsu1998-group-v1'"));
 a.ok(ui.includes('manifest.json?v=20261224-verified-indigenous-v8-matsu1992-group-v1-matsu1998-group-v1'));
});
