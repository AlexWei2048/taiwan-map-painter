'use strict';
// Regenerate local views only from their registered, contemporaneous village
// polygons and checked election membership. No vote reallocation.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),read=p=>require(path.join(root,p));
const norm=read('assets/opencc.js').Converter({from:'t',to:'cn'});
const V=read('history-village-core.js'),{mergePaths}=read('history-core.js');
const registry=read('assets/village-geography.json'),manifest=read('assets/village-elections/manifest.json');
const base=read('assets/map-base.json'),hc=read('assets/history-hsinchu-geography-2022.json');
const dir=path.join(root,'assets/local-boundary-references');
function assignment(shard,features){
 const units=new Map(shard.units.map(u=>[u.id,u])),ids=new Map();
 function put(id,key){assert.ok(!ids.has(id),id);ids.set(id,Number(units.get(key).districtCode))}
 for(const [key,f] of V.shardReferenceMatches(shard,features))put(f.id,key);
 for(const [key,g] of V.shardCombinedReferences(shard,features))for(const id of g.memberIds)put(id,key);
 assert.equal(ids.size,features.length);
 return ids;
}
function build(year){
 const national=year===2024;
 const scopes=national?read('assets/map-legislative.json').legislative:year===2022?read('assets/history-council-districts-2022.json').rows.filter(s=>s.electorate==='regional'):read('assets/map-council.json').council;
 const result=[];
 for(const entry of manifest.datasets.find(d=>d.id===year+(national?'-president-regional':'-mayor-regional')).counties){
  const {code,name}=entry,shard=read(entry.file),plan=V.shardGeometrySelection(registry,shard);
  assert.equal(plan.date,national?'2023-09-28':year===2022?'2022-11-18':'2026-11-26');
  const features=plan.files.flatMap(read).filter(f=>f.county===name);
  const mayor=assignment(shard,features);
  const council=national?assignment(read('assets/village-elections/2024-legislative-regional/'+code+'.json'),features):year===2026?assignment(read('assets/village-elections/2026-council-regional/'+code+'.json'),features):null;
  const districts=scopes.filter(s=>norm(s.county)===name).map(s=>({number:s.number,towns:(s.scopeTowns||s.scope.split('/')).map(norm)}));
  const townParts={},districtParts={};
  for(const f of features){
   assert.ok(mayor.has(f.id)&&f.id.startsWith(f.townId)&&base.towns.some(t=>t.id===f.townId&&t.county===name&&t.name===f.town),f.id);
   let group=districts.filter(d=>d.towns.includes(f.town));
   if(code==='10018'&&year===2022)group=hc.features.filter(d=>d.villageIds.includes(f.id)&&d.scopeVillages.includes(f.nameOfficial));
   if(national)group=districts.filter(d=>d.number===council.get(f.id));
   if(year===2026)group=group.filter(d=>d.number===council.get(f.id));
   assert.equal(group.length,1,f.id);
   (townParts[f.townId]??=[]).push(f);
   (districtParts[group[0].number]??=[]).push(f);
  }
  assert.equal(Object.keys(townParts).length,base.towns.filter(t=>t.county===name).length);
  assert.equal(Object.keys(districtParts).length,districts.length);
  function dissolve(groups){
   return Object.fromEntries(Object.entries(groups).map(([key,rows])=>{
    const d=mergePaths(rows.map(v=>v.d));
    const box=[0,1,2,3].map(i=>(i<2?Math.min:Math.max)(...rows.map(v=>v.box[i])));
    assert.ok(d&&box.every(Number.isFinite));
    return [key,{d,box,boundaryApproximate:true,referenceDate:plan.date,memberIds:rows.map(v=>v.id).sort()}];
   }));
  }
  result.push({year,code,county:name,date:plan.date,towns:dissolve(townParts),districts:dissolve(districtParts)});
 }
 return result;
}
if(require.main===module){
 fs.mkdirSync(dir,{recursive:true});
 for(const year of [2022,2024,2026])for(const item of build(year)){
  fs.writeFileSync(path.join(dir,year+'-'+item.code+'.json'),JSON.stringify(item)+'\n');
 }
}
module.exports={build,dir};
