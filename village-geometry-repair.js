/* Display-only repairs from date-matched boundary geometry. */
(function(root,factory){
 const api=factory();
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else root.VillageGeometryRepair=api;
})(globalThis,function(){
'use strict';
const file='assets/village-dated-geometry-repairs.json?v=20261221-geometry-precision2';
const eligible=path=>/^assets\/(?:village-history\/(?:2015-10-01|2019-11-21|2022-11-18|2023-09-28)\/\d{5}|map-villages-current-[1-5])\.json$/.test(path);
let pending;
function load(read){if(!pending)pending=Promise.resolve().then(()=>read(file)).catch(()=>{pending=null;return null});return pending}
function applyDatedGeometryRepair(path,rows,pack){
 if(pack?.schemaVersion!==1||!pack.files||!Array.isArray(rows))return null;
 if(!Object.hasOwn(pack.files,path))return rows;
 if(!eligible(path))return null;
 const set=pack.files[path], by=new Map(rows.map(x=>[x.id,x])), replace=new Map();
 const signature=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(16).padStart(8,'0')};
 if(!Array.isArray(set)||by.size!==rows.length)return null;
 for(const x of set){
  const p=by.get(x?.id), vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
  if(!p||replace.has(p.id)||p.townId!==x.townId||(p.nameOfficial??p.name)!==x.nameOfficial||typeof p.d!=='string'||signature(p.d)!==x.signature||
   typeof x.d!=='string'||!/^M[MLZ0-9.,-]+Z$/.test(x.d)||!vector(x.box,4)||!vector(x.center,2)||!vector(x.labelAnchor,2)||
   !vector(p.box,4)||x.box[2]<=x.box[0]||x.box[3]<=x.box[1]||x.box.some((v,i)=>Math.abs(v-p.box[i])>(path==='assets/village-history/2022-11-18/67000.json'&&x.id==='67000080004'?.018:.012)))return null;
  replace.set(p.id,{...p,d:x.d,box:x.box,center:x.center,labelAnchor:x.labelAnchor});
 }
 return rows.map(x=>replace.get(x.id)||x);
}
return{eligible,load,apply:applyDatedGeometryRepair};
});
