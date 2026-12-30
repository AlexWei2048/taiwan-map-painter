/* Small cross-engine release smoke; the full suite remains Chromium. */
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium,firefox,webkit} from 'playwright';
import {readFile} from 'node:fs/promises';
const engine=process.env.BROWSER_ENGINE||'firefox';
const driver={chromium,firefox,webkit}[engine];
assert.ok(driver,'Unknown browser engine');
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8765/';
test(engine+' desktop and mobile core workflows', {timeout:180000},async t=>{
 const browser=await driver.launch({headless:true});t.after(()=>browser.close());
 for(const viewport of [{width:1440,height:950},{width:390,height:844}]){
  const context=await browser.newContext({viewport,acceptDownloads:true});
  try{
   // The third-party analytics beacon is not part of the local app under test.
   await context.route('https://static.cloudflareinsights.com/beacon.min.js*',route=>route.fulfill({contentType:'application/javascript',body:''}));
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base);await page.waitForFunction(()=>window.History2022View?.routeReady({office:'mayor',year:2026})&&!document.documentElement.classList.contains('atlas-boot')&&!document.querySelector('#categoryHistory').hasAttribute('aria-busy'),null,{timeout:90000});
   assert.equal(new URL(page.url()).hash,'');
   assert.equal(await page.evaluate(()=>History2022View.routeSelection().view),'map');
   assert.equal(await page.locator('#regions path[data-region]').count(),22);
   assert.equal(await page.locator('#categoryHistory').getAttribute('aria-selected'),'true');
   assert.equal(await page.locator('#loadError').isVisible(),false);
   await page.locator('#categoryFuture').click();await page.locator('#countyLevel').click();
   await page.locator('#county').selectOption('');await page.waitForFunction(()=>state.level==='counties'&&state.workspaceMode==='free');
   const shape=page.locator('#regions path[data-region]').first(),id=await shape.getAttribute('data-region');
   const before=await page.evaluate(id=>state.fills.counties[id]??null,id);
   await shape.dispatchEvent('click');await page.waitForFunction(({id,before})=>(state.fills.counties[id]??null)!==before,{id,before});
   await page.locator('#undo').click();assert.equal(await page.evaluate(id=>state.fills.counties[id]??null,id),before);
   await page.locator('#categoryHistory').click();await page.waitForFunction(()=>window.History2022View?.routeReady({office:'mayor',year:2026})&&!document.querySelector('#categoryHistory').hasAttribute('aria-busy'),{},{timeout:90000});
   await page.locator('#historyViewCandidates').click();await page.locator('#historyResults tbody tr').first().waitFor();
   await page.locator('#categoryAnalysis').click();await page.locator('#historyCompareOpen').click();await page.getByRole('button',{name:'同类选举变化分析'}).click();
   await page.waitForFunction(()=>!document.getElementById('compareExportSvg').disabled,{},{timeout:90000});
   const dialog=page.locator('#historyCompareDialog'),box=await dialog.boundingBox();assert.equal(await dialog.evaluate(n=>n.tagName),'SECTION');assert.ok(box&&box.x>=-1&&box.x+box.width<=viewport.width+1,'inline comparison must fit viewport');
   const event=page.waitForEvent('download');await page.locator('#compareExportSvg').click();const file=await event;
   assert.match(file.suggestedFilename(),/\.svg$/);const svg=await readFile(await file.path(),'utf8');assert.match(svg,/<svg\b/);assert.match(svg,/选举地图对比/);
   await page.locator('#historyViewTrends').click();await dialog.waitFor({state:'hidden'});
   await page.locator('#historyTrendsPanel').waitFor({state:'visible'});
   await page.locator('#historyCompareOpen').click();await dialog.waitFor({state:'visible'});
   await page.locator('#categoryHistory').click();await dialog.waitFor({state:'hidden'});
   await page.locator('#mapWithKey').waitFor({state:'visible'});
   assert.deepEqual(errors,[],engine+' '+viewport.width+' page exceptions');
  }finally{await context.close()}
 }
});

