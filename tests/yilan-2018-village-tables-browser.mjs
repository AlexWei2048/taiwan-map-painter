import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
let b;
before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}));
after(async()=>b?.close());
const url=process.env.MAP_TEST_URL||'http://127.0.0.1:8812/';
for(const [office,ballot,votes] of [['council','regional',1721],['council','plains',466],['council','mountain',656],['township','regional',591]])
test(office+' '+ballot+' keeps the original village vote table without unsupported rendering',{timeout:28000},async t=>{
 const p=await b.newPage({acceptDownloads:true});t.after(()=>p.close());
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const route=url+'#/history/'+office+'/2018/'+encodeURIComponent('宜兰县')+'?level=village&villageBallot='+ballot;
 await p.goto(route);
 await p.waitForFunction(([o,k])=>globalThis.HistoryVillages?.getData()?.shards[0]?.countyCode==='10002'&&HistoryVillages.getData().shards[0].office===o&&HistoryVillages.getData().shards[0].ballot===k,[office,ballot]);
 const a=await p.evaluate(()=>{const x=HistoryVillages.getData(),g=x.geometryByCounty.get('10002');return [x.units.length,x.units.reduce((s,u)=>s+u.votes.length,0),x.matches.size,g?.status]});
 assert.deepEqual(a,[233,votes,0,'boundary_pending']);
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),0);
 const wait=p.waitForEvent('download');await p.getByRole('button',{name:'导出当前范围 CSV'}).click();
 const csv=await readFile(await (await wait).path(),'utf8');assert.match(csv,/https:\/\/data\.cec\.gov\.tw\//);assert.match(csv,/宜兰/);
 assert.deepEqual(errors,[]);
});
