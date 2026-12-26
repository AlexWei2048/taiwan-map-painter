import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8765/';
let browser;
before(async()=>{browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{})});});
after(async()=>browser.close());
for(const [width,county,town,id] of [[390,'新竹县','10004010','10:004:00:010:0001'],[1280,'连江县','09007010','09:007:00:010:0A01']])test('2022 D1 original link '+county+' '+width,{timeout:45000},async t=>{
 const p=await browser.newPage({viewport:{width,height:900}});t.after(()=>p.close());const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/township/2022/'+encodeURIComponent(county)+'?level=village&villageBallot=regional');
 await p.waitForFunction(()=>HistoryVillages?.getData()?.shards?.[0]?.year===2022&&HistoryVillages.getData().shards[0].office==='township');
 await p.locator('#villageTownFilter').selectOption(town);
 const feature=p.locator('#villageMap [data-unit='+JSON.stringify(id)+']');await feature.focus();await p.keyboard.press('Enter');
 const link=p.locator('#historyDialogMessage').getByRole('link',{name:'原始票表'});
 assert.match(await link.getAttribute('href'),/\/D1\/elctks\.csv$/);assert.equal(await link.textContent(),'原始票表');assert.deepEqual(errors,[]);
});
