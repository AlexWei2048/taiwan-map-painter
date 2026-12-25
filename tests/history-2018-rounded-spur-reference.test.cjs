const test=require('node:test'),A=require('node:assert/strict'),V=require('../history-village-core.js'),crypto=require('node:crypto'),fs=require('node:fs');
const G=require('../assets/village-geography.json'),P=require('../reports/research-handoffs/20261225-2018-rounded-spur-reference/proof.json'),read=p=>require('../'+p);
for(const p of P.rows)test(p.countyCode+' '+p.office+' '+p.ballot+' same-source rounded zero-area spur maps',()=>{
 const s=read(p.path),g=P.geometry[p.countyCode],plan=V.shardGeometrySelection(G,s),old=read(g.baseFile),extra=read(g.supplementFile);
 A.equal(plan.exactElectionDayBoundary,false);A.equal(plan.date,'2018-11-30');A.deepEqual(plan.files,[g.baseFile,g.supplementFile]);A.equal(plan.sha256,g.baseSHA256);A.equal(plan.scopedReferenceSHA256,g.supplementSHA256);
 const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');A.equal(sha(g.baseFile),g.baseSHA256);A.equal(sha(g.supplementFile),g.supplementSHA256);
 const a=V.shardReferenceMatches(s,old),b=V.shardReferenceMatches(s,[...old,...extra]),ids=new Set(p.units.map(u=>u.id));
 A.equal(a.size,p.oldMatches);A.equal(b.size,p.oldMatches+3);A.deepEqual([...b].filter(([id])=>!ids.has(id)),[...a]);A.deepEqual(V.shardCombinedReferences(s,[...old,...extra]),V.shardCombinedReferences(s,old));
 for(const row of p.units){const u=s.units.find(u=>u.id===row.id),id=row.sourceCode.slice(0,8)+row.sourceCode.slice(-3),shape=g.shapes.find(x=>x.id===id),proof=g.verification[id];
 for(const k of Object.keys(row))A.deepEqual(u[k],row[k]);A.equal(u.votes.reduce((n,x)=>n+x[1],0),u.statistics.valid_votes);A.deepEqual(b.get(row.id),shape);
 A.ok(proof.rawAndHighPrecisionValid);A.ok(Math.abs(proof.originalRoundedArea-proof.repairedRoundedArea)<1e-10);A.equal(proof.renderIdentity.renderDiff,0);A.equal(proof.renderIdentity.boxMatch,true);A.ok(proof.neighbors.every(x=>[1,2,4,7,8].every(k=>x[k]===0)));A.ok(proof.zeroAreaEdgeVerification.every(x=>[2,3,5].every(k=>x[k]===0)));A.ok(proof.allIntersectingRenderBoxes.length>0&&proof.allIntersectingRenderBoxes.every(x=>x[1]===0));}
 for(const h of P.held)A.ok(![...b.values()].some(x=>x.id===h.code));
 const altered=structuredClone(s);altered.units.find(u=>u.id===p.units[0].id).votes[0][1]++;
 A.equal(V.shardGeometrySelection(G,altered).files.includes(g.supplementFile),false);A.equal(V.shardReferenceMatches(altered,[...old,...extra]).size,a.size);A.equal(V.shardReferenceMatches(s,[...old,...extra,extra[0]]).size,a.size);A.equal(V.shardReferenceMatches(s,[...old,...extra.slice(0,2)]).size,a.size);
});
