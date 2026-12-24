const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-village-core.js'),g=require('../assets/village-geography.json');
const src=require('node:fs').readFileSync(require.resolve('../history-village-core.js'),'utf8');
const pins=JSON.parse(src.match(/const conversions94=Object.freeze\((.*)\);/)[1]);
for(const [office,idx] of [['governor',2],['provincial-council',3]])test('1994 '+office+' old village code and exact merger target are both required',()=>{
 let n=0;
 for(const code of ['10001','10006','10011','10012']){
  const s=require('../assets/village-elections/1994-'+office+'-regional/'+code+'.json'),p=C.shardGeometrySelection(g,s),f=C.usableVillageFeatures(s,require('../'+p.files[0]));
  const strict=C.shardReferenceMatches(s,f);
  const locate=geo=>C.displayLocations(s,p,geo,strict,new Map(),g);
  const got=locate(f),changed=locate(f.map(x=>pins[x.id]?{...x,geoOriginalId:'wrong'}:x));
  for(const [id,r] of Object.entries(pins))if(id.startsWith(code)){
   const key=r[idx],x=got.get(key);
   a.ok(x?.locationOnly);a.equal(x.id,id);a.equal(x.geoOriginalId,r[1]);a.equal(x.nameOfficial,r[0]);a.equal(strict.has(key),false);
   a.ok(!changed.has(key));n++;
  }
 }
 a.equal(n,162);
});