test(engine+' compatibility entry preserves public historical and legacy forecast deep links', {timeout:240000},async t=>{
 const browser=await driver.launch({headless:true});t.after(()=>browser.close());
 for(const viewport of [{width:1440,height:950},{width:390,height:844}]){
  const context=await browser.newContext({viewport});
  try{
   await context.route('https://static.cloudflareinsights.com/beacon.min.js*',route=>route.fulfill({contentType:'application/javascript',body:''}));
   const page=await context.newPage(),errors=[],guestbookRequests=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().includes('.railway.app/'))guestbookRequests.push(r.url())});
   const entry=new URL('map-v60.html',base);entry.searchParams.set('legacyProbe','1');entry.searchParams.set('guestbook-admin','1');entry.hash='/history/township/2005/'+encodeURIComponent('台北县')+'?level=village&villageBallot=regional';
   await page.goto(entry.href);await page.waitForFunction(()=>document.querySelector('#categoryHistory')?.getAttribute('aria-selected')==='true'&&document.querySelectorAll('#villageMap path[data-unit]').length===859,null,{timeout:90000});
   assert.equal(new URL(page.url()).pathname,entry.pathname,'keep legacy path');assert.equal(new URL(page.url()).searchParams.get('legacyProbe'),'1');assert.ok(new URL(page.url()).hash.startsWith('#/history/township/2005/'));
   assert.equal(await page.locator('#villageMap path[data-unit]:not([data-location-only=true])').count(),725);assert.equal(await page.locator('#villageMap path[data-location-only=true]').count(),134);
   const first=page.locator('#villageMap path[data-unit="01:001:00:001:0001"]');assert.match(await first.getAttribute('aria-label'),/江惠贞.*460 票/);
   const townEntry=new URL(entry.href);townEntry.hash=entry.hash+'&villageTown=10001270';await page.goto(townEntry.href);await page.waitForFunction(()=>document.querySelector('#categoryHistory')?.getAttribute('aria-selected')==='true'&&document.querySelector('#villageTownFilter')?.value==='10001270'&&document.querySelectorAll('#villageMap path[data-unit]').length===15,null,{timeout:90000});
   assert.equal(new URL(page.url()).pathname,entry.pathname);assert.equal(new URL(page.url()).searchParams.get('legacyProbe'),'1');assert.equal(await page.locator('#villageTownFilter option:checked').textContent(),'金山乡');assert.equal(await page.locator('#villageMap path[data-unit][aria-label*="金山乡"]').count(),15);
   const peace=page.locator('#villageMap path[data-unit="01:001:00:019:0820"]');await peace.focus();await page.keyboard.press('Enter');const result=page.locator('#historyResultDialog[open]');await result.waitFor();assert.equal(await result.getByRole('row',{name:/游忠义.*178/}).count(),1);assert.equal(await result.getByRole('row',{name:/许春财.*142/}).count(),1);await page.getByRole('button',{name:'关闭历史结果'}).click();
   assert.equal(await page.locator('#guestbookOpen').isVisible(),false);assert.equal(await page.locator('#guestbookDialog[open],#guestbookAdminDialog[open]').count(),0);
   entry.hash='/prediction/2026/mayor/'+encodeURIComponent('台北市')+'?level=overlay';await page.goto(entry.href);await page.waitForFunction(()=>document.querySelector('#categoryFuture')?.getAttribute('aria-selected')==='true'&&state.workspaceMode==='free'&&state.level==='towns',null,{timeout:90000});
   assert.equal(new URL(page.url()).pathname,entry.pathname);assert.equal(new URL(page.url()).searchParams.get('legacyProbe'),'1');assert.equal(await page.locator('#county').inputValue(),'台北市');assert.deepEqual(errors,[],engine+' legacy '+viewport.width+' page exceptions');assert.deepEqual(guestbookRequests,[]);
  }finally{await context.close()}
 }
});
