'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const audit=require('../scripts/council-reporting-pingtung-681-village-audit.cjs'),v=require('../history-village-core.js'),{reconcile}=require('../scripts/village-reconciliation.cjs');
const read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p)));
const parent=read('assets/history-2026.json'),geography=read('assets/village-geography.json'),shapes=read('assets/village-history/2026-11-26-council-canonical/10013.json');
for(const [ballot,singles,groups,refs,votes,checks] of [['plains',223,24,222,247,5156],['mountain',294,9,293,678,6869]])test('2026 Pingtung '+ballot+' official disjoint villages, source/parent and dated map',()=>{
 const ds=read('assets/village-elections/2026-council-'+ballot+'/10013.json');
 A.equal(ds.units.length,singles+groups);A.equal(ds.units.reduce((n,x)=>n+x.votes.length,0),votes);
 A.deepEqual(v.validate(ds),[]);A.deepEqual(audit.audit(read,ds,parent),{checks,issues:[]});A.deepEqual(reconcile(ds),{checks,issues:[]});
 const p=v.shardGeometrySelection(geography,ds);A.equal(p.status,'current_reference');A.equal(p.exactElectionDayBoundary,false);A.deepEqual(p.files,['assets/village-history/2026-11-26-council-canonical/10013.json']);
 const m=v.shardReferenceMatches(ds,shapes);A.equal(m.size,refs);
 const cm=v.shardCombinedReferences(ds,shapes);A.equal(cm.size,groups);A.equal([...cm.values()].reduce((n,f)=>n+f.memberIds.length,0),ballot==='plains'?51:19);A.ok([...cm.values()].every(f=>f.wholeGroupOnly));
 for(const [id,g] of m){const u=ds.units.find(x=>x.id===id);A.ok(u);A.equal(u.townCode+u.cecVillageId,g.id)}
 const bad=structuredClone(ds);bad.units[0].votes[0][1]++;A.throws(()=>audit.audit(read,bad,parent));
 const forged=structuredClone(ds);forged.units.find(x=>x.unitType==='combined').votes[0][1]++;A.throws(()=>audit.audit(read,forged,parent));
 const changedGroup=structuredClone(ds);let gid=Object.keys(changedGroup.wholeGroupReference2026.unitCodes)[0];changedGroup.wholeGroupReference2026.unitCodes[gid][1][0]=changedGroup.wholeGroupReference2026.unitCodes[gid][0][0];A.equal(v.shardCombinedReferences(changedGroup,shapes).size,0);A.throws(()=>audit.audit(read,changedGroup,parent));
 const swapped=structuredClone(ds);swapped.units[0].stationIds[0]='9999';A.throws(()=>audit.audit(read,swapped,parent));
 const altered=structuredClone(ds);delete altered.scopedReference.unitCodes[Object.keys(altered.scopedReference.unitCodes)[0]];A.equal(v.shardReferenceMatches(altered,shapes).size,0);A.throws(()=>audit.audit(read,altered,parent));
});
