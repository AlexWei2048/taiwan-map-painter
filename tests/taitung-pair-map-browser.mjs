import {test,before,after} from 'node:test';
import A from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs';
const data=JSON.parse(fs.readFileSync(new URL('../reports/research-handoffs/20261222-taitung-pair-map/scope-receipt.json',import.meta.url)));
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8765/';let b;
before(async()=>{b=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{})})});
after(async()=>b.close());
for(const [key,width] of [['plains',1280],['mountain',390]]) test('Taitung '+key+' reports both independently verified villages on its actual map',{timeout:65000},async t=>{
 const p=await b.newPage({viewport:{width,height:900}});t.after(()=>p.close());
 await p.route('https://static.cloudflareinsights.com/**',r=>r.fulfill({body:''}));const err=[];p.on('pageerror',e=>err.push(e.message));
 await p.goto(base+'#/history/council/2026/'+encodeURIComponent('台东县')+'?level=village&villageBallot='+key);
 await p.waitForFunction(v=>globalThis.HistoryVillages?.getData()?.d?.ballot===v,key);
 for(const item of data.ballots[key]){
  const pick=p.locator('#villageMap path[data-unit="'+item.unitId+'"]');
  await pick.waitFor();A.match(await pick.getAttribute('aria-label'),new RegExp(item.displayName));
  const v=await p.evaluate(item=>{const d=HistoryVillages.getData();return [d.matches.get(item.unitId)?.id,d.geometryByCounty.get('10014')?.exactElectionDayBoundary]},item);A.deepEqual(v,[item.code,false]);
  A.match(await pick.getAttribute('d'),/^M/);
  const color=await pick.getAttribute('fill');A.ok(color&&color!=='none');
  const shown=await p.evaluate(id=>HistoryVillages.getData().units.find(x=>x.id===id)?.statistics,item.unitId);
  A.equal(shown.valid_votes,item.rows.reduce((n,x)=>n+x.stats.valid_votes,0));
 }
 A.deepEqual(err,[]);
});
