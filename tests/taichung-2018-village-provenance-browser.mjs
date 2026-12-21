import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8765/';
let browser;
before(async()=>{browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{})});});
after(async()=>browser.close());
for(const [name,code] of [['台中市','66000'],['桃园市','68000'],['高雄市','64000'],['台南市','67000']])
test('2018 '+name+' village table export includes the official source even without a provenance file field',{timeout:30000},async t=>{
 const p=await browser.newPage({acceptDownloads:true,viewport:{width:1280,height:900}});t.after(()=>p.close());
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/mayor/2018/'+encodeURIComponent(name)+'?level=village');
 await p.waitForFunction(k=>globalThis.HistoryVillages?.getData()?.shards[0]?.countyCode===k,code);
 const download=p.waitForEvent('download',{timeout:3500});
 await p.getByRole('button',{name:'导出当前范围 CSV'}).click();
 const content=await readFile(await (await download).path(),'utf8');
 assert.match(content,/https:\/\/data\.cec\.gov\.tw\//);
 assert.deepEqual(errors,[]);
});
