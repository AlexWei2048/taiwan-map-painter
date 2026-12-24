import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createRequire} from 'node:module';
const read=createRequire(import.meta.url);
const pack=read('../assets/reverse-split-references.json');
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8873/';
test('Every rebuilt county loads its own original reporting units and visible polygons',{timeout:600000},async t=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});t.after(()=>b.close());
 const failures=[];
 for(const [k,spec] of Object.entries(pack.cases)){
  if(k.endsWith('-10019')||k.endsWith('-10021'))continue; // dedicated archive and An-Nan tests verify replacement shapes
  const s=read('../assets/village-elections/'+k.slice(0,-6)+'/'+k.slice(-5)+'.json');
  const p=await b.newPage({viewport:{width:s.year%2?390:1280,height:920}});
  p.on('pageerror',e=>failures.push([k,e.message]));
  const y=s.office==='mayor'?s.year+1:s.year;
  try{
   await p.goto(base+'#/history/'+s.office+'/'+y+'/'+encodeURIComponent(s.county)+'?level=village&villageBallot='+s.ballot);
   await p.waitForSelector('#villageResultsSection',{timeout:18000});
   const paths=await p.evaluate(()=>[...document.querySelectorAll('#villageMap path[data-reconstructed]')].filter(n=>n.getBoundingClientRect().width>0).map(n=>[n.dataset.unit,n.getAttribute('d')]));
   const m=new Map(paths);
   assert.equal(m.size,spec.links.length);
   for(const [id,,,,,shape] of spec.links)assert.ok(m.get(id)===pack.geos[shape].d);
   console.log(k,m.size);
  }catch(e){failures.push([k,e.message.slice(0,100)]);console.log('FAIL',k,e.message.slice(0,90))}
  finally{await p.close()}
 }
 assert.deepEqual(failures,[]);
});
