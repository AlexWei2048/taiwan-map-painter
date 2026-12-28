const assert=require('node:assert/strict');
// Legacy per-election tests pin the original mapping totals and names. Test the
// independent supplement exactly before excluding it from those baseline counts.
// The dedicated supplement test independently binds all 26 source rosters,
// all 1190 new links, geometry bytes, old objects, and tamper rejection.
function originalReferenceMatches(core,shard,features){
 const matches=core.shardReferenceMatches(shard,features);
 const supplements=[];if(shard.westNorthNationalAssemblyReference){assert.ok(['10001','10007','10011'].includes(shard.countyCode));assert.ok(shard.year===2005&&shard.office==='national-assembly'&&shard.ballot==='party');const p=require('../../reports/research-handoffs/20261228-2005-assembly-party-glyph5/proof.json').shards[shard.countyCode+':'+[shard.year,shard.office,shard.ballot].join('-')];assert.deepEqual(shard.westNorthNationalAssemblyReference.unitCodes,Object.fromEntries(p.rows.map(z=>[z.unit.id,z.geoId])));supplements.push(shard.westNorthNationalAssemblyReference.unitCodes);}if(shard.westNorthLegislativeMayorReference){assert.ok(['10001','10007','10011'].includes(shard.countyCode));assert.ok(shard.year===2004&&shard.office==='legislative'||shard.year===2005&&shard.office==='mayor');const p=require('../../reports/research-handoffs/20261228-2004-2005-regional-mayor-glyph8/proof.json').shards[shard.countyCode+':'+[shard.year,shard.office,shard.ballot].join('-')];assert.deepEqual(shard.westNorthLegislativeMayorReference.unitCodes,Object.fromEntries(p.rows.map(z=>[z.unit.id,z.geoId])));supplements.push(shard.westNorthLegislativeMayorReference.unitCodes);}if(shard.westNorth2004HistoricalReference){assert.ok(['10001','10007','10011'].includes(shard.countyCode));assert.ok(shard.year===2004&&shard.office==='president'||shard.year===2005&&shard.office==='township');const p=require('../../reports/research-handoffs/20261228-2004-2005-west-north-glyph12/proof.json').shards[shard.countyCode+':'+[shard.year,shard.office,shard.ballot].join('-')];assert.deepEqual(shard.westNorth2004HistoricalReference.unitCodes,Object.fromEntries(p.rows.map(z=>[z.unit.id,z.geoId])));supplements.push(shard.westNorth2004HistoricalReference.unitCodes);}if(shard.pingtungWayao1993Reference){assert.deepEqual([shard.year,shard.office,shard.ballot,shard.countyCode],[1993,'mayor','regional','10013']);assert.deepEqual(shard.pingtungWayao1993Reference.unitCodes,{"nccu:1993:10013:ef7137331287cb36f281":"10013170001"});supplements.push(shard.pingtungWayao1993Reference.unitCodes);}if(shard.pingtungWayaoNccuReference){assert.equal(shard.countyCode,'10013');assert.deepEqual(Object.values(shard.pingtungWayaoNccuReference.unitCodes),['10013170001']);supplements.push(shard.pingtungWayaoNccuReference.unitCodes);}if(shard.pingtungEarlyWayaoReference){assert.equal(shard.countyCode,'10013');assert.deepEqual(Object.values(shard.pingtungEarlyWayaoReference.unitCodes),['10013170001']);supplements.push(shard.pingtungEarlyWayaoReference.unitCodes);}if(shard.taipei1992HistoricalGlyphReference){assert.deepEqual([shard.year,shard.office,shard.ballot,shard.countyCode],[1992,'legislative','regional','10001']);assert.deepEqual(shard.taipei1992HistoricalGlyphReference.unitCodes,{"source:1992:73b49e483e2082dbe4cf":"10001120027","source:1992:3dbecfbbee5b50f5ebe1":"10001120028"});supplements.push(shard.taipei1992HistoricalGlyphReference.unitCodes);}if(shard.provincial1994HistoricalGlyphReference){assert.equal(shard.year,1994);assert.ok(['governor','provincial-council'].includes(shard.office));assert.equal(shard.ballot,'regional');assert.ok(['10001','10007','10009','10011'].includes(shard.countyCode));supplements.push(shard.provincial1994HistoricalGlyphReference.unitCodes);}if(shard.millenniumHistoricalGlyphReference){assert.ok([1995,2000].includes(shard.year));assert.ok(['10001','10007','10008','10009','10011','10013'].includes(shard.countyCode));supplements.push(shard.millenniumHistoricalGlyphReference.unitCodes);}
 if(shard.preMillenniumMetroGlyphReference){assert.ok([1996,1998].includes(shard.year));assert.ok(['10001','10011'].includes(shard.countyCode));supplements.push(shard.preMillenniumMetroGlyphReference.unitCodes);}
 if(shard.late1990LocalGlyphReference){assert.ok([1996,1997,1998].includes(shard.year));assert.ok(['10007','10009'].includes(shard.countyCode));supplements.push(shard.late1990LocalGlyphReference.unitCodes);}
 if(shard.preMillenniumCentralGlyphReference){assert.ok([1996,1998].includes(shard.year));assert.ok(['10007','10009'].includes(shard.countyCode));supplements.push(shard.preMillenniumCentralGlyphReference.unitCodes);}
 if(shard.earlierCentralGlyphReference){assert.ok([2001,2002].includes(shard.year));assert.ok(['10007','10008','10009','10013'].includes(shard.countyCode));supplements.push(shard.earlierCentralGlyphReference.unitCodes);}
 if(shard.earlyCentralGlyphReference){assert.ok([2004,2005].includes(shard.year));assert.ok(['10007','10008','10009','10013'].includes(shard.countyCode));supplements.push(shard.earlyCentralGlyphReference.unitCodes);}
 if(shard.penghuHistoricReferenceSupplement){assert.equal(shard.countyCode,'10016');supplements.push(shard.penghuHistoricReferenceSupplement.unitCodes);}
 if(shard.taipeiPre2010ReferenceSupplement){assert.equal(shard.countyCode,'63000');supplements.push(shard.taipeiPre2010ReferenceSupplement.unitCodes);}
 if(shard.penghuShiliReferenceSupplement){
  const s=shard.penghuShiliReferenceSupplement;
  assert.equal(shard.countyCode,'10016');assert.equal(s.version,'penghu-201101-shili-alias-v1');assert.equal(s.date,'2011-01-01');assert.equal(s.mapId,'10016010031');assert.equal(s.sourceName,'?裡里');
  assert.ok(shard.units.some(u=>u.id===s.unitId&&(u.nameOfficial==='時裡里'||u.nameOfficial==='嵵裡里')),s.unitId+' exact Shili unit');
  supplements.push({[s.unitId]:s.mapId});
 }
 const early=shard.countyCode==='10015'&&require('../../reports/research-handoffs/20261225-hualien-early-shared-retrace/proof.json').cases[[shard.year,shard.office,shard.ballot].join('-')];
 if(early&&features.some(f=>early.rows.some(r=>r.geoId===f.id)))supplements.push(Object.fromEntries(early.rows.map(r=>[r.unit.id,r.geoId])));
 if(!supplements.length)return matches;
 const prior=shard.historicalReferenceScope?.unitCodes||{},seen=new Set();
 for(const supplement of supplements)for(const [id,code] of Object.entries(supplement)){
  assert.ok(!Object.hasOwn(prior,id),id+' overlaps original mapping');assert.ok(!seen.has(id),id+' overlaps another supplement');seen.add(id);
  assert.equal(matches.get(id)?.id,code,id+' supplement reference');
  matches.delete(id);
 }
 assert.equal(matches.size,Object.keys(prior).length,'original reference count');
 for(const [id,code] of Object.entries(prior))assert.equal(matches.get(id)?.id,code,id+' prior reference');
 return matches;
}
module.exports={originalReferenceMatches};
