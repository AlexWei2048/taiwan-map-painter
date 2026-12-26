import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8921/';
let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}));after(()=>b?.close());
for(const width of [1200,430])test('1991 Lienchiang original vote groups and early route '+width,{timeout:90000},async t=>{
 const p=await b.newPage({viewport:{width,height:840}});t.after(()=>p.close());const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/national-assembly/1991/'+encodeURIComponent('连江县')+'?level=village&villageBallot=regional');
 await p.locator('#villageMatsu1991Scope').waitFor({state:'attached'});
 await p.waitForFunction(()=>/^1991年“国大代表”选举结果 · 马祖 · 村里$/.test(document.querySelector('#scopeTitle')?.innerText||'')&&document.querySelectorAll('#villageMap [data-combined-members]').length===7&&window.HistoryVillages?.getData()?.shards?.some(s=>s.countyCode==='09007'&&s.coverageScope==='matsu1991_contemporary_village_group_returns'));
 assert.match(await p.locator('#scopeTitle').innerText(),/^1991年“国大代表”选举结果 · 马祖 · 村里$/);
 assert.deepEqual(await p.evaluate(()=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get('09007');return [d.units.length,d.matches.size,d.combined.size,g.status,g.exactElectionDayBoundary]}),[13,6,7,'historical_reference',false]);
 assert.equal(await p.locator('#villageMap [data-combined-members]').count(),7);
 for(const id of ['matsu:1991:assembly:0005','matsu:1991:assembly:0006']){const group=p.locator('#villageMap path[data-unit="'+id+'"][data-combined-members]');assert.equal(await group.count(),1);assert.ok(await group.getAttribute('d'));}
 assert.equal(await p.locator('#villageMap path[data-unit="matsu:1991:assembly:0004"]').count(),1);
 await p.selectOption('#villageTownFilter','09007010');const loc=p.locator('#villageMap path[data-unit="matsu:1991:assembly:0001"]');await loc.waitFor();await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();const d=(await p.locator('#historyResultDialog').innerText()).replace(/,/g,'');for(const n of ['354','61','84'])assert.ok(d.includes(n));assert.match(d,/1991/);assert.ok(!d.includes('300席仅全国分配'));
 await p.locator('#closeHistoryResult').click();await p.selectOption('#historyScale','county');await p.locator('#earlyHistoryMap').waitFor();await p.locator('#villageWorkspace').waitFor({state:'hidden'});assert.equal(await p.locator('#villageWorkspace').isVisible(),false);
 await p.selectOption('#historyScale','village');await p.locator('#villageMatsu1991Scope').waitFor({state:'attached'});await p.waitForFunction(()=>/^1991年“国大代表”选举结果 · 马祖 · 村里$/.test(document.querySelector('#scopeTitle')?.innerText||'')&&document.querySelectorAll('#villageMap [data-combined-members]').length===7);assert.match(await p.locator('#scopeTitle').innerText(),/^1991年“国大代表”选举结果 · 马祖 · 村里$/);
 assert.deepEqual(errs,[]);
});
test('1991 four township results use whole historical township reference without creating seats',{timeout:90000},async t=>{
 const p=await b.newPage({viewport:{width:1200,height:850}});t.after(()=>p.close());const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/national-assembly/1991/'+encodeURIComponent('连江县')+'?level=town&metric=share');
 const paths=p.locator('#earlyHistoryMap path[data-early-boundary="town"][data-map-status="result"]');await paths.first().waitFor();assert.equal(await paths.count(),4);
 assert.match(await p.locator('#earlyHistoryLegend').innerText(),/2011参考图非当届法定边界/);
 const n=paths.filter({hasText:'南竿乡'});await n.first().focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();const body=(await p.locator('#historyResultDialog').innerText()).replace(/,/g,'');for(const v of ['854','256','223'])assert.ok(body.includes(v));await p.locator('#closeHistoryResult').click();
 await p.click('#historyViewOverview');assert.match(await p.locator('#historyCoverage').innerText(),/四乡选举人数3162与县级闭合/);assert.ok((await p.locator('#historyOverviewCharts').innerText()).includes('1,333'));assert.deepEqual(errs,[]);
});

