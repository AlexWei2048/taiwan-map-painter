import test from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';import {createRequire} from 'node:module';
const read=createRequire(import.meta.url),pack=read('../assets/chiayi-pre2010-reference.json'),proof=read('../reports/research-handoffs/20261226-2008-chiayi-pre2010-vector-reference/proof.json'),proof2009=read('../reports/research-handoffs/20261226-2009-chiayi-pre2010-vector-reference/proof.json'),graph=read('../assets/by-election-village-reference/chiayi-pre201002/10020.json');
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8873/';
test('Chiayi three 2008 and two 2009 historical vector maps draw only individually verified original returns',{timeout:240000},async t=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});t.after(()=>b.close());
 for(const [ballot,spec] of Object.entries(proof.shards)){
 const s=read('../assets/village-elections/2008-'+ballot+'/10020.json'),p=await b.newPage({viewport:{width:1280,height:920}});
 try{
 await p.goto(base+'#/history/'+s.office+'/2008/'+encodeURIComponent(s.county)+'?level=village&villageBallot='+s.ballot);
 await p.waitForFunction(()=>HistoryVillages.getData()?.matches?.size===106,null,{timeout:25000});
 const paths=await p.evaluate(()=>[...document.querySelectorAll('#villageMap path[data-unit]')].map(n=>[n.dataset.unit,n.getAttribute('d'),n.getAttribute('fill')]));
 const m=new Map(paths.map(x=>[x[0],x]));assert.equal(m.size,106);
 for(const row of spec.rows)assert.equal(m.get(row.id)[1],graph.find(f=>f.id===row.mapId).d);
 for(const row of spec.held)assert.ok(!m.has(row.id));
 assert.ok((await p.locator('#villageCoverage').textContent()).includes('106/'));assert.ok((await p.locator('body').textContent()).includes('历史参考边界'));assert.equal(await p.locator('#villageMap path[data-reconstructed]').count(),0);console.log('2008-'+ballot,m.size);
 }finally{await p.close()}
 }
 for(const [ballot,spec] of Object.entries(proof2009.shards)){
 const s=read('../assets/village-elections/2009-'+ballot+'/10020.json'),p=await b.newPage({viewport:{width:1280,height:920}});
 try{
 await p.goto(base+'#/history/'+s.office+'/2010/'+encodeURIComponent(s.county)+'?level=village&villageBallot='+s.ballot);
 await p.waitForFunction(()=>HistoryVillages.getData()?.matches?.size===106,null,{timeout:25000});
 const paths=await p.evaluate(()=>[...document.querySelectorAll('#villageMap path[data-unit]')].map(n=>[n.dataset.unit,n.getAttribute('d'),n.getAttribute('fill')]));
 const m=new Map(paths.map(x=>[x[0],x]));assert.equal(m.size,106);
 for(const row of spec.rows)assert.equal(m.get(row.id)[1],graph.find(f=>f.id===row.mapId).d);
 for(const row of spec.held)assert.ok(!m.has(row.id));
 assert.ok((await p.locator('#villageCoverage').textContent()).includes('106/'));assert.ok((await p.locator('body').textContent()).includes('历史参考边界'));assert.equal(await p.locator('#villageMap path[data-reconstructed]').count(),0);assert.ok(paths.some(x=>x[2]&&x[2]!=='#e5e7eb'));
 console.log('2009-'+ballot,m.size);
 }finally{await p.close()}
 }
});
test('Chiayi 2016 A001 district totals and 2008 historical vector party map match ballot colors',{timeout:150000},async t=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});t.after(()=>b.close());
 for(const [year,ballot,width] of [[2016,'plains',1280],[2016,'mountain',412],[2008,'party',1280]]){
  const p=await b.newPage({viewport:{width,height:860}});
  try{
   await p.goto(base+'#/history/legislative/'+year+'/'+encodeURIComponent('嘉义市')+'?level=village&villageBallot='+ballot);
   await p.waitForSelector('#villageMap path[data-unit]');
   const rows=await p.evaluate(()=>{
    const d=HistoryVillages.getData();
    return [...document.querySelectorAll('#villageMap path[data-unit]')].map(path=>{
     const u=d.units.find(x=>x.id===path.dataset.unit),r=HistoryVillageCore.result(u,d.candidates,{basis:'party'});
     return {expected:predictionParty(r.chosen.party).color,fill:path.getAttribute('fill'),votes:r.chosen.votes,
       label:path.getAttribute('aria-label'),members:path.dataset.combinedMembers};
    });
   });
   assert.equal(rows.length,year===2016?2:106);
   for(const r of rows){assert.equal(r.fill,r.expected);assert.ok(r.label.includes(r.votes.toLocaleString('zh-CN')+' 票'))}
   if(year===2016){
    assert.deepEqual(rows.map(r=>r.members).sort(),['39','45']);
    await p.selectOption('#villageTownFilter','10020010');
    await p.locator('#villageMap path[data-unit]').first().focus();await p.keyboard.press('Enter');
    await p.locator('#historyResultDialog[open]').waitFor();
   }
  }finally{await p.close()}
 }
});
