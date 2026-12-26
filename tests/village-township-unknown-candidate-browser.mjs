import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8765/';
const route=base+'#/history/township/1994/'+encodeURIComponent('台东县')+'?level=village&villageBallot=regional&villageTown=10014160';
let browser;
before(async()=>{browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{})});});
after(async()=>browser.close());
for(const width of [1280,390])test('1994 Lanyu candidate colors identify real leaders, not inferred parties; width '+width,{timeout:60000},async t=>{
 const p=await browser.newPage({viewport:{width,height:900},acceptDownloads:true});t.after(()=>p.close());const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(route);await p.waitForFunction(()=>globalThis.HistoryVillages?.getState()?.metric==='candidateLead'&&document.querySelectorAll('#villageMap path[data-unit]').length===4);
 assert.equal(await p.locator('#villageMetric').inputValue(),'candidateLead');
 const colors=await p.locator('#villageMap path[data-unit]').evaluateAll(paths=>Object.fromEntries(paths.map(x=>[x.dataset.unit,x.getAttribute('fill')])));
 assert.equal(colors['lanyu:1994:township:1'],colors['lanyu:1994:township:2']);assert.equal(colors['lanyu:1994:township:3'],colors['lanyu:1994:township:4']);assert.notEqual(colors['lanyu:1994:township:1'],colors['lanyu:1994:township:3']);
 const legend=p.locator('.village-legend');let txt=await legend.textContent();assert.match(txt,/廖班佳.*57\.14%/);assert.match(txt,/谢朱明.*42\.86%/);assert.match(txt,/2 个村里领先/);
 assert.match(await p.locator('.village-legend-card').textContent(),/识别色不代表政党/);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const svg=await p.evaluate(()=>HistoryVillages.preparedSvg());assert.match(svg,/候选人领先（识别色不代表政党）/);assert.match(svg,/廖班佳/);assert.match(svg,/谢朱明/);assert.match(svg,/#a36b46/i);assert.match(svg,/#65788b/i);
 const first=p.locator('#villageMap [data-unit="lanyu:1994:township:1"]');await first.focus();await p.keyboard.press('Enter');
 const dialog=p.getByRole('dialog');await dialog.waitFor();assert.match(await dialog.textContent(),/廖班佳/);assert.match(await dialog.textContent(),/谢朱明/);assert.match(await dialog.textContent(),/242/);assert.match(await dialog.textContent(),/政党资料缺失/);await p.keyboard.press('Escape');
 await p.locator('#villageMetric').selectOption('party');await p.waitForFunction(()=>HistoryVillages.getState().metric==='party');
 assert.deepEqual(await p.locator('#villageMap path[data-unit]').evaluateAll(paths=>[...new Set(paths.map(x=>x.getAttribute('fill')))]),['#ddd8d1']);
 txt=await legend.textContent();assert.match(txt,/党籍资料不足，政党领先待核/);assert.doesNotMatch(txt,/政党资料缺失.*100(?:\.00)?%/);
 assert.match(await p.evaluate(()=>HistoryVillages.preparedSvg()),/党籍资料不足，政党领先待核/);
 if(width===1280){await p.goto(route+'&villageMetric=party');await p.waitForFunction(()=>HistoryVillages.getState().metric==='party'&&document.querySelectorAll('#villageMap path[data-unit]').length===4);assert.equal(await p.locator('#villageMetric').inputValue(),'party');}
 assert.deepEqual(errors,[]);
});
