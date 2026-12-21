import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8825/';
let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}));after(async()=>b?.close());
for(const [county,units] of [['宜兰县',233],['新北市',1032],['台东县',148]])test('2016 regional '+county+' keeps official constituency identities and reference geography',{timeout:55000},async t=>{
 const p=await b.newPage({viewport:{width:1180,height:900},acceptDownloads:true});t.after(()=>p.close());
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/legislative/2016/'+encodeURIComponent(county)+'?level=village&villageBallot=regional');
 await p.locator('#villageResultsSection').waitFor();
 const m=await p.evaluate(()=>{const d=HistoryVillages.getData(),s=d.shards[0];return {u:d.units.length,m:d.matches.size,date:d.geometryByCounty.get(s.countyCode)?.date,exact:d.geometryByCounty.get(s.countyCode)?.exactElectionDayBoundary,code:s.countyCode,groups:[...new Set(d.units.map(u=>u.districtCode))],rosterOK:s.units.every(u=>u.votes.every(([id])=>s.candidates.find(c=>c.id===id)?.districtCode===u.districtCode)),held:s.units.filter(u=>u.unitType!=='village').every(u=>!d.matches.has(u.id))}});
 assert.equal(m.u,units);assert.ok(m.m>0&&m.m<=m.u);assert.equal(m.date,'2015-10-01');assert.equal(m.exact,false);assert.ok(m.rosterOK&&m.held);
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),m.m);
 if(county==='新北市'){
  assert.equal(m.groups.length,12);await p.selectOption('#villageDistrictFilter','01');
  await p.waitForFunction(v=>document.querySelectorAll('#villageMap path[data-unit]').length<v,m.m);
  const districtIds=await p.evaluate(()=>[...document.querySelectorAll('#villageMap path[data-unit]')].map(e=>HistoryVillages.getData().units.find(u=>u.id===e.dataset.unit).districtCode));
  assert.ok(districtIds.length);assert.ok(districtIds.every(d=>d==='01'));
 }
 if(county==='宜兰县'){
  const waiting=p.waitForEvent('download'); await p.getByRole('button',{name:'导出当前范围 CSV'}).click();
  const csv=await readFile(await (await waiting).path(),'utf8');
  assert.ok(csv.includes('https://raw.githubusercontent.com/kiang/db.cec.gov.tw/'),'Pinned vote provenance missing');
  assert.doesNotMatch(csv,/领票未投|issued_not_cast/);
 }
 assert.deepEqual(errors,[]);
});
