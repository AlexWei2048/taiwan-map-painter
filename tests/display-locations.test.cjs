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
test('Kaohsiung 2016 aggregate rows stay whole and drop out on missing members',()=>{
 const {s,f,loc}=fixture('2016-legislative-mountain','64000');
 const [id,x]=[...loc()].find(([,x])=>x.memberIds?.length>1);
 assert.equal(x.memberIds.length,s.units.find(u=>u.id===id).nameOfficial.split('、').length);
 assert(!loc(s,f.filter(a=>a.id!==x.memberIds[0])).has(id));
});
