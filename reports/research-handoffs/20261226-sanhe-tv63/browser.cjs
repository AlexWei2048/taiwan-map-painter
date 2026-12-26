const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});
 try{
 for(const width of [390,1280]){
 const p=await browser.newPage({viewport:{width,height:900},acceptDownloads:true});
 p.setDefaultTimeout(7000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 for(const [office,b,n] of [['president','regional',957],['legislative','regional',26],['legislative','party',1052],['legislative','plains',9],['legislative','mountain',900]]){
 await p.goto((process.env.MAP_TEST_URL||'http://127.0.0.1:8765/')+'#/history/'+office+'/2024/屏东县?level=village&villageBallot='+b);
 await p.waitForFunction(b=>globalThis.HistoryVillages?.getData()?.shards?.[0]?.ballot===b,b);
 await p.locator('#villageTownFilter').selectOption('10013280');
 const key='10:013:01:280:0006';
 await p.locator('#villageFilter').selectOption(key);
 const card=p.locator('#villageSanhe2024Reference');
 await card.waitFor();
 const text=await card.textContent();
 assert.match(text,/2023-03-17/);assert.match(text.replaceAll(',',''),new RegExp('领先：'+n+' 票'));
 assert.doesNotMatch(text,/2026-11/);
 assert.equal(await p.locator('#villageSanheReference').count(),0);
 assert.equal(await p.evaluate(k=>HistoryVillages.getData().features.has(k),key),false);
 assert.equal(await card.locator('svg path').count(),1);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const event=p.waitForEvent('download');
 await card.getByRole('button',{name:'导出三和村参考图 SVG'}).click();
 const download=await event;
 assert.ok(download.suggestedFilename().includes(b));
 const svg=await fs.readFile(await download.path(),'utf8');
 assert.match(svg,/2023-03-17/);assert.match(svg,/不代表当届法定界线/);
 await card.getByRole('button',{name:'查看三和村票表'}).click();
 assert.match(await p.getByRole('dialog').textContent(),/三和村/);
 assert.deepEqual(errors,[]);
 console.log(width,office,b,n,'OK');
 await p.goto('about:blank');
 }
 await p.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
