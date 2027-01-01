'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../history-village-core.js');
const read=p=>JSON.parse(fs.readFileSync(p)),reg=read('assets/village-geography.json'),P=read('reports/research-handoffs/20261225-hsinchu-six-map-reference/proof.json'),O=read(P.originalProofPath),g=read('assets/village-history/2026-11-26-council-canonical/10004.json');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
for(const b of ['plains','mountain'])test('2026 Hsinchu '+b+' six original scopes map without losing any prior pin',()=>{
 const live=read('assets/village-elections/2026-council-'+b+'/10004.json'),s=require('../scripts/council-reporting-hsinchu-776-three-whole-groups.cjs').prior776(require('../scripts/council-reporting-hsinchu-777-five-scope.cjs').prior777(live)),plan=C.shardGeometrySelection(reg,s),single=C.shardReferenceMatches(s,g),groups=C.shardCombinedReferences(s,g),prior=P.prior[b],rows=P.geometry.rows.filter(r=>r.ballot===b);
 A.deepEqual(C.validate(s),[]);const base=b==='mountain'?require('../scripts/council-reporting-hsinchu-777-baoshan-whole-group.cjs').check(read,s,read('assets/history-2026.json')).base:s;A.equal(sha(JSON.stringify(base.units)),prior.unitSHA256);A.equal(base.units.length,prior.totalUnits);A.deepEqual([plan.date,plan.exactElectionDayBoundary],['2026-11-26',false]);A.equal(sha(fs.readFileSync(plan.files[0])),P.geometry.sources.canonical);
 A.equal(single.size,b==='plains'?168:176);A.equal(groups.size,b==='plains'?6:5);
 for(const [id,pin]of Object.entries(prior.scopedReference)){A.deepEqual(s.scopedReference.unitCodes[id],pin);A.equal(single.get(id)?.id,pin[0]);}
 for(const [id,pin]of Object.entries(prior.wholeGroupReference)){A.deepEqual(s.wholeGroupReference2026.unitCodes[id],pin);A.deepEqual(groups.get(id)?.memberIds,pin.map(x=>x[0]));}
 const used=new Set([...single.values()].map(x=>x.id));for(const group of groups.values()){A.ok(group.wholeGroupOnly);for(const code of group.memberIds){A.ok(!used.has(code));used.add(code);}}
 for(const row of rows){const u=s.units.find(x=>x.id===row.unitId),r=O.rows.find(x=>x.unitId===row.unitId);A.deepEqual(u.statistics,r.stats);A.deepEqual(Object.fromEntries(u.votes),r.votes);A.equal(u.sourceCode,null);A.deepEqual(u.printedVillageLabels,r.labels);if(u.unitType==='combined'){A.deepEqual(groups.get(u.id)?.memberIds,row.codes);A.deepEqual(s.wholeGroupReference2026.unitCodes[u.id],row.members.map(x=>[x.code,x.mapName,x.official]));A.ok(!single.has(u.id));}else{A.equal(single.get(u.id)?.id,row.codes[0]);A.ok(!groups.has(u.id));}}
 const cand=rows.find(r=>r.codes.length>1),bad=structuredClone(s);bad.units.find(u=>u.id===cand.unitId).votes[0][1]++;A.equal(C.shardCombinedReferences(bad,g).size,0);
 const wrong=structuredClone(s);wrong.wholeGroupReference2026.unitCodes[cand.unitId][0][0]='10004010027';A.equal(C.shardCombinedReferences(wrong,g).size,0);
 A.equal(C.shardCombinedReferences(s,g.filter(x=>x.id!==cand.codes[0])).size,0);
 if(b==='plains'){const r=rows.find(x=>x.codes.length===1),bad=structuredClone(s);bad.units.find(u=>u.id===r.unitId).votes[0][1]++;A.equal(C.shardReferenceMatches(bad,g).size,167);A.ok(!C.shardReferenceMatches(bad,g).has(r.unitId));}
});
