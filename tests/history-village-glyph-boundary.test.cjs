'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),V=require('../history-village-core.js');
test('2026 literal glyphs resolve to six unique reference polygons across 15 rows, without promoting election-day precision',()=>{
 const registry=require('../assets/village-geography.json'),ids=[];
 for(const d of require('../assets/village-elections/manifest.json').datasets.filter(d=>d.year===2026&&d.ballot==='regional')){
  for(const c of d.counties){
   const s=require('../'+c.file),units=s.units.filter(u=>/\[(磘|塭)\]/.test(u.name));
   if(!units.length)continue;
   const f=V.shardGeometrySelection(registry,s).files.flatMap(p=>require('../'+p)),matched=V.shardReferenceMatches(s,f);
   for(const u of units){
    const g=matched.get(u.id);assert.ok(g);assert.equal(g.name,u.name);assert.equal(g.town,u.town);assert.equal(g.county,u.county);
    assert.equal(V.referenceMatch(u,[g]).status,'reference');ids.push(g.id);
    assert.equal(V.referenceMatches([u,{...u,id:'duplicate',name:V.referenceName(u.name)}],f).size,0);
   }
  }
 }
 assert.equal(ids.length,15);assert.deepEqual([...new Set(ids)].sort(),['10007010030','10007140010','10008040005','10020020018','67000350003','67000350024']);
});
test('1992 membership comes from local records while the polygons remain approximate',()=>{
 const rows=require('../scripts/audit_legacy_legislative_boundaries.cjs').auditLegacy().districts.filter(r=>r.year===1992);
 assert.equal(rows.length,27);assert.ok(rows.every(r=>r.referenceYear===1992&&r.quality==='modern-outline'));
});
test('Split towns match district lists and unique village geometry in 2024 and 2026',()=>{
 const registry=require('../assets/village-geography.json'),manifest=require('../assets/village-elections/manifest.json');
 const scopes=new Map(require('../reports/2026-council-district-notice.json').counties.flatMap(c=>c.districts.map(d=>[d[0],d[2]])));
 const regions=require('../assets/map-legislative.json').legislative;
 for(const [id,expected] of [['2024-legislative-regional',[12,852]],['2026-council-regional',[3,129]]]){
  let towns=0,n=0;const used=new Set();
  for(const c of manifest.datasets.find(x=>x.id===id).counties){
   const s=require('../'+c.file),a=new Map();
   for(const u of s.units){if(!a.has(u.town))a.set(u.town,new Set());a.get(u.town).add(u.districtCode)}
   const f=V.shardGeometrySelection(registry,s).files.flatMap(p=>require('../'+p)),m=V.shardReferenceMatches(s,f);
   towns+=[...a.values()].filter(set=>set.size>1).length;
   for(const u of s.units.filter(x=>a.get(x.town).size>1)){
    const g=m.get(u.id);assert.ok(g&&!used.has(g.id),u.id);used.add(g.id);
    if(s.year===2026)assert.ok(scopes.get('council:'+c.code+':'+u.districtCode).split('、').map(v=>v.replace(/^竹北市/,'')).includes(u.nameOfficial),u.id);
    else {const district=regions.find(x=>x.county===s.county&&+x.number===+u.districtCode);
     assert.ok(district.scope.includes(u.town)&&district.scope.includes(u.name),u.id)}
    n++;
   }
  }
  assert.deepEqual([towns,n],expected);
 }
});
