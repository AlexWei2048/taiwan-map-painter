const assert=require('node:assert/strict');
// Legacy per-election tests pin the original mapping totals and names. Test the
// independent supplement exactly before excluding it from those baseline counts.
// The dedicated supplement test independently binds all 26 source rosters,
// all 1190 new links, geometry bytes, old objects, and tamper rejection.
function originalReferenceMatches(core,shard,features){
 const matches=core.shardReferenceMatches(shard,features);
 const supplement=shard.penghuHistoricReferenceSupplement||shard.taipeiPre2010ReferenceSupplement;
 if(!supplement)return matches;
 assert.equal(shard.countyCode,shard.penghuHistoricReferenceSupplement?'10016':'63000');
 const prior=shard.historicalReferenceScope?.unitCodes||{};
 for(const [id,code] of Object.entries(supplement.unitCodes)){
  assert.ok(!Object.hasOwn(prior,id),id+' overlaps original mapping');
  assert.equal(matches.get(id)?.id,code,id+' supplement reference');
  matches.delete(id);
 }
 assert.equal(matches.size,Object.keys(prior).length,'original reference count');
 for(const [id,code] of Object.entries(prior))assert.equal(matches.get(id)?.id,code,id+' prior reference');
 return matches;
}
module.exports={originalReferenceMatches};
