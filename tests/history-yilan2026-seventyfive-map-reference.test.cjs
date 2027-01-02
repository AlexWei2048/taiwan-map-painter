'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../history-village-core.js');
const read=p=>JSON.parse(fs.readFileSync(p)),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const P=read('reports/research-handoffs/20261225-yilan-seventyfive-map-reference/proof.json'),O=read(P.sourceProof),g=read('assets/village-history/2026-11-26-council-canonical/10002.json'),reg=read('assets/village-geography.json'),live=read('assets/village-elections/2026-council-mountain/10002.json'),verified=require('../scripts/council-reporting-changhua-yilan-20270101-whole-groups.cjs').check(read,live,read('assets/history-2026.json')),s=verified.base,regional=read('assets/village-elections/2026-council-regional/10002.json');
test('Yilan original 75 D12/D13 villages, exact same-version original maps, prior 124+10 preserved',()=>{
 A.equal(verified.rows.length,3);A.deepEqual(C.validate(live),[]);A.deepEqual([live.units.length,C.shardReferenceMatches(live,g).size,C.shardCombinedReferences(live,g).size],[212,199,13]);
 const plan=C.shardGeometrySelection(reg,s),m=C.shardReferenceMatches(s,g),groups=C.shardCombinedReferences(s,g),rmap=C.shardReferenceMatches(regional,g);
 A.deepEqual(C.validate(s),[]);A.equal(sha(fs.readFileSync(P.sourceProof)),P.sourceProofSHA256);A.equal(sha(JSON.stringify(s.units)),P.sourceUnitsSHA256);A.equal(sha(fs.readFileSync(plan.files[0])),P.geometry.sources.canonical);
 A.deepEqual([plan.date,plan.exactElectionDayBoundary,m.size,groups.size,s.units.length],['2026-11-26',false,199,10,209]);A.equal(P.accepted.length,75);A.equal(O.rows.length,75);
 for(const [id,code]of P.prior.singles)A.equal(m.get(id)?.id,code);for(const [id,codes]of P.prior.groups)A.deepEqual(groups.get(id)?.memberIds,codes);
 const used=new Set(P.prior.singles.map(x=>x[1]).concat(P.prior.groups.flatMap(x=>x[1])));A.equal(used.size,144);
 for(const row of P.accepted){const r=O.rows.find(x=>x.id===row.id),u=s.units.find(x=>x.id===row.id),f=m.get(row.id);A.ok(r&&u&&f&&!used.has(row.code));used.add(row.code);A.equal(f.id,row.code);A.equal(f.canonicalSource,'nlsc-2026-11-26-unsimplified');A.equal(f.townId,r.townCode);A.equal(f.name,r.displayName);A.deepEqual(u.statistics,r.stat);A.deepEqual(Object.fromEntries(u.votes),r.votes);A.equal(u.sourceCode,null);A.deepEqual(u.stationIds,r.stations.map(x=>x.station));A.equal(rmap.get(row.regionalId)?.id,row.code);A.ok(row.regionalRuntime.stationSubset);A.equal(row.rawExactProjectedSymDiff,0);A.deepEqual(row.held,[]);A.ok(!groups.has(u.id));}
 A.equal(used.size,219);const pin=P.accepted[0],bad=structuredClone(s);bad.units.find(x=>x.id===pin.id).votes[0][1]++;A.equal(C.shardReferenceMatches(bad,g).size,198);A.ok(!C.shardReferenceMatches(bad,g).has(pin.id));
 const wrong=structuredClone(s);wrong.scopedReference.unitCodes[pin.id][0]='10002010001';A.ok(!C.shardReferenceMatches(wrong,g).has(pin.id));A.ok(!C.shardReferenceMatches(s,g.filter(x=>x.id!==pin.code)).has(pin.id));
 const wrongName=structuredClone(g);wrongName.find(x=>x.id===pin.code).name='错误名称';A.ok(!C.shardReferenceMatches(s,wrongName).has(pin.id));
});
