'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {build,dir}=require('../scripts/build-local-boundary-references.cjs');
for(const [year,total,districtCount] of [[2022,7747,160],[2024,7747,73],[2026,7780,161]]){
 test(year+' local district and township references partition every available village exactly once',()=>{
  const refs=build(year);assert.equal(refs.length,22);
  let towns=0,districts=0,ids=new Set();
  for(const item of refs){
   assert.deepEqual(require(path.join(dir,year+'-'+item.code+'.json')),item);
   const flat=block=>Object.values(block).flatMap(f=>f.memberIds).sort();
   const a=flat(item.towns),b=flat(item.districts);
   assert.deepEqual(a,b);assert.equal(new Set(a).size,a.length);
   for(const id of a){assert.ok(id.startsWith(item.code));ids.add(id)}
   towns+=Object.keys(item.towns).length;districts+=Object.keys(item.districts).length;
   if(year!==2024&&item.code==='10018')assert.deepEqual(Object.values(item.districts).map(f=>f.memberIds.length),[36,17,15,30,24]);
   if(year!==2024&&item.code==='10004'){
    const members=item.towns['10004010'].memberIds;
    const covering=Object.values(item.districts).filter(d=>d.memberIds.some(id=>members.includes(id)));
    assert.equal(covering.length,year===2022?1:2);
   }
  }
  assert.deepEqual([towns,districts,ids.size],[368,districtCount,total]);assert.ok(!ids.has('10013280006'));
 });
}
