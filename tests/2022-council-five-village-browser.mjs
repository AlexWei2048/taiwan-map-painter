import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}));
after(async()=>b?.close());
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8841/';
for(const [county,code,units] of [['宜兰县','10002',233],['新竹县','10004',192],['南投县','10008',263],['台东县','10014',139],['花莲县','10015',177]])for(const ballot of ['regional','plains','mountain'])test('2022 county council '+county+' '+ballot+' uses district-safe village results and dated maps',{timeout:60000},async t=>{
 const p=await b.newPage({viewport:{width:1160,height:880},acceptDownloads:true});t.after(()=>p.close());
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/council/2022/'+encodeURIComponent(county)+'?level=village&villageBallot='+ballot);
 await p.locator('#villageResultsSection').waitFor();
 const d=await p.evaluate(c=>{
  const a=HistoryVillages.getData(),s=a.shards.find(z=>z.countyCode===c),g=a.geometryByCounty.get(c);
  return {u:s.units.length,m:a.matches.size,date:g?.date,legal:g?.exactElectionDayBoundary, ballot:s.ballot,
   roster:s.units.every(u=>u.votes.every(([id])=>s.candidates.find(q=>q.id===id)?.contestId===u.contestId)),
   zero:s.units.find(u=>u.statistics.valid_votes===0&&a.matches.has(u.id))?.id,
   positive:s.units.find(u=>u.statistics.valid_votes>0&&a.matches.has(u.id))?.id};
 },code);
 assert.deepEqual([d.u,d.m,d.date,d.legal,d.ballot,d.roster],[units,units,'2022-11-18',false,ballot,true]);
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),units);
 if(d.zero&&d.positive){
  const shape=x=>p.locator('#villageMap path[data-unit="'+x+'"]');
  assert.notEqual(await shape(d.zero).getAttribute('fill'),await shape(d.positive).getAttribute('fill'));
 }
 if(county==='宜兰县'){
  const wait=p.waitForEvent('download');await p.getByRole('button',{name:'导出当前范围 CSV'}).click();
  const csv=await readFile(await (await wait).path(),'utf8');assert.ok(csv.includes('https://data.cec.gov.tw/'),'CSV missing original CEC provenance');assert.doesNotMatch(csv,/领票未投|issued_not_cast/);
 }
 assert.deepEqual(errors,[]);
});
