import assert from 'node:assert/strict';import {test,before,after} from 'node:test';import {chromium} from 'playwright';
let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}));after(async()=>b?.close());const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8837/';
for(const [county,u,m] of [['台北市',456,454],['台东县',148,147]])for(const [ballot,n] of [['plains',13],['mountain',10]])test('2016 '+county+' '+ballot+' checks regional reference and exact ballot',{timeout:45000},async t=>{
 const p=await b.newPage({viewport:{width:1150,height:850}});t.after(()=>p.close());
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/legislative/2016/'+encodeURIComponent(county)+'?level=village&villageBallot='+ballot);
 await p.locator('#villageResultsSection').waitFor();
 const d=await p.evaluate(()=>{const a=HistoryVillages.getData(),s=a.shards[0],g=a.geometryByCounty.get(s.countyCode);return [a.units.length,a.matches.size,g.date,g.exactElectionDayBoundary,s.candidates.length,a.units.filter(u=>u.statistics.valid_votes===0&&a.matches.has(u.id)).length,a.units.every(u=>u.unitType==='village'||!a.matches.has(u.id))]});
 assert.deepEqual(d.slice(0,5),[u,m,'2015-10-01',false,n]);assert.equal(d[6],true);
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),m);
 assert.deepEqual(errors,[]);
});
