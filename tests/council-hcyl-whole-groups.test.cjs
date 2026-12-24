'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../history-village-core.js'),{check}=require('../scripts/council-reporting-hcyl-whole-groups.cjs');
const read=file=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',file)));
for(const [co,b,singles,groups] of [['10004','plains',167,3],['10004','mountain',176,2],['10002','plains',152,4],['10002','mountain',124,10]])test('original whole groups '+co+' '+b,()=>{
 const s=read('assets/village-elections/2026-council-'+b+'/'+co+'.json'),h=read('assets/history-2026.json');
 const g=read('assets/village-geography.json'),m=read('assets/village-history/2026-11-26-council-canonical/'+co+'.json');
 A.deepEqual(C.validate(s),[]);A.equal(check(read,s,h).groups.length,groups);A.equal(C.shardGeometrySelection(g,s).exactElectionDayBoundary,false);
 const existing=C.shardReferenceMatches(s,m),combined=C.shardCombinedReferences(s,m);
 A.equal(existing.size,singles);A.equal(combined.size,groups);const claimed=new Set([...existing.values()].map(x=>x.id));
 for(const q of combined.values()){A.equal(q.wholeGroupOnly,true);A.equal(q.memberIds.length,2);for(const id of q.memberIds){A.ok(!claimed.has(id));claimed.add(id);}}
 const wrong=structuredClone(s);wrong.units.find(x=>x.unitType==='combined').votes[0][1]++;A.throws(()=>check(read,wrong,h));
 const dated=structuredClone(s);dated.wholeGroupReference2026.electionDayLegalBoundary=true;A.equal(C.shardCombinedReferences(dated,m).size,0);
});
