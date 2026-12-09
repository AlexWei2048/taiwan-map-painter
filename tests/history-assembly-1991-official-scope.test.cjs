const assert = require('node:assert/strict');
const crosswalk = require('../sources/history-expansion/national-assembly-1991-1996-regional-scope-crosswalk.json');
const source = require('../sources/history-expansion/research/1991-1996-assembly-official-regional-scope/evidence.json');
const reference = require('../sources/history-expansion/national-assembly-1996-regional-raw-reconciled.json');
const byCode = new Map(source.districts.map(r=>[r.reference1996DistrictCode,r]));
const actual = new Map(reference.districts.map(r=>[r.code,r]));
assert.equal(byCode.size,56);
assert.equal(actual.size,56);
assert.equal(crosswalk.districts.length,56);
let names=0, whole=0, exact=0, variants=0, unresolved=0;
for (const row of crosswalk.districts) {
 const e=byCode.get(row.reference1996DistrictCode), v=actual.get(row.reference1996DistrictCode), s=row.official1991OriginalScope;
 assert.ok(e&&v&&s);
 assert.equal(row.county,e.county); assert.equal(row.number,e.district);
 assert.equal(row.exact1991Geometry,null); assert.equal(row.officialScopeComparison1996.geometryVerified,false);
 assert.deepEqual(row.reference1996TownScope.map(t=>t.rawName),v.towns.map(t=>t.town));
 assert.deepEqual(s.townNames,e.official1991TownScope);
 if (s.kind==='whole-county-or-city') { assert.equal(s.number,null); assert.equal(s.townNames,null); whole++; }
 else { names+=s.townNames.length; assert.equal(s.townNames.length,v.towns.length); const diff=s.townNames.map((t,i)=>[t,v.towns[i].town]).filter(([a,b])=>a!==b); assert.deepEqual(diff,e.rawDifferences); if(!diff.length)exact++;else if(e.normalizedMatch)variants++;else unresolved++; }
}
assert.deepEqual([names,whole,exact,variants,unresolved],[299,9,36,8,3]);
console.log('PASS: 56 textual scopes; geometry and raw 1996 names unchanged');
