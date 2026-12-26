const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});
 try{
 for(const [width,county,town,id,ballot,row] of [[390,'高雄市','source:2026-mayor:64000:內門區','2026-11-28:council:64000:13:內門區:內南里','mountain',51],[1280,'高雄市','source:2026-mayor:64000:仁武區','2026-11-28:council:64000:12:仁武區:中華里','plains',880]]){
 const p=await browser.newPage({viewport:{width,height:900}});
 p.setDefaultTimeout(10000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.MAP_TEST_URL||'http://127.0.0.1:8765/')+'#/history/council/2026/'+county+'?level=village&villageBallot='+ballot);
 await p.locator('#villageTownFilter').selectOption(town);
 const feature=p.locator('#villageMap [data-unit="'+id+'"]');
 await feature.focus();await p.keyboard.press('Enter');
 const link=p.locator('#historyDialogMessage a');
 assert.equal(await link.getAttribute('href'),'https://vote.cec.gov.tw/home/assets/all.zip');
 assert.ok((await link.textContent()).includes('第'+row+'行'));
 assert.deepEqual(errors,[]);
 console.log(width,county,id,'OK');await p.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
