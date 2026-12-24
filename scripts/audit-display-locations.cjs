const assert=require('node:assert/strict');
process.chdir(require('node:path').resolve(__dirname,'..'));
const fs=require('fs'), C=require('../history-village-core.js'), R=require('../village-geometry-repair.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')), g=read('assets/village-geography.json'), repairs=read('assets/village-dated-geometry-repairs.json'), cache=new Map();
const packs=['taichung-1996-archive-reference','chiayi-pre2010-reference','reverse-split-references'].map(n=>read('assets/'+n+'.json'));
function geo(p){if(!cache.has(p)){let a=read(p);cache.set(p,R.eligible(p)&&R.apply(p,a,repairs)||a)}return cache.get(p)}
const rows=[],errors=[];
for(const d of read('assets/village-elections/manifest.json').datasets)for(const c of d.counties)try{
 const s=read(c.file),plan=C.shardGeometrySelection(g,s),key=d.id+'-'+c.code;
 let features=C.usableVillageFeatures(s,plan.files.flatMap(geo)).filter(f=>f.county===s.county),singles=new Map(),groups=new Map();
 if(plan.status==='boundary_pending'){
  const extraPlan=C.supplementalPlan(s);
  if(extraPlan){const j=C.supplementalMatches(s,read(extraPlan.files[0]));singles=j.single;groups=j.combined}
  else for(const p of packs){const j=C.reconstructedReferences(s,p);if(j){singles=j.single;groups=j.combined;break}}
 }else{
 if(!features.length)throw Error('empty');
 singles=C.shardReferenceMatches(s,features);groups=C.shardCombinedReferences(s,features);
 }
 const used=new Set([...singles.values(),...groups.values()].flatMap(f=>f.memberIds||[f.id])),blank=features.filter(f=>!f.wholeGroupOnly&&!used.has(f.id)), missing=s.units.filter(u=>!singles.has(u.id)&&!groups.has(u.id));

 const extra=C.displayLocations(s,plan,features,singles,groups,g);
 const towns=new Set(s.units.map(u=>u.county+'|'+u.town));
 const outside=blank.filter(f=>f.town&&!towns.has(f.county+'|'+f.town)).length;
 const ids=new Set(blank.map(f=>f.id));
 for(const [id,f] of extra){
  assert((f.memberIds||[f.id]).every(code=>ids.delete(code)&&!used.has(code))&&!groups.has(id)&&!singles.has(id)&&f.locationOnly,key+' '+id);
 }
 const row={key,units:s.units.length,original:singles.size+groups.size,located:extra.size,unmapped:missing.length-extra.size,otherTowns:outside,unmatchedShapes:ids.size-outside};
 assert(row.unmatchedShapes>=0&&row.unmapped>=0);
 rows.push(row);
}catch(e){errors.push([c.file,e.message])}
assert.deepEqual(errors,[]);
const sums=Object.fromEntries(Object.keys(rows[0]).slice(1).map(k=>[k,rows.reduce((sum,r)=>sum+r[k],0)]));
console.log({maps:rows.length,improved:rows.filter(r=>r.located).length,withUnmatchedShapes:rows.filter(r=>r.unmatchedShapes).length,withoutGeometry:rows.filter(r=>!r.original&&!r.located).length,...sums});
console.log(rows.find(r=>r.key==='2005-mayor-regional-10019'));
if(process.argv[2])fs.writeFileSync(process.argv[2],[Object.keys(rows[0]).join(','),...rows.map(r=>Object.values(r).join(','))].join('\n')+'\n');
