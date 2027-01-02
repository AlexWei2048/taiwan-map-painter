'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),bytes=f=>fs.readFileSync(path.resolve(root,f)),read=f=>JSON.parse(bytes(f)),sha=x=>crypto.createHash('sha256').update(x).digest('hex'),digest=s=>sha(JSON.stringify(s)+'\n');
// This inverse is intentionally limited to the three individually authenticated 2004
// reference-only extensions. It cannot erase unknown fields, altered votes or new geometry.
const specs={
 '10011':{key:'xinying2004Stable26Reference',n:26,now:'b21eafb132c616153f2c3c82594bf4efcf15ca963c368e07918e0da871f88754',old:'036297d37f88a137f303e0aaffdba1067a5113d9203efe5bbc7feb2a6dc6d138',proof:'reports/research-handoffs/20270102-2004-xinying26-strict/proof.json',proofSha:'a182bb4e8a1c59f8b652846d09a6630f47828b441f37ecaad424362325db49aa',oldCounts:[464,0,31],newCounts:[490,0,5]},
 '10014':{key:'taitungCity2004Stable46Reference',n:46,now:'dd4814ab0fd19996b7ceec31abc736fd26e5cc998c96ec7841869ff5dfa6b895',old:'eb658789a3a0455c168867bd95ed1d048c030a8feed614601dbba7447953003b',proof:'reports/research-handoffs/20270102-2004-taitung-city46/proof.json',proofSha:'45b8255f8a59bcdcfcd766fc498980008669823488453cc22d81cfdc630ca120',oldCounts:[90,0,6],newCounts:[136,0,6]},
 '10018':{key:'hsinchuEast2004Stable44Reference',n:44,now:'01ff784b5d8e9c40eadf3bd63f53403fca8fce527a60a54e7a8870c4e74045c4',old:'398ad7404ddcb6548fcc7a661456bf753a93d9c784734d2d6170315d5d4ec422',proof:'reports/research-handoffs/20270102-2004-hsinchu-east44/proof.json',proofSha:'bdf87ffe1a7ed44efe048dfa38c6d0b78def13caa5bd749cd02d7c89e1a86636',oldCounts:[68,0,51],newCounts:[112,0,7]}
};
function verifyAndPriorLegislative2004Reference116(s,C,features){
 const present=Object.values(specs).filter(q=>Object.hasOwn(s,q.key));
 if(!present.length)return s;
 const q=specs[s.countyCode];A.equal(present.length,1);A.equal(present[0],q);A.deepEqual([s.year,s.electionDate,s.nature,s.office,s.ballot],[2004,'2004-12-11','regular','legislative','regional']);
 A.equal(digest(s),q.now);const pin=s[q.key],prior={...s};delete prior[q.key];
 A.equal(pin.sourceFile,'assets/village-elections/2004-legislative-regional/'+s.countyCode+'.json');A.equal(pin.proofFile,q.proof);A.equal(pin.proofSHA256,q.proofSha);A.equal(pin.oldShardSHA256,q.old);A.equal(digest(prior),q.old);A.equal(sha(bytes(q.proof)),q.proofSha);
 const p=read(q.proof),codes=p.unitCodes||Object.fromEntries(p.rows.map(r=>[r.unitId,r.code]));A.equal(p.sourceFile,pin.sourceFile);A.equal(p.oldShardSHA256||p.sourceSHA256,q.old);A.equal(p.formalDataUnchanged,true);A.equal(p.sourceCodesUnchanged,true);A.equal(p.exactElectionDayBoundary,false);A.equal(pin.exactElectionDayBoundary,false);A.deepEqual(pin.unitCodes,codes);A.equal(Object.keys(codes).length,q.n);
 const files=p.geometryFiles||[p.geometry.file],hashes=p.geometrySHA256s||[p.geometry.sha256],f=files.flatMap((file,i)=>{const b=bytes(file);A.equal(sha(b),hashes[i]);return JSON.parse(b)});
 A.equal(f.length,pin.geometryCount);A.equal(digest(f),pin.geometryAggregateSHA256);if(features!==undefined)A.deepEqual(features,f);
 const registry=read('assets/village-geography.json'),plan=C.shardGeometrySelection(registry,s),oldPlan=C.shardGeometrySelection(registry,prior);A.deepEqual(plan.files,files);A.deepEqual(plan,oldPlan);A.equal(plan.exactElectionDayBoundary,false);
 const m=C.shardReferenceMatches(s,f),o=C.shardReferenceMatches(prior,f),g=C.shardCombinedReferences(s,f),og=C.shardCombinedReferences(prior,f),l=C.displayLocations(s,plan,f,m,g,registry),ol=C.displayLocations(prior,oldPlan,f,o,og,registry);
 for(const [x,counts] of [[p.oldRuntime,q.oldCounts],[p.newRuntime,q.newCounts]])A.deepEqual([x.matched,x.groups,x.locations],counts);
 A.deepEqual([o.size,og.size,ol.size],q.oldCounts);A.deepEqual([m.size,g.size,l.size],q.newCounts);
 A.deepEqual([...m].filter(([id])=>o.has(id)),[...o]);A.deepEqual([...m].filter(([id])=>!o.has(id)).map(([id,x])=>[id,x.id]),Object.entries(codes));A.deepEqual([...g],[...og]);A.deepEqual([...l],[...ol].filter(([id])=>!Object.hasOwn(codes,id)));
 for(const [id,code] of Object.entries(codes)){const u=s.units.find(x=>x.id===id),x=m.get(id),raw=f.find(y=>y.id===code);A.ok(u&&x&&raw);A.equal(x.nameOfficial,u.nameOfficial);A.equal(x.sourceReportingKey,u.originalReportingKey);A.equal(x.exactElectionDayBoundary,false);A.equal(x.d,raw.d);A.equal(u.sourceCode,null);}
 return prior;
}
module.exports={verifyAndPriorLegislative2004Reference116};
