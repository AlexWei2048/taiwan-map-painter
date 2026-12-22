import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';import {chromium} from 'playwright';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8879/';
let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}));after(()=>b?.close());
for(const [city,code,ballot,total,match,ticks] of [['台北市','63000','regional',456,454,9457],['台北市','63000','plains',456,454,456],['台北市','63000','mountain',456,454,912],['新北市','65000','plains',1032,1027,5160],['新北市','65000','mountain',1032,1027,3096]])test(city+' 2018 议员村里表及历史参考 '+ballot,{timeout:60000},async t=>{
 const p=await b.newPage({viewport:{width:1200,height:840}});t.after(()=>p.close());
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/council/2018/'+encodeURIComponent(city)+'?level=village&villageBallot='+ballot);
 await p.locator('#villageResultsSection').waitFor();
 const out=await p.evaluate(c=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get(c);return [d.units.length,d.units.reduce((n,u)=>n+u.votes.length,0),d.matches.size,g.date,g.exactElectionDayBoundary];},code);
 assert.deepEqual(out,[total,ticks,match,'2018-11-30',false]);
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),match);
 await p.locator('#villageMap path[data-unit]').first().focus();await p.keyboard.press('Enter');assert.ok((await p.locator('#villageDetail').textContent()).trim());
 await p.click('#villageView-results');assert.ok(await p.locator('#villageResultsSection tbody tr').count()>0);
 assert.deepEqual(errs,[]);
});
