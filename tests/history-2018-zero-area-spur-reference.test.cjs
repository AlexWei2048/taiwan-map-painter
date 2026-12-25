const test=require('node:test'),A=require('node:assert/strict'),V=require('../history-village-core.js'),crypto=require('node:crypto'),fs=require('node:fs');
const G=require('../assets/village-geography.json'),P=require('../reports/research-handoffs/20261225-2018-zero-area-spur-reference/proof.json'),read=p=>require('../'+p);
for(const p of P.rows)test(p.countyCode+' '+p.office+' '+p.ballot+' exact zero-area spur historical map',()=>{
 const s=read(p.path),g=P.geometry[p.countyCode],plan=V.shardGeometrySelection(G,s),old=read(g.baseFile),extra=read(g.supplementFile);
 A.equal(plan.exactElectionDayBoundary,false);A.equal(plan.date,'2018-11-30');A.deepEqual(plan.files,[g.baseFile,g.supplementFile]);A.equal(plan.sha256,g.baseSHA256);A.equal(plan.scopedReferenceSHA256,g.supplementSHA256);
 const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');A.equal(sha(g.baseFile),g.baseSHA256);A.equal(sha(g.supplementFile),g.supplementSHA256);
 const a=V.shardReferenceMatches(s,old),b=V.shardReferenceMatches(s,[...old,...extra]);
 A.equal(a.size,p.oldMatches);A.equal(b.size,p.oldMatches+1);A.deepEqual([...b].filter(([id])=>id!==p.unit.id),[...a]);A.deepEqual(b.get(p.unit.id),g.shape);
 const u=s.units.find(u=>u.id===p.unit.id);for(const k of Object.keys(p.unit))A.deepEqual(u[k],p.unit[k]);A.equal(u.votes.reduce((n,x)=>n+x[1],0),u.statistics.valid_votes);
 A.deepEqual(V.shardCombinedReferences(s,[...old,...extra]),V.shardCombinedReferences(s,old));A.equal(g.verification.rawSymmetricDifference,0);A.ok(g.verification.neighborOverlap.every(x=>x.slice(2).every(v=>v===0)));
 const altered=structuredClone(s);altered.units.find(u=>u.id===p.unit.id).votes[0][1]++;
 A.equal(V.shardGeometrySelection(G,altered).files.includes(g.supplementFile),false);
 A.equal(V.shardReferenceMatches(altered,[...old,...extra]).has(p.unit.id),false);
 A.equal(V.shardReferenceMatches(s,[...old,...extra,...extra]).has(p.unit.id),false);
 A.equal(V.shardReferenceMatches(s,[...old,{...extra[0],d:extra[0].d+'Z'}]).has(p.unit.id),false);
});
