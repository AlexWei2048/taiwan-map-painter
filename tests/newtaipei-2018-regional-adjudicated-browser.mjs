import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8879/';
let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}));after(()=>b?.close());
test('New Taipei 2018 regional votes with corroborated Huangshi village live table and historical map',{timeout:60000},async t=>{
 const p=await b.newPage({viewport:{width:1200,height:840}});t.after(()=>p.close());const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/council/2018/'+encodeURIComponent('新北市')+'?level=village&villageBallot=regional');
 await p.locator('#villageResultsSection').waitFor();const got=await p.evaluate(()=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get('65000'),u=d.units.find(x=>x.id==='65:000:04:010:0004');return [d.units.length,d.units.reduce((n,u)=>n+u.votes.length,0),d.matches.size,g.date,g.exactElectionDayBoundary,u.votes.find(([id])=>id.endsWith(':18'))[1],u.statistics.ballots_cast,u.statistics.valid_votes];});
 assert.deepEqual(got,[1032,13301,1027,'2018-11-30',false,52,570,562]);
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),1027);await p.selectOption('#villageTownFilter','65000010');const yellow=p.locator('#villageMap path[data-unit="65:000:04:010:0004"]');await yellow.waitFor();await yellow.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();await p.locator('#closeHistoryResult').click();await p.locator('#villageDetail table').first().waitFor();
 const detail=await p.locator('#villageDetail').textContent();assert.match(detail,/黄石里/);assert.match(detail,/王淑慧/);assert.match(detail,/52/);await p.click('#villageView-results');assert.ok(await p.locator('#villageResultsSection tbody tr').count()>0);
 assert.deepEqual(errors,[]);
});
