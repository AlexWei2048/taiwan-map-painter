import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';import {chromium} from 'playwright';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8879/';
let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}));after(()=>b?.close());
for(const [ballot,ticks] of [['regional',1765],['plains',384],['mountain',516]])test('2018 新竹县议员村里表和历史参考 '+ballot,{timeout:60000},async t=>{
 const p=await b.newPage({viewport:{width:1200,height:840}});t.after(()=>p.close());
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/council/2018/'+encodeURIComponent('新竹县')+'?level=village&villageBallot='+ballot);
 await p.locator('#villageResultsSection').waitFor();
 const out=await p.evaluate(()=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get('10004');return [d.units.length,d.units.reduce((n,u)=>n+u.votes.length,0),d.matches.size,g.date,g.exactElectionDayBoundary];});
 assert.deepEqual(out,[192,ticks,192,'2018-11-30',false]);
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),192);
 await p.locator('#villageMap path[data-unit]').first().focus();await p.keyboard.press('Enter');assert.ok((await p.locator('#villageDetail').textContent()).trim());
 await p.click('#villageView-results');assert.ok(await p.locator('#villageResultsSection tbody tr').count()>0);
 assert.deepEqual(errs,[]);
});
