import test from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';import {createRequire} from 'node:module';
const read=createRequire(import.meta.url),pack=read('../assets/chiayi-pre2010-reference.json');
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8873/';
test('Four Chiayi pre-2010 historical maps draw only individually verified original returns',{timeout:180000},async t=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});t.after(()=>b.close());
 for(const [k,spec] of Object.entries(pack.cases)){
 const s=read('../assets/village-elections/'+k.slice(0,-6)+'/'+k.slice(-5)+'.json'),p=await b.newPage({viewport:{width:1280,height:920}});
 try{
 const cy=s.year===2009?2010:s.year;
 await p.goto(base+'#/history/'+s.office+'/'+cy+'/'+encodeURIComponent(s.county)+'?level=village&villageBallot='+s.ballot);await p.waitForSelector('#villageResultsSection',{timeout:20000});
 const paths=await p.evaluate(()=>[...document.querySelectorAll('#villageMap path[data-reconstructed]')].map(n=>[n.dataset.unit,n.getAttribute('d'),n.getAttribute('fill')]));
 const m=new Map(paths.map(x=>[x[0],x]));assert.equal(m.size,52);for(const [id,,,,,shape] of spec.links)assert.equal(m.get(id)[1],pack.geos[shape].d);
 assert.ok((await p.locator('#villageCoverage').textContent()).includes('52/'));assert.ok((await p.locator('body').textContent()).includes('栅格配准'));assert.ok(paths.some(x=>x[2]&&x[2]!=='#e5e7eb'));
 console.log(k,m.size);
 }finally{await p.close()}
 }
});
