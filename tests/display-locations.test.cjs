const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-village-core.js'),g=require('../assets/village-geography.json');
function fixture(key,county){
 const s=require('../assets/village-elections/'+key+'/'+county+'.json'),p=C.shardGeometrySelection(g,s);
 const f=C.usableVillageFeatures(s,p.files.flatMap(path=>require('../'+path))).filter(x=>x.county===s.county);
 const m=C.shardReferenceMatches(s,f),b=C.shardCombinedReferences(s,f);
 return {s,p,f,m,b,loc:(rows=s,geo=f,plan=p)=>C.displayLocations(rows,plan,geo,m,b,g)};
}
test('Taichung 2005 keeps the verified set and refuses ambiguous or conflicting names',()=>{
 const {s,p,f,m,b,loc}=fixture('2005-mayor-regional','10019');
 const original=JSON.stringify(s),extra=loc();
 assert.equal(m.size,185);assert.equal(extra.size,24);assert.equal(JSON.stringify(s),original);
 assert.equal(new Set([...m.values(),...extra.values()].map(x=>x.id)).size,209);
 for(const u of s.units.filter(u=>['吉龙里','松和里','松竹里','公馆里'].includes(u.name)))assert(!extra.has(u.id));
 const u=s.units.find(u=>u.town==='西区'&&u.name==='三民里'),shape=extra.get(u.id);
 assert(shape.locationOnly);assert.equal(shape.townId,u.townCode);
 assert(!loc(s,[...f,shape]).has(u.id));
 assert(!loc({...s,units:[...s.units,{...u,id:'duplicate'}]}).has(u.id));
 assert(!loc(s,f,{...p,status:'boundary_pending'}).size);
 assert(!loc(s,f,{...p,version:'invalid'}).size);
 b.set('group',{memberIds:[shape.id]});assert(!loc().has(u.id));
});
test('Kaohsiung 2016 upgraded whole groups replace fallback without duplicate coloring; missing fallback member fails closed',()=>{
 const {s,p,f,m,b,loc}=fixture('2016-legislative-mountain','64000');
 const old=require('../reports/research-handoffs/20261225-indigenous2016-kaohsiung-changhua-groups/proof.json').views['64000'],supplement=require('../reports/research-handoffs/20261225-kaohsiung2016-union-resolution/proof.json');
 assert.equal(m.size,332);assert.equal(b.size,55);assert.equal(loc().size,0);
 assert.equal(supplement.removedIds.length,91);
 for(const shape of supplement.shapes){const u=s.units.find(u=>u.id===shape.reportingId),group=b.get(u.id);assert.ok(group.wholeGroupOnly);assert.deepEqual(group.memberIds,shape.memberIds);assert.equal(group.memberIds.length,u.nameOfficial.split('、').length);assert.ok(!loc().has(u.id));}
 // Replay the original pre-upgrade 52-group fixture from the byte-pinned base geometry and proof.
 const oldFeatures=require('../'+old.oldFile).filter(x=>!old.removedIds.includes(x.id)).concat(old.shapes);
 const priorGroups=new Map([...b].filter(([id])=>!supplement.groups.some(x=>x.id===id)));
 assert.equal(priorGroups.size,52);
 const fallback=(geo=oldFeatures)=>C.displayLocations(s,p,geo,m,priorGroups,g);
 const oldLocations=fallback();assert.equal(oldLocations.size,3);
 for(const shape of supplement.shapes){const x=oldLocations.get(shape.reportingId);assert.ok(x?.locationOnly);assert.deepEqual(x.memberIds,shape.memberIds);assert.ok(!fallback(oldFeatures.filter(a=>a.id!==x.memberIds[0])).has(shape.reportingId));}
 assert.ok(!b.has('64:000:01:260:A003'));assert.ok(!loc().has('64:000:01:260:A003'));
});
