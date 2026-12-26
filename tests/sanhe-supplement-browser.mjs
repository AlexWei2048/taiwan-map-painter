import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8765/';
const county=encodeURIComponent('屏东县');
let browser;
before(async()=>{browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{})});});
after(async()=>browser.close());
async function sanhe(page,office,year,ballot='regional'){
 await page.goto(base+'#/history/'+office+'/'+year+'/'+county+'?level=village&villageBallot='+ballot);
 await page.waitForFunction(()=>globalThis.HistoryVillages?.getData()?.shards?.[0]?.countyCode==='10013');
 await page.locator('#villageTownFilter').selectOption('10013280');
 const v=await page.locator('#villageFilter option').evaluateAll(o=>o.find(x=>x.textContent.includes('三和村'))?.value);
 assert.ok(v);await page.locator('#villageFilter').selectOption(v);
 return v;
}
for(const width of [1280,390])test('Sanhe contemporaneous supplement stays separate from main maps, width '+width,{timeout:45000},async t=>{
 const p=await browser.newPage({viewport:{width,height:900},acceptDownloads:true});t.after(()=>p.close());
 const key=await sanhe(p,'mayor',2026);
 const c=p.locator('#villageSanheReference');await c.waitFor({timeout:3500});
 assert.match(await c.textContent(),/不代表当届法定界线/);
 assert.equal(await p.locator('#villageMap [data-unit='+JSON.stringify(key)+']').count(),0);
 assert.equal(await p.evaluate(k=>HistoryVillages.getData().matches.has(k),key),false);
 assert.equal(await c.getByRole('img').locator('path').count(),1);
 assert.notEqual(await c.getByRole('img').locator('path').getAttribute('fill'),'none');
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const exportEvent=p.waitForEvent('download');
 await c.getByRole('button',{name:'导出三和村参考图 SVG'}).click();
 const exported=await readFile(await (await exportEvent).path(),'utf8');
 assert.match(exported,/三和村飞地参考图/); assert.match(exported,/不代表当届法定界线/);
 const b=c.getByRole('button',{name:'查看三和村票表'});
 await b.focus();await p.keyboard.press('Enter');
 assert.match(await p.getByRole('dialog').textContent(),/三和村/);
 assert.match(await p.getByRole('dialog').textContent(),/902|719/);
});
test('Sanhe 2026 supplemental feature is not backdated into 2024', {timeout:30000},async t=>{
 const p=await browser.newPage();t.after(()=>p.close());await sanhe(p,'president',2024);
 assert.equal(await p.locator('#villageSanheReference').count(),0);
});

for(const office of ['township','council']) test('Sanhe reference uses only its '+office+' ballot and does not count a main-map match',{timeout:45000},async t=>{
 const p=await browser.newPage();t.after(()=>p.close());
 const key=await sanhe(p,office,2026);
 const c=p.locator('#villageSanheReference');await c.waitFor({timeout:3500});
 assert.equal(await p.evaluate(k=>HistoryVillages.getData().matches.has(k),key),false);
 assert.doesNotMatch(await c.textContent(),/902 票/);
});

for(const [ballot,leader] of [['plains',24],['mountain',950]])test('Sanhe reference reads verified '+ballot+' village votes without main-map overlap',{timeout:45000},async t=>{
 const p=await browser.newPage({viewport:{width:390,height:900}});t.after(()=>p.close());
 const key=await sanhe(p,'council',2026,ballot),c=p.locator('#villageSanheReference');await c.waitFor({timeout:5000});
 assert.match(await c.textContent(),new RegExp(String(leader)+' 票'));
 assert.match(await c.textContent(),/不代表当届法定界线/);
 assert.equal(await p.locator('#villageMap [data-unit='+JSON.stringify(key)+']').count(),0);
 assert.equal(await p.evaluate(k=>HistoryVillages.getData().matches.has(k),key),false);
});

for(const width of [1280,390])for(const [office,ballot,votes] of [['president','regional',957],['legislative','regional',26],['legislative','party',1052],['legislative','plains',9],['legislative','mountain',900]])test('Sanhe 2024 official reference '+office+' '+ballot+' '+width,{timeout:45000},async t=>{
 const p=await browser.newPage({viewport:{width,height:900},acceptDownloads:true});t.after(()=>p.close());
 await p.goto(base+'#/history/'+office+'/2024/'+county+'?level=village&villageBallot='+ballot);
 await p.waitForFunction(b=>globalThis.HistoryVillages?.getData()?.shards?.[0]?.countyCode==='10013'&&HistoryVillages.getData().shards[0].ballot===b,ballot);
 await p.locator('#villageTownFilter').selectOption('10013280');const key='10:013:01:280:0006';await p.locator('#villageFilter').selectOption(key);
 const c=p.locator('#villageSanhe2024Reference');await c.waitFor({timeout:5000});const txt=await c.textContent();
 assert.match(txt,/2023-03-17/);assert.match(txt.replaceAll(',',''),new RegExp('领先：'+votes+' 票'));assert.doesNotMatch(txt,/2026-11/);
 assert.equal(await p.locator('#villageSanheReference').count(),0);assert.equal(await p.evaluate(k=>HistoryVillages.getData().features.has(k)||HistoryVillages.getData().matches.has(k),key),false);
 assert.equal(await c.getByRole('img').locator('path').count(),1);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const event=p.waitForEvent('download');await c.getByRole('button',{name:'导出三和村参考图 SVG'}).click();const d=await event;assert.ok(d.suggestedFilename().includes(ballot));const out=await readFile(await d.path(),'utf8');assert.match(out,/2023-03-17/);assert.match(out,/不代表当届法定界线/);
 await c.getByRole('button',{name:'查看三和村票表'}).click();assert.match(await p.getByRole('dialog').textContent(),/三和村/);
});
