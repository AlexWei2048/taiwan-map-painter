import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8912/';let b;
before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}));after(()=>b?.close());
for(const [office,ballot,n,id,number,vote,name] of [['council','regional',538,'09:020:01:060:0001',1,53,'许玉昭'],['township','regional',135,'09:020:00:060:0001',1,96,'蔡永富']])test('Kinmen 2018 '+office+' '+ballot,{timeout:60000},async t=>{
 const p=await b.newPage({viewport:{width:1200,height:840}});t.after(()=>p.close());const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/'+office+'/2018/'+encodeURIComponent('金门县')+'?level=village&villageBallot='+ballot);
 await p.locator('#villageResultsSection').waitFor();const got=await p.evaluate(({id,number})=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get('09020'),u=d.units.find(x=>x.id===id);return [d.units.length,d.units.reduce((n,u)=>n+u.votes.length,0),d.matches.size,g.date,g.exactElectionDayBoundary,u.votes.find(([k])=>k.endsWith(':'+number))[1]];},{id,number});
 assert.deepEqual(got,[37,n,37,'2018-11-30',false,vote]);
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),37);await p.selectOption('#villageTownFilter','09020060');const unit=p.locator('#villageMap path[data-unit="'+id+'"]');await unit.waitFor();await unit.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();await p.locator('#closeHistoryResult').click();await p.locator('#villageDetail table').first().waitFor();const detail=await p.locator('#villageDetail').textContent();assert.ok(detail.includes('大坵村')&&detail.includes(name)&&detail.includes(String(vote)));await p.click('#villageView-results');assert.ok(await p.locator('#villageResultsSection tbody tr').count()>0);assert.deepEqual(errors,[]);
});
