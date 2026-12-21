'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../history-village-core.js'),audit=require('../scripts/council-reporting-yunlin-873-village-intake.cjs').audit;
const read=file=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',file)));
for(const b of ['plains','mountain'])test('Yunlin '+b+' partial villages: source, remaining totals, and dated reference only',()=>{
 const s=read('assets/village-elections/2026-council-'+b+'/10009.json'),h=read('assets/history-2026.json');
 const g=read('assets/village-geography.json'),m=read('assets/map-villages-current-1.json');
 A.deepEqual(C.validate(s),[]);A.equal(audit(read,s,h).issues.length,0);
 A.equal(C.shardGeometrySelection(g,s).exactElectionDayBoundary,false);
 A.equal(C.shardReferenceMatches(s,m).size,b==='plains'?162:139);
 const altered=structuredClone(s);altered.scopedReference.date='2026-11-25';
 A.equal(C.shardGeometrySelection(g,altered).status,'boundary_pending');
 A.equal(C.shardReferenceMatches(altered,m).size,0);
 const dupe=structuredClone(s),ids=Object.keys(dupe.scopedReference.unitCodes);
 dupe.scopedReference.unitCodes[ids[1]]=dupe.scopedReference.unitCodes[ids[0]];
 A.ok(C.shardReferenceMatches(dupe,m).size<s.units.length);
 const wrong=structuredClone(s);wrong.units[0].votes[0][1]++;A.throws(()=>audit(read,wrong,h));
});
