const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),C=require('./core.js');
const read=f=>JSON.parse(fs.readFileSync(f));const registry={reference:{version:'nlsc-2026-11-26',date:'2026-11-26',source:'assets/map-villages-current.json',countyParts:{65000:[3,4]}}};
const d=read('ntp-geometry-proof.json'),f=read('ntp-canonical-partial.json');
for(const [b,single,combined,total] of [['plains',975,21,27],['mountain',940,39,45]])test(b+' valid fixed whole-group references',()=>{
 const s=read(b+'.json');assert.equal(s.units.filter(u=>u.unitType==='combined').length,total);
 const plan=C.shardGeometrySelection(registry,s);assert.deepEqual(plan.files,['assets/village-history/2026-11-26-council-canonical/65000.json']);assert.equal(plan.exactElectionDayBoundary,false);
 const m=C.shardReferenceMatches(s,f),g=C.shardCombinedReferences(s,f);assert.equal(m.size,single);assert.equal(g.size,combined);assert.deepEqual([...g.keys()].sort(),d.accepted[b].map(x=>x.id).sort());
 const ids=[...m.values()].map(x=>x.id);for(const x of g.values()){assert.equal(x.wholeGroupOnly,true);ids.push(...x.memberIds)}assert.equal(new Set(ids).size,ids.length);
 const z=structuredClone(s);z.units.find(u=>u.id===d.accepted[b][0].id).statistics.registered_voters++;assert.equal(C.shardCombinedReferences(z,f).size,0);
 const y=structuredClone(s);y.units.find(u=>u.id===d.accepted[b][0].zeroControls[0]).statistics.registered_voters++;assert.equal(C.shardCombinedReferences(y,f).size,0);
});
