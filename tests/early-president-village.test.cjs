const pre2002=require('../reports/research-handoffs/20261223-taipei-pre2002-reference-supplement/pre2002-proof.json').scopes;
const {originalReferenceMatches}=require('./helpers/penghu-original-reference.cjs');
const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-village-core.js'),{reconcile}=require('../scripts/village-reconciliation.cjs'),M=require('../assets/village-elections/manifest.json'),G=require('../assets/village-geography.json');
for(const y of [1996,2000]) test(y+' presidential village original results, historical maps only',()=>{
 const d=M.datasets.find(x=>x.id===y+'-president-regional'),tot=[0,0,0,0,0,0];a.equal(d.counties.length,25);
 for(const e of d.counties){const s=require('../'+e.file),p=C.shardGeometrySelection(G,s);a.deepEqual(C.validate(s),[],e.file);a.deepEqual(reconcile(s).issues,[],e.file);const pre=s.countyCode==='63000'?pre2002[[s.year,s.office,s.ballot].join('-')]:null;const count=Object.keys(pre?.unitCodes||s.historicalReferenceScope.unitCodes).length;
  if(count){a.equal(p.exactElectionDayBoundary,false);a.equal(p.date,'2011-01-01');const f=p.files.flatMap(x=>require('../'+x)),m=originalReferenceMatches(C,s,f);a.equal(m.size,count,e.file);a.equal(C.shardCombinedReferences(s,f).size,y===2000&&e.code==='09007'?7:0);for(const [id,g] of m){const u=s.units.find(x=>x.id===id);a.equal(u.nameOfficial,g.nameOfficial);if(pre) a.equal(pre.unitCodes[id],g.id);else a.equal(u.historicalHouseholdVillageCode,g.id);a.equal(u.unitType,'village');}}
  else if(y===1996&&e.code==='09007'){a.equal(p.status,'historical_reference');a.equal(C.shardCombinedReferences(s,p.files.flatMap(x=>require('../'+x))).size,7);}else a.equal(p.status,'boundary_pending');
  if(y===1996&&e.code==='09007'){a.equal(s.units.length,7);a.ok(s.units.every(x=>x.unitType==='combined'));a.equal(count,0);}
  a.equal(C.shardGeometrySelection(G,{...s,electionDate:'2004-03-20'}).status,'boundary_pending');
  tot[0]+=s.units.length;tot[1]+=s.units.reduce((x,u)=>x+u.votes.length,0);tot[2]+=s.units.length*4;tot[3]+=count;tot[4]+=s.units.filter(x=>x.unitType==='combined').length;tot[5]+=s.units.filter(x=>x.unitType==='unresolved').length;
 }
 a.deepEqual(tot,y===1996?[7509,30036,30036,3167,7,10]:[7696,38480,30784,3561,51,6]);
});

