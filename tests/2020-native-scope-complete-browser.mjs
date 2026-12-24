import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
let b;
before(async()=>b=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{})}));
after(async()=>b?.close());
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8820/';
for(const [ballot,n] of [['plains',10],['mountain',11]])for(const [county,units,maps,zeros] of [['台北市',456,454,ballot==='plains'?11:21],['台东县',147,132,ballot==='plains'?0:4],['嘉义市',2,0,0]])test(county+' '+ballot+' honors exact matches and original reporting units',{timeout:50000},async t=>{
 const p=await b.newPage({viewport:{width:1220,height:920},acceptDownloads:true});
 t.after(()=>p.close());
 p.on('pageerror',err=>assert.fail(err.message));
 const route=base+'#/history/legislative/2020/'+encodeURIComponent(county)+'?level=village&villageBallot='+ballot;
 await p.goto(route);
 await p.waitForFunction(()=>document.querySelector('#villageResultsSection')&&HistoryVillages.getData()?.shards?.length===1);
 const state=await p.evaluate(()=>{const d=HistoryVillages.getData();return {units:d.units.length,maps:d.matches.size,zeros:d.units.filter(u=>u.statistics.valid_votes===0&&d.matches.has(u.id)).length,candidates:d.shards[0].candidates.length,plan:d.geometryByCounty.get(d.shards[0].countyCode),types:d.units.map(u=>u.unitType)}});
 assert.deepEqual([state.units,state.maps,state.zeros,state.candidates],[units,maps,zeros,n]);
 assert.equal(await p.locator('#villageMap path[data-unit]:not([data-reporting-level=town])').count(),maps);
 if(county==='嘉义市'){
  const nodes=p.locator('#villageMap path[data-reporting-level=town]');
  assert.deepEqual(await nodes.evaluateAll(ns=>ns.map(n=>[n.dataset.combinedMembers,n.getBoundingClientRect().width>0,n.getAttribute('d').split('M').length-1])),[['39',true,1],['45',true,1]]);
  assert.match(await p.locator('.village-source-info').textContent(),/颜色仅表示全区结果/);
 }
 assert.equal(Boolean(state.plan?.exactElectionDayBoundary),false);
 if(!maps){assert.deepEqual(state.types,['unresolved','unresolved']);assert.match(await p.locator('#villageWorkspace').innerText(),/未核实|暂不着色|边界|不着色/);}
});
for(const ballot of ['plains','mountain'])test('2024 Chiayi district totals override empty placeholder shapes '+ballot,async t=>{
 const p=await b.newPage({viewport:{width:390,height:880}});t.after(()=>p.close());
 await p.goto(base+'#/history/legislative/2024/'+encodeURIComponent('嘉义市')+'?level=village&villageBallot='+ballot);
 await p.waitForSelector('#villageMap path[data-reporting-level=town]');
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),2);
 assert.deepEqual(await p.evaluate(()=>HistoryVillages.getData().units.filter(u=>u.statistics.registered_voters).map(u=>u.statistics.valid_votes)),ballot==='plains'?[84,96]:[200,122]);
});
