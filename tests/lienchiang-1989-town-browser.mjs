import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8921/';
let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}));after(()=>b?.close());
for(const width of [1200,430])test('1989 Lienchiang local town historical maps '+width,{timeout:90000},async t=>{
 const p=await b.newPage({viewport:{width,height:840}});t.after(()=>p.close());const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/legislative/1989/'+encodeURIComponent('连江县')+'?level=town&electorate=regional&metric=share');
 await p.locator('#earlyHistoryMap path[data-early-boundary="town"][data-map-status="result"]').first().waitFor();assert.equal(await p.locator('#earlyHistoryMap path[data-early-boundary="town"][data-map-status="result"]').count(),4);
 assert.equal(await p.locator('#historyScale').inputValue(),'town');assert.match(await p.locator('#earlyHistoryLegend').innerText(),/2011参考图非当届法定边界/);
 const loc=p.locator('#earlyHistoryMap path[data-early-boundary="town"]').filter({hasText:'南竿乡'});await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();const d=(await p.locator('#historyResultDialog').innerText()).replace(/,/g,'');for(const v of ['834','155','60','86'])assert.ok(d.includes(v),d);
 await p.locator('#closeHistoryResult').click();await p.selectOption('#historyScale','county');assert.equal(await p.locator('#historyScale').inputValue(),'county');
 const incumbent=p.locator('#historyResults table tbody tr').filter({hasText:'黄武仁'});await incumbent.first().waitFor();assert.equal(await incumbent.count(),1);assert.equal((await incumbent.locator('td').nth(4).innerText()).trim(),'是');assert.match((await incumbent.innerText()).replace(/,/g,''),/10736/);
 await p.locator('#historyViewOverview').click();await p.locator('#historyOverviewCards article').first().waitFor();
 const cardValue=async label=>(await p.locator('#historyOverviewCards article').filter({has:p.getByText(label,{exact:true})}).locator('strong').innerText()).replace(/,/g,'');
 assert.equal(await cardValue('选举人数'),'2846');assert.equal(await cardValue('投票人数'),'2101');assert.equal(await cardValue('投票率'),'73.82%');assert.equal(await cardValue('有效票'),'待核');assert.equal(await cardValue('无效票'),'待核');
 const local=(await p.locator('#historyOverviewCharts table').innerText()).replace(/,/g,'');for(const v of ['188','1611','94','172'])assert.ok(local.includes(v),local);
 await p.selectOption('#historyScale','town');assert.equal(await p.locator('#earlyHistoryMap path[data-early-boundary="town"][data-map-status="result"]').count(),4);const towns=(await p.locator('#historyOverviewCards').innerText()).replace(/,/g,'');assert.ok(!towns.includes('2846')&&!towns.includes('2101'));assert.deepEqual(errors,[]);
});
