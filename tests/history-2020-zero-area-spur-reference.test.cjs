const test=require('node:test'),A=require('node:assert/strict'),V=require('../history-village-core.js'),crypto=require('node:crypto'),fs=require('node:fs');
const G=require('../assets/village-geography.json'),P=require('../reports/research-handoffs/20261225-2020-zero-area-spur-reference/proof.json'),read=p=>require('../'+p);
for(const pin of P.rows)test(pin.countyCode+' '+pin.ballot+' unambiguous zero-area spur repair only',()=>{
 const s=read(pin.path),g=P.geometry[pin.countyCode],plan=V.shardGeometrySelection(G,s),f=read(g.renderFile);
 A.equal(plan.exactElectionDayBoundary,false);A.equal(plan.date,'2019-11-21');A.deepEqual(plan.files,[g.renderFile]);A.equal(plan.sha256,g.renderSHA256);
 A.equal(crypto.createHash('sha256').update(fs.readFileSync(g.renderFile)).digest('hex'),g.renderSHA256);
 const old=V.shardReferenceMatches(s,f.filter(x=>x.id!==g.id)),now=V.shardReferenceMatches(s,f);
 A.equal(old.size,pin.baseMatches);A.equal(now.size,pin.baseMatches+1);A.deepEqual([...now].filter(([id])=>id!==pin.unit.id),[...old]);A.deepEqual(now.get(pin.unit.id),g.shape);
 const u=s.units.find(u=>u.id===pin.unit.id);for(const key of Object.keys(pin.unit))A.deepEqual(u[key],pin.unit[key]);A.equal(u.votes.reduce((n,x)=>n+x[1],0),u.statistics.valid_votes);
 A.equal(V.shardCombinedReferences(s,f).size,0);
 A.equal(g.verification.rawSymmetricDifference,0);A.equal(g.verification.renderSymmetricDifference,0);A.ok(g.verification.neighborOverlap.every(x=>x[2]===0));
 for(const x of P.held)A.ok(![...now.values()].some(r=>r.id===x));
 const altered=structuredClone(s);altered.units.find(x=>x.id===pin.unit.id).votes[0][1]++;
 A.equal(V.shardReferenceMatches(altered,f).has(pin.unit.id),false);
 A.equal(V.shardReferenceMatches(s,[...f,g.shape]).has(pin.unit.id),false);
 A.equal(V.shardReferenceMatches(s,f.map(x=>x.id===g.id?{...x,d:x.d+'M0,0Z'}:x)).has(pin.unit.id),false);
 A.equal(V.shardReferenceMatches({...s,electionDate:'2020-01-18'},f).has(pin.unit.id),false);
});
