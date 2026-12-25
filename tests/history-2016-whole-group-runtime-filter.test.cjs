const test=require('node:test'),assert=require('node:assert/strict');
const V=require('../history-village-core.js');
const supplement=require('../reports/research-handoffs/20261225-kaohsiung2016-union-resolution/proof.json'),prior=require('../reports/research-handoffs/20261225-indigenous2016-kaohsiung-changhua-groups/proof.json');
const expected={'67000':5,'10016':8,'10013':10,'10007':8,'10010':2,'10018':1,'64000':55};
const excluded={'67000':['67000150007','67000160018'],'10016':['10016040003']};
for(const [co,count] of Object.entries(expected))for(const ballot of ['plains','mountain'])test(`2016 ${co} ${ballot} actual runtime legacy exclusion does not erase separately proven whole groups`,()=>{
 const s=require('../assets/village-elections/2016-legislative-'+ballot+'/'+co+'.json'),f=require('../assets/village-history/2015-10-01/'+co+'-2016-indigenous-whole-groups.json');
 const visible=V.usableVillageFeatures(s,f).filter(x=>x.county===s.county);
 assert.deepEqual(f.filter(x=>!visible.includes(x)).map(x=>x.id).sort(),(excluded[co]||[]).slice().sort());
 const whole=V.shardCombinedReferences(s,visible);
 assert.equal(whole.size,count);
 if(co==='64000'){assert.equal(V.shardReferenceMatches(s,visible).size,332);assert.equal(prior.cases[ballot+'-64000'].length,52);assert.equal(supplement.cases[ballot+'-64000'].length,3);for(const row of [...prior.cases[ballot+'-64000'],...supplement.cases[ballot+'-64000']])assert.ok(whole.get(row.id)?.wholeGroupOnly);assert.ok(!whole.has('64:000:01:260:A003'));}
 assert.deepEqual([...whole],[...V.shardCombinedReferences(s,f)]);
 assert.ok(visible.every(x=>!(excluded[co]||[]).includes(x.id)));
 // Removing a required shape or modifying its exact path fails closed.
 const bad=structuredClone(visible);bad.find(x=>x.wholeGroupOnly).d+='M0,0Z';
 assert.equal(V.shardCombinedReferences(s,bad).size,co==='10016'?6:0);
 assert.equal(V.shardCombinedReferences(s,visible.filter(x=>x.id!==visible.find(x=>x.wholeGroupOnly).id)).size,co==='10016'?6:0);
});
