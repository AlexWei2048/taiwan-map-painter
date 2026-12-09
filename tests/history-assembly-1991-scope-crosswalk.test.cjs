'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const a=require('../sources/history-expansion/national-assembly-1991-1996-regional-scope-crosswalk.json');
const b=require('../reports/history-expansion-national-assembly-1991-roster-inventory.json');
const c=require('../sources/history-expansion/national-assembly-1996-regional-raw-reconciled.json');
const key=(county,n)=>county.replace(/台/g,'臺')+'|'+(n??1);
test('1991 assembly scope reference matches all 56 source districts without importing 1996 votes or geometry',()=>{
 assert.equal(a.year,1991);assert.equal(a.referenceYear,1996);assert.equal(a.districts.length,56);
 const ref=new Map(c.districts.map(d=>[key(d.county,Number(d.code.split('|').at(-1))),d]));
 const old=new Set(b.districts.map(d=>key(d.county,d.number)));
 assert.equal(ref.size,56);assert.equal(old.size,56);
 for(const d of a.districts){const k=key(d.county,d.number),r=ref.get(k);assert.ok(old.has(k));assert.ok(r);assert.equal(d.reference1996DistrictCode,r.code);assert.deepEqual(d.reference1996TownScope,r.towns.map(t=>({code:t.code,rawName:t.town})));assert.equal(d.exact1991Geometry,null);assert.equal(d.official1991OriginalScope.county,d.county);assert.equal(d.official1991OriginalScope.number,d.number);assert.equal(d.officialScopeComparison1996.geometryVerified,false);assert.ok(!Object.keys(d).some(k=>/votes|seats|candidates/i.test(k)));}
 assert.equal(new Set(a.districts.map(d=>d.reference1996DistrictCode)).size,56);
 const towns=a.districts.flatMap(d=>d.reference1996TownScope);assert.equal(towns.length,369);assert.equal(new Set(towns.map(t=>t.code)).size,369);
 assert.deepEqual(['same-after-normalization','name-difference','not-compared'].map(s=>a.districts.filter(d=>d.scopeComparison===s).length),[30,3,23]);
 assert.equal(a.sources.officialContinuity.screenshotVerified,false);
});

test('staged regional inventory leaves official completeness and statuses unchanged',()=>{
 const C=require('../history-coverage.js');const seed=require('../sources/history-expansion/national-assembly-1991-seat-distribution-staging.json');
 const normalize=x=>x.replace(/臺/g,'台');const base=C.earlyAssemblyCoverage(seed,normalize);const prior=JSON.stringify(base.all.metrics),status=base.all.status;
 const result=C.assembly1991InventoryCoverage(base,b,a,normalize);
 assert.equal(JSON.stringify(result.all.metrics),prior);assert.equal(result.all.status,status);assert.equal(result.all.candidates,0);
 assert.deepEqual(result.all.stagedInventory,{regionalDistricts:56,rosterRows:459,cancelledRows:1,officialDistricts:13,officialRows:100,secondaryDistricts:43,secondaryRows:359,referenceTownRows:369,scopeSame:30,scopeDifferent:3,scopeNotCompared:23});
 assert.equal(result.counties.reduce((n,d)=>n+d.stagedInventory.regionalDistricts,0),56);
 assert.deepEqual(result.all.officialScopeEvidence,{districts:56,explicitAdministrativeNames:299,wholeCountyDistricts:9,geometryVerified:0});
 const invalid=structuredClone(a);invalid.districts[0].official1991OriginalScope.county='错误县';assert.throws(()=>C.assembly1991InventoryCoverage(base,b,invalid,normalize),/公告文字范围档案核验失败/);
 const bad=structuredClone(a);bad.districts[0].exact1991Geometry='fake';assert.throws(()=>C.assembly1991InventoryCoverage(base,b,bad,normalize));
});
