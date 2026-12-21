'use strict';
const {test}=require('node:test'), A=require('node:assert/strict'), fs=require('node:fs'), C=require('../history-village-core.js');
const read=p=>JSON.parse(fs.readFileSync(p));
test('same-vintage display repairs verify their old outline and never change village identity',()=>{
 const p=read('assets/village-dated-geometry-repairs.json');
 A.equal(Object.keys(p.files).length,21);
 let count=0;
 for(const [path,set] of Object.entries(p.files)){
  const rows=read(path), next=C.applyDatedGeometryRepair(path,rows,p);
  A.ok(next); A.deepEqual(next.map(x=>x.id),rows.map(x=>x.id));
  for(const patch of set){
   const i=rows.findIndex(x=>x.id===patch.id); A.notEqual(i,-1);
   A.equal(next[i].d,patch.d); A.equal(next[i].townId,rows[i].townId); A.equal(next[i].nameOfficial,rows[i].nameOfficial);
  }
  count+=set.length;
  const first=set[0], i=rows.findIndex(x=>x.id===first.id),bad=rows.slice();bad[i]={...bad[i],d:bad[i].d+'Z'};
  A.equal(C.applyDatedGeometryRepair(path,bad,p),null);
 }
 A.equal(count,218);
});
