import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8765/';
let browser;
before(async()=>{browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{})});});
after(async()=>browser.close());
for(const[width,town,id,ballot,row]of [[390,'source:2026-mayor:64000:內門區','2026-11-28:council:64000:13:內門區:內南里','mountain',51],[1280,'source:2026-mayor:64000:仁武區','2026-11-28:council:64000:12:仁武區:中華里','plains',880]])test('2026 official ZIP row link '+ballot+' '+width,{timeout:45000},async t=>{
 const p=await browser.newPage({viewport:{width,height:900}});t.after(()=>p.close());const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/council/2026/'+encodeURIComponent('高雄市')+'?level=village&villageBallot='+ballot);
 await p.waitForFunction(b=>HistoryVillages?.getData()?.shards?.[0]?.countyCode==='64000'&&HistoryVillages.getData().shards[0].ballot===b,ballot);
 await p.locator('#villageTownFilter').selectOption(town);
 const feature=p.locator('#villageMap [data-unit='+JSON.stringify(id)+']');await feature.focus();await p.keyboard.press('Enter');
 const link=p.locator('#historyDialogMessage').getByRole('link',{name:/中选会原表（ZIP）/});
 assert.equal(await link.getAttribute('href'),'https://vote.cec.gov.tw/home/assets/all.zip');assert.match(await link.textContent(),new RegExp('第'+row+'行'));assert.deepEqual(errors,[]);
});
