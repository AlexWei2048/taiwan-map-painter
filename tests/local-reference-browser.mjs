import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
test('All local county maps use the selected year and Hsinchu districts follow dated villages',{timeout:240000},async t=>{
 const b=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{})});t.after(()=>b.close());
 for(const year of [2022,2026]){
  const p=await b.newPage({viewport:{width:year===2022?1440:390,height:940}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto((process.env.MAP_TEST_URL||'http://127.0.0.1:8765/')+'#/history/council/'+year+'/'+encodeURIComponent('新竹市'));
  await p.waitForFunction(y=>window.History2022View?.year()===y&&currentItems().some(f=>f.county==='新竹市'&&f.referenceDate),year,{timeout:20000});
  const date=year===2022?'2022-11-18':'2026-11-26';
  assert.deepEqual(await p.evaluate(d=>currentItems().filter(f=>f.referenceDate===d).map(f=>f.memberIds.length).sort((a,b)=>a-b),date),[15,17,24,30,36]);
  assert.deepEqual(await p.evaluate(d=>History2022View.allTowns().filter(t=>t.referenceDate===d).map(t=>t.memberIds.length).sort((a,b)=>a-b),date),[24,45,53]);
  const counties=await p.locator('#historyCounty option').evaluateAll(options=>options.map(o=>o.value).filter(Boolean));
  assert.equal(counties.length,22);
  let districts=0,towns=0;
  for(const county of counties){
   await p.locator('#historyCounty').selectOption(county);
   await p.waitForFunction(([c,d])=>currentItems().some(f=>f.county===c&&f.referenceDate===d),[county,date],{timeout:10000});
   const counts=await p.evaluate(([c,d])=>{
    const a=currentItems().filter(f=>f.referenceDate===d);
    const b=History2022View.allTowns().filter(f=>f.referenceDate===d);
    if([...a,...b].some(f=>f.county!==c))throw Error('wrong county');
    return [a.length,b.length];
   },[county,date]);
   districts+=counts[0];towns+=counts[1];
  }
  assert.deepEqual([districts,towns],[year===2022?160:161,368]);
  await p.locator('#historyCounty').selectOption('');
  assert.equal(await p.evaluate(()=>History2022View.allTowns().some(t=>t.referenceDate)),false);
  assert.deepEqual(errors,[]);await p.close();
 }
});
test('2024 regional districts retain county and town identities through a year switch',{timeout:180000},async t=>{
 const b=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{})});t.after(()=>b.close());
 const p=await b.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.MAP_TEST_URL||'http://127.0.0.1:8765/')+'#/history/legislative/2024/'+encodeURIComponent('台北市')+'?ballot=regional');
 await p.waitForFunction(()=>window.History2022View?.legislativeFeatures().some(f=>f.referenceDate));
 const names=await p.locator('#historyCounty option').evaluateAll(options=>options.map(o=>o.value).filter(Boolean));
 assert.equal(names.length,22);let districts=0,towns=0;
 for(const name of names){
  await p.locator('#historyCounty').selectOption(name);
  await p.waitForFunction(c=>History2022View.legislativeFeatures().some(f=>f.referenceDate==='2023-09-28'&&f.county===c),name,{timeout:10000});
  const counts=await p.evaluate(()=>[History2022View.legislativeFeatures(),History2022View.allTowns()].map(a=>a.filter(f=>f.referenceDate==='2023-09-28').length));
  districts+=counts[0];towns+=counts[1];
 }
 assert.deepEqual([districts,towns],[73,368]);
 await p.locator('#historyYear').selectOption('2020');
 await p.waitForFunction(()=>History2022View.year()===2020);
 assert.equal(await p.evaluate(()=>History2022View.legislativeFeatures().some(f=>f.referenceDate==='2023-09-28')),false);
 assert.deepEqual(errors,[]);
});
