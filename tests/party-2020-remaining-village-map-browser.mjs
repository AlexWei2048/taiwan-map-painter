import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
let b;
before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}));
after(async()=>b.close());
const url=process.env.MAP_TEST_URL||'http://127.0.0.1:8808/';
for(const [name,code,total,map] of [
 ["嘉义县","10010",357,351],
 ["屏东县","10013",451,434],
 ["台东县","10014",147,132],
 ["基隆市","10017",157,157],
 ["新竹市","10018",120,114],
 ["嘉义市","10020",86,84],
 ["台北市","63000",456,454],
 ["高雄市","64000",891,890],
 ["新北市","65000",1032,1027],
 ["台中市","66000",625,619],
 ["台南市","67000",649,646],
 ["桃园市","68000",504,501]
])test(name+' party lists are separate and use the verified dated map',{timeout:30000},async t=>{
 const p=await b.newPage({acceptDownloads:true,viewport:{width:1024,height:820}});t.after(()=>p.close());
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const target=url+'#/history/legislative/2020/'+encodeURIComponent(name)+'?level=village&villageBallot=party';
 await p.goto(target);
 await p.waitForFunction(c=>globalThis.HistoryVillages?.getData()?.shards[0]?.countyCode===c&&globalThis.HistoryVillages.getData().shards[0].ballot==='party',code);
 const result=await p.evaluate(code=>{
  const x=HistoryVillages.getData(), n=x.geometryByCounty.get(code);
  const [id]=x.matches.keys(), u=x.units.find(v=>v.id===id);
  return {count:x.units.length,map:x.matches.size,status:n.status,legal:n.exactElectionDayBoundary,
    hits:x.combinedFeatures?.size??0,candidates:x.shards[0].candidates.length,id,name:u.name,town:u.townCode,votes:u.votes.length};
 },code);
 assert.deepEqual([result.count,result.map,result.status,result.legal,result.hits,result.candidates,result.votes],[total,map,'historical_reference',false,0,19,19]);
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),map);
 await p.goto(target+'&villageTown='+result.town);
 const path=p.locator('#villageMap path[data-unit="'+result.id+'"]');
 await path.waitFor();assert.notEqual(await path.getAttribute('fill'),'none');
 await path.focus();await path.press('Enter');
 const d=p.locator('#villageDetail');await d.locator('h3').filter({hasText:result.name}).waitFor();
 assert.equal(await d.locator('table').first().locator('tbody tr').count(),19);
 await p.goto(target);
 const wait=p.waitForEvent('download');await p.getByRole('button',{name:'导出当前范围 CSV'}).click();
 const bytes=await readFile(await (await wait).path(),'utf8');
 assert.match(bytes,/https:\/\/data\.cec\.gov\.tw\//);
 assert.match(bytes,/中国国民党/);
 assert.deepEqual(errors,[]);
});
