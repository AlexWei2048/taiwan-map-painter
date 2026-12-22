import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const url=process.env.MAP_TEST_URL||'http://127.0.0.1:8817/';
test('2024 both ballots draw each complete group, leaving original single rows unpainted',{timeout:240000},async t=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});t.after(()=>b.close());
 for(const [i,county] of ['金门县','新竹县','彰化县','澎湖县','高雄市'].entries())for(const ballot of ['plains','mountain']){
  const p=await b.newPage({viewport:{width:ballot==='plains'?1280:390,height:900}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url+'#/history/legislative/2024/'+encodeURIComponent(county)+'?level=village&villageBallot='+ballot);
  await p.waitForSelector('#villageMap path[data-combined-members]');
  const result=await p.evaluate(()=>{
   const d=HistoryVillages.getData(),paths=[...document.querySelectorAll('#villageMap path[data-unit]')];
   return [d.combined.size,paths.filter(n=>n.dataset.combinedMembers&&n.getBoundingClientRect().width>0&&d.combined.get(n.dataset.unit)?.d===n.getAttribute('d')).length,
    paths.filter(n=>d.units.some(u=>u.id===n.dataset.unit&&u.scopeReason==='single_line_also_in_merged_scope')).length];
  });
  const count=(ballot==='plains'?[6,1,2,6,78]:[6,1,3,7,70])[i];
  assert.deepEqual(result,[count,count,0],county+ballot);assert.deepEqual(errors,[]);await p.close();
 }
});
test('a missing county in a shared layer leaves other county maps intact',{timeout:90000},async t=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});t.after(()=>b.close());
 const p=await b.newPage();
 await p.route('**/map-villages-current-3.json*',async route=>{
  const response=await route.fetch();
  await route.fulfill({response,json:(await response.json()).filter(f=>f.county!=='宜兰县')});
 });
 await p.goto(url+'#/history/mayor/2026?level=village&villageBallot=regional');
 await p.waitForFunction(()=>window.HistoryVillages?.getData()?.geometryByCounty?.size===22,null,{timeout:60000});
 const counts=await p.evaluate(()=>{
  const d=HistoryVillages.getData();
  return ['10002','10007','10013'].map(c=>[d.geometryByCounty.get(c).status,d.units.filter(u=>u.countyCode===c&&d.features.has(u.id)).length]);
 });
 assert.deepEqual(counts,[['read_failure',0],['current_reference',591],['current_reference',442]]);
});
