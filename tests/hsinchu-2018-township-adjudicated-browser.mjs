import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8879/';let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}));after(()=>b?.close());
test('Hsinchu 2018 township official returns and dated reference include the corroborated Dong An village',{timeout:60000},async t=>{
 const p=await b.newPage({viewport:{width:1200,height:840}});t.after(()=>p.close());const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/township/2018/'+encodeURIComponent('新竹县')+'?level=village&villageBallot=regional');
 await p.locator('#villageResultsSection').waitFor();
 const got=await p.evaluate(()=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get('10004'),u=d.units.find(x=>x.id==='10:004:00:040:0008');return [d.units.length,d.units.reduce((n,u)=>n+u.votes.length,0),d.matches.size,g.date,g.exactElectionDayBoundary,u.votes.map(x=>x[1]),u.statistics.ballots_cast,u.statistics.valid_votes];});
 assert.deepEqual(got,[192,537,192,'2018-11-30',false,[803,1217,123],2221,2143]);assert.equal(await p.locator('#villageMap path[data-unit]').count(),192);
 await p.selectOption('#villageTownFilter','10004040');const yellow=p.locator('#villageMap path[data-unit="10:004:00:040:0008"]');await yellow.waitFor();await yellow.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();await p.locator('#closeHistoryResult').click();await p.locator('#villageDetail table').first().waitFor();
 const detail=await p.locator('#villageDetail').textContent();assert.match(detail,/东安里/);assert.match(detail,/刘德梁/);assert.match(detail,/1,217|1217/);await p.click('#villageView-results');assert.ok(await p.locator('#villageResultsSection tbody tr').count()>0);assert.deepEqual(errors,[]);
});
