import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';import {chromium} from 'playwright';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8879/';
let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}));after(()=>b?.close());
for(const [office,city,code,total,count,ticks] of [['mayor','澎湖县','10016',96,84,672],['mayor','嘉义市','10020',84,71,336],['mayor','高雄市','64000',891,734,3564],['mayor','桃园市','68000',504,455,2520],['council','澎湖县','10016',96,84,957],['township','澎湖县','10016',96,84,223]])test(office+' '+city+' 2018 日期参考和原表',{timeout:60000},async t=>{
 const p=await b.newPage({viewport:{width:1200,height:840}});t.after(()=>p.close());
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/'+office+'/2018/'+encodeURIComponent(city)+'?level=village&villageBallot=regional');
 await p.locator('#villageResultsSection').waitFor();
 const out=await p.evaluate(c=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get(c);return [d.units.length,d.units.reduce((n,u)=>n+u.votes.length,0),d.matches.size,g.date,g.exactElectionDayBoundary];},code);
 assert.deepEqual(out,[total,ticks,count,'2018-11-30',false]);
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),count);
 await p.locator('#villageMap path[data-unit]').first().focus();await p.keyboard.press('Enter');assert.ok((await p.locator('#villageDetail').textContent()).trim());
 await p.click('#villageView-results');assert.ok(await p.locator('#villageResultsSection tbody tr').count()>0);
 assert.deepEqual(errs,[]);
});
