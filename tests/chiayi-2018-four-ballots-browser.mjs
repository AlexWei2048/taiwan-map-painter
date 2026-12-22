import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8917/';let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}));after(()=>b?.close());
for(const [o,ballet,city,code,units,n,match,id,town,village,number,vote,name] of [
 ['council','regional','嘉义市','10020',84,1809,71,'10:020:01:010:0001','10020010','荖藤里',2,406,'黄露慧'],
 ['mayor','regional','嘉义县','10010',357,1428,357,'2018-mayor:100101500014','10010150','太兴村',1,130,'翁章梁'],
 ['council','regional','嘉义县','10010',357,3544,357,'10:010:03:150:0014','10010150','太兴村',2,125,'陈信文'],
 ['council','mountain','嘉义县','10010',357,714,357,'10:010:07:150:0014','10010150','太兴村',1,0,'石信忠'],
 ['township','regional','嘉义县','10010',357,708,357,'10:010:00:150:0014','10010150','太兴村',2,257,'林俊谋'],
])test(o+' '+ballet+' '+city+' historical lookup',{timeout:90000},async t=>{
 const p=await b.newPage({viewport:{width:1200,height:840}});t.after(()=>p.close());const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/'+o+'/2018/'+encodeURIComponent(city)+'?level=village&villageBallot='+ballet);await p.locator('#villageResultsSection').waitFor();
 const got=await p.evaluate(({code,id,number})=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get(code),u=d.units.find(x=>x.id===id);return [d.units.length,d.units.reduce((n,u)=>n+u.votes.length,0),d.matches.size,g.date,g.exactElectionDayBoundary,u.votes.find(([k])=>k.endsWith(':'+number))[1]];},{code,id,number});assert.deepEqual(got,[units,n,match,'2018-11-30',false,vote]);
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),match);await p.selectOption('#villageTownFilter',town);const loc=p.locator('#villageMap path[data-unit="'+id+'"]');await loc.waitFor();await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();await p.locator('#closeHistoryResult').click();await p.locator('#villageDetail table').first().waitFor();const detail=await p.locator('#villageDetail').innerText();assert.ok(detail.includes(village)&&detail.includes(name)&&detail.includes(String(vote)),detail);await p.click('#villageView-results');assert.ok(await p.locator('#villageResultsSection tbody tr').count()>0);assert.deepEqual(errors,[]);
});
