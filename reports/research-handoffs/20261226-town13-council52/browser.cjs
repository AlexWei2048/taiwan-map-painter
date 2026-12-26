const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});
 try{
 for(const [width,county,town,id] of [[390,'新竹县','10004010','10:004:00:010:0001'],[1280,'连江县','09007010','09:007:00:010:0A01']]){
 const p=await browser.newPage({viewport:{width,height:900}});
 p.setDefaultTimeout(10000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.MAP_TEST_URL||'http://127.0.0.1:8765/')+'#/history/township/2022/'+county+'?level=village&villageBallot=regional');
 await p.locator('#villageTownFilter').selectOption(town);
 const feature=p.locator('#villageMap [data-unit="'+id+'"]');
 await feature.focus();await p.keyboard.press('Enter');
 const link=p.locator('#historyDialogMessage a');
 assert.match(await link.getAttribute('href'),/\/D1\/elctks\.csv$/);
 assert.equal(await link.textContent(),'原始票表');
 assert.deepEqual(errors,[]);
 console.log(width,county,id,'OK');await p.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
