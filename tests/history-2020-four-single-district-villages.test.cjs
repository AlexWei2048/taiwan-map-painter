'use strict';
const test=require('node:test'),A=require('node:assert/strict'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs');
const G=require('../assets/village-geography.json'),M=require('../assets/village-elections/manifest.json');
for(const [code,n,unitCount,candidateVotes,checks,matched,combined] of [['10014','台东县',147,588,140,140,0],['10017','基隆市',157,628,68,157,0],['10018','新竹市',120,720,44,114,5],['10020','嘉义市',84,672,40,84,0]])test(n+' 2020 one-district official records, reference maps and remaining holds agree',()=>{
 const e=M.datasets.find(x=>x.id==='2020-legislative-regional').counties.find(x=>x.code===code);
 A.ok(e,'four single district tables available');
 const s=require('../'+e.file),g=C.shardGeometrySelection(G,s);
 A.deepEqual(C.validate(s),[]);
 A.deepEqual(R.reconcile(s),{checks,issues:[]});
 A.deepEqual([s.units.length,s.units.reduce((n,r)=>n+r.votes.length,0),s.units.filter(u=>u.unitType==='combined').length],[unitCount,candidateVotes,combined]);
 A.deepEqual([g.status,g.date,g.exactElectionDayBoundary],['historical_reference','2019-11-21',false]);
 const shape=require('../'+g.files[0]),m=C.shardReferenceMatches(s,shape);
 A.equal(m.size,matched);const groups=C.shardCombinedReferences(s,shape);if(code==='10018'){const p=require('../reports/research-handoffs/20261225-legislative2020-pingtung-hsinchu-groups/proof.json');A.equal(groups.size,2);for(const row of p.cases['regional-10018']){A.ok(groups.get(row.id)?.wholeGroupOnly);A.deepEqual(s.units.find(u=>u.id===row.id).votes,row.votes);}for(const held of p.held.filter(x=>x.ballot==='regional'&&x.co===code))A.ok(!groups.has(held.id));}else A.equal(groups.size,0);
 for(const u of s.units){
  if(u.unitType==='combined'||(['10014090','10014140'].includes(u.townCode)&&!s.miaoliTaidong2020StableScope?.unitCodes[u.id])||u.sourceCode==='100141500003'||u.sourceCode==='100180100036') A.ok(!m.has(u.id));
 }
 const rejected={...s,historicalReferenceScope:{...s.historicalReferenceScope,date:'2018-11-30'}};
 A.equal(C.shardGeometrySelection(G,rejected).status,'boundary_pending');
});
