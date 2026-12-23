'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),r=require('../history-village-core.js');
const shard=require('../assets/village-elections/2026-council-plains/67000.json'),registry=require('../assets/village-geography.json'),shapes=require('../assets/village-history/2026-11-26-council-canonical/67000.json');
test('Tainan plains reference preserves 421 single-village shapes and shows 47 whole groups',()=>{
 const m=r.shardReferenceMatches(shard,shapes),p=r.shardGeometrySelection(registry,shard);
 a.deepEqual([m.size,p.status,p.date,p.exactElectionDayBoundary], [421,'current_reference','2026-11-26',false]);
 a.equal(shard.units.length,468);
 a.equal(r.shardCombinedReferences(shard,shapes).size,47);
 a.equal(shard.units.filter(u=>u.unitType==='combined'&&m.has(u.id)).length,0);
 for(const u of shard.units.filter(x=>x.unitType==='village'&&!m.has(x.id)))a.match(u.nameOfficial,/公塭|塭南|拔里|林里/);
 const tampered=structuredClone(shard);tampered.scopedReference.sha256='c'.repeat(64);
 a.equal(r.shardGeometrySelection(registry,tampered).status,'boundary_pending');
 a.equal(r.shardReferenceMatches(tampered,shapes).size,0);
});

test('Map-only overlay agrees with the separately replayed NLSC proof, does not change vote count',()=>{
 const z=require('../sources/villages/tainan-2026-plains-reference/tainan-plains-reference-proof.json');
 a.deepEqual(shard.scopedReference.unitCodes,z.unitCodes);a.deepEqual([z.single,z.combined,z.refs,z.held.length],[421,47,421,0]);a.equal(shard.mapRenderable,false);
});

