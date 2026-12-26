const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});
 try{
 for(const [width,office,ballot,county,town,value] of [[390,'president','regional','南投县','10008090','339'],[1280,'legislative','regional','南投县','10008090','330'],[390,'legislative','party','南投县','10008090','331'],[1280,'president','regional','嘉义市','10020010','286'],[390,'president','regional','嘉义市','10020020','220']]){
 const p=await b.newPage({viewport:{width,height:900}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
 await p.goto(process.env.MAP_TEST_URL+'#/history/'+office+'/2024/'+county+'?level=village&villageBallot='+ballot);
 await p.locator('#villageTownFilter').selectOption(town);
 await p.locator('.village-source-info summary').first().click();
 const text=await p.locator('.village-source-info').first().innerText();
 assert.ok(text.includes(' '+value+' 张'),text.slice(-450));
 for(const n of ['339','330','331','286','220','283'])if(n!==value)assert.ok(!text.includes(' '+n+' 张'));
 assert.ok(await p.locator('#villageMap [data-unit]').count()>0);
 assert.deepEqual(errors,[]);console.log(width,office,ballot,town,value,'OK');await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
