import {before,after,test} from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';import {readFile} from 'node:fs/promises';
let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}));after(()=>b?.close());
const url=process.env.MAP_TEST_URL||'http://127.0.0.1:8881/';
const rows=[['宜兰县','plains',233,233,7],['苗栗县','plains',275,274,19],['屏东县','plains',451,438,31],['宜兰县','mountain',233,233,7],['苗栗县','mountain',275,274,19],['屏东县','mountain',451,438,31],['基隆市','mountain',157,156,8]];
for (const [c,ballot,n,m,z] of rows.filter((_,i)=>!process.env.NATIVE_STRIPE||i%2===Number(process.env.NATIVE_STRIPE)))test(c+' '+ballot+' shows dated map and explicit returns without assigning winners to zero votes',{timeout:60000},async t=>{
 const p=await b.newPage({viewport:{width:1120,height:840},acceptDownloads:true});t.after(()=>p.close());const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(url+'#/history/legislative/2016/'+encodeURIComponent(c)+'?level=village&villageBallot='+ballot);
 await p.locator('#villageResultsSection').waitFor();
 const q=await p.evaluate(()=>{const a=HistoryVillages.getData(),s=a.shards[0],g=a.geometryByCounty.get(s.countyCode);
  return {x:[s.units.length,a.matches.size,g.date,g.exactElectionDayBoundary,s.units.filter(x=>x.returnObservation==='explicit_zero_old_cec_original').length],combined:s.units.filter(x=>x.unitType!=='village').every(x=>!a.matches.has(x.id)),zero:s.units.find(x=>x.returnObservation==='explicit_zero_old_cec_original'&&a.matches.has(x.id))?.id,positive:s.units.find(x=>x.statistics.valid_votes>0&&a.matches.has(x.id))?.id};
 });assert.deepEqual(q.x,[n,m,'2015-10-01',false,z]);assert.ok(q.combined);
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),m);
 if(q.zero&&q.positive){const fill=id=>p.locator('#villageMap path[data-unit="'+id+'"]').getAttribute('fill');assert.notEqual(await fill(q.zero),await fill(q.positive));}
 if(c==='苗栗县'){
  const w=p.waitForEvent('download');await p.getByRole('button',{name:'导出当前范围 CSV'}).click();
  const csv=await readFile(await (await w).path(),'utf8');assert.match(csv,/\/old\/[^\r\n]+\/elctks_T[23]\.csv/);assert.doesNotMatch(csv,/领票未投|issued_not_cast/);
 }
 assert.deepEqual(errors,[]);
});
