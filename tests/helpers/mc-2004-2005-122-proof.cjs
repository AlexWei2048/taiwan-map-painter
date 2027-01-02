'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),read=p=>JSON.parse(fs.readFileSync(p));
const specs={mc2004Legislative61Reference:[2004,'2004-12-11','legislative','reports/research-handoffs/20270102-2004-miaoli-changhua-legislative61/proof.json','a1e906fb0de16528b64bad888b23fc39fa06066434bf98a90ca76a4b1f1dc1b0'],mc2005Mayor61Reference:[2005,'2005-12-03','mayor','reports/research-handoffs/20270102-2005-miaoli-changhua-mayor61/proof.json','3970d66f44f8bcb344cc3c79f02cc3d844978d67a78248539ce2ab75343a9a60']};
const cache=new WeakMap();
function verifyAndPriorMC122(s,C,features){
 const keys=Object.keys(specs).filter(k=>s&&Object.hasOwn(s,k));
 if(!keys.length)return{shard:s,features};
 A.equal(keys.length,1);const key=keys[0],r=s[key],[year,date,office,path,digest]=specs[key];A.ok(['10005','10007'].includes(s.countyCode));A.deepEqual([s.year,s.electionDate,s.nature,s.office,s.ballot],[year,date,'regular',office,'regional']);
 const cached=cache.get(s);if(cached){if(features)A.deepEqual(features,cached.currentFeatures);return cached;}
 const raw=fs.readFileSync(path),p=JSON.parse(raw),q=p.counties[s.countyCode];A.equal(sha(raw),digest);A.equal(r.proofFile,path);A.equal(r.proofSHA256,digest);A.equal(p.exactElectionDayBoundary,false);A.equal(r.exactElectionDayBoundary,false);A.equal(p.formalDataUnchanged,true);A.equal(p.sourceCodesUnchanged,true);A.equal(sha(fs.readFileSync(p.priorProof)),p.priorProofSHA256);A.deepEqual(r.unitCodes,q.unitCodes);A.equal(Object.keys(q.unitCodes).length,s.countyCode==='10005'?21:40);
 const old={...s};delete old[key];A.equal(sha(JSON.stringify(old)+'\n'),q.oldShardSHA256);A.equal(r.oldShardSHA256,q.oldShardSHA256);A.deepEqual(r.geometryLengths,q.geometry.geometryLengths);A.deepEqual(r.geometrySHA256s,q.geometry.geometrySHA256s);A.equal(r.selectedGeometrySHA256,q.geometry.selectedGeometrySHA256);
 const G=read('assets/village-geography.json'),op=C.shardGeometrySelection(G,old),np=C.shardGeometrySelection(G,s);A.deepEqual(np.files,q.geometry.geometryFiles);A.deepEqual(op.files,np.files.slice(0,-1));A.equal(np.exactElectionDayBoundary,false);A.equal(op.exactElectionDayBoundary,false);A.equal(np.date,'2011-01-01');
 const rows=np.files.map((f,i)=>{const b=fs.readFileSync(f),g=JSON.parse(b);A.equal(sha(b),q.geometry.geometrySHA256s[i]);A.equal(g.length,q.geometry.geometryLengths[i]);return g});const current=rows.flat(),prior=rows.slice(0,-1).flat();if(features)A.deepEqual(features,current);A.equal(sha(JSON.stringify(rows.at(-1))+'\n'),q.geometry.selectedGeometrySHA256);
 const m=C.shardReferenceMatches(s,current),base=C.shardReferenceMatches(old,prior),b=C.shardCombinedReferences(s,current),o=C.shardCombinedReferences(old,prior),l=C.displayLocations(s,np,current,m,b,G),ol=C.displayLocations(old,op,prior,base,o,G);
 A.deepEqual([base.size,o.size,ol.size],[q.oldRuntime.matched,q.oldRuntime.groups,q.oldRuntime.locations]);A.deepEqual([m.size,b.size,l.size],[q.newRuntime.matched,q.newRuntime.groups,q.newRuntime.locations]);A.deepEqual(b,o);A.deepEqual(l,ol);A.deepEqual([...m].filter(([id])=>base.has(id)),[...base]);A.deepEqual([...m].filter(([id])=>!base.has(id)).map(([id,x])=>[id,x.id]),Object.entries(q.unitCodes));
 for(const[id,code] of Object.entries(q.unitCodes)){const u=old.units.find(u=>u.id===id),x=m.get(id),f=rows.at(-1).find(f=>f.id===code);A.ok(u&&x&&f);A.equal(u.unitType,'village');A.equal(u.sourceCode,null);A.equal(u.boundaryStatus,'missing');A.equal(x.id,code);A.equal(x.townId,u.townCode);A.equal(x.nameOfficial,u.nameOfficial);A.equal(x.sourceReportingKey,u.originalReportingKey);A.equal(x.exactElectionDayBoundary,false);A.equal(x.d,f.d);}
 for(const z of q.held)A.equal(m.has(z.id),false);
 const result={shard:old,features:prior,currentFeatures:current,oldPlan:op,plan:np,ids:new Set(Object.keys(q.unitCodes))};cache.set(s,result);return result;
}
module.exports={verifyAndPriorMC122};
