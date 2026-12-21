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
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),maps);
 assert.equal(Boolean(state.plan?.exactElectionDayBoundary),false);
 if(!maps){assert.deepEqual(state.types,['unresolved','unresolved']);assert.match(await p.locator('#villageWorkspace').innerText(),/未核实|暂不着色|边界|不着色/);}
});
