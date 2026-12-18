'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const registry=require('../assets/village-geography.json');
const raw=require('../sources/history-expansion/research/2026-new-taipei-wugu-official-neighborhood-crosswalk/neighborhood-observed-crosswalk.json');
const verify=(raw,e)=>{const old=new Map(),next=new Map(),pairs=new Set(),pages=new Set();const check=(b,m)=>{if(!b)throw Error(m);}; const villages=new Set(["成泰里","成功里","芳洲里"]);const inc=(m,k,v)=>{if(!m.has(k))m.set(k,new Set());m.get(k).add(v);};for(const r of raw){const a=r.oldVillage+":"+r.oldNeighborhood,b=r.newVillage+":"+r.newNeighborhood;check(villages.has(r.oldVillage)&&villages.has(r.newVillage)&&Number.isInteger(r.oldNeighborhood)&&r.oldNeighborhood>0&&Number.isInteger(r.newNeighborhood)&&r.newNeighborhood>0,"invalid locality");check(r.canTransferHistoricalVotes===false&&r.scope==="listed_part_of_old_neighborhood_only","unsafe scope");check(!pairs.has(a+"|"+b),"duplicate relation");pairs.add(a+"|"+b);inc(old,a,b);inc(next,b,a);check(Object.keys(r).length===9,"unexpected payload field");for(const q of r.physicalPages){check(Number.isInteger(q)&&q>=1&&q<=346&&!pages.has(q),"invalid page");pages.add(q);}}check(pairs.size===e.observedRelationCount&&pages.size===e.originalPageCount&&old.size===e.observedOldNeighborhoods&&next.size===e.observedNewNeighborhoods,"count mismatch");check([...old.values()].filter(s=>s.size>1).length===14&&[...next.values()].filter(s=>s.size>1).length===23,"relation degree mismatch");check(!e.exactGeometry&&!e.legalPrecinctMapping&&!e.transferVotes,"unsafe metadata");};
test('Wugu crosswalk verifies observed neighborhood relationships only',()=>{
 const event=registry.administrativeEvents.find(e=>e.id==='ntpc-2026-07-01-borough-reorganization');
 assert.deepEqual(event.newVillages['五股區'].芳洲里,['成泰里','成功里']);
 assert.equal(event.geometryStatus,'not_certified');
 assert.equal(event.comparability,'not_directly_comparable_without_verified_common_geometry');
 const e=event.neighborhoodCrosswalkEvidence;
 assert.equal(e.sourceSha256,'c4de4f8593a49b74e40fe1bb5e7d032b53bb2c459a64b8bff3d12358d1224c8a');
 verify(raw,e);
 const copy=structuredClone(raw);copy[0].canTransferHistoricalVotes=true;
 assert.throws(()=>verify(copy,e),/unsafe scope/);
});
