import {test,before,after} from 'node:test';
import A from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8775/';let b;
before(async()=>{b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH})});
after(async()=>b.close());
for(const [name,code,count,units,width,held] of [['台东县','10014',132,147,1280,'01:10014150:0003'],['基隆市','10017',157,157,390,null],['新竹市','10018',114,120,1280,'01:10018010:A006'],['嘉义市','10020',84,84,390,null]])
test(name+' 2020 historical reference renders scoped paths while preserving combined rows',{timeout:45000},async t=>{
 const p=await b.newPage({viewport:{width,height:900},acceptDownloads:true});t.after(()=>p.close());
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/legislative/2020/'+encodeURIComponent(name)+'?level=village&villageBallot=regional');
 await p.waitForFunction(n=>globalThis.HistoryVillages?.getData()?.shards[0]?.countyCode===n,code);
 const obs=await p.evaluate(([code,held])=>{const d=HistoryVillages.getData(),u=d.units.find(u=>u.id===held),geo=d.geometryByCounty.get(code);return[d.units.length,d.matches.size,geo.status,geo.exactElectionDayBoundary,u?.unitType,d.matches.has(held),d.combinedFeatures?.has(held)??false]},[code,held]);
 A.deepEqual(obs,[units,count,'historical_reference',false,held?(code==='10018'?'combined':'village'):undefined,false,false]);
 const paths=p.locator('#villageMap path[data-unit]');await paths.first().waitFor();A.equal(await paths.count(),count);
 A.match(await paths.first().getAttribute('d'),/^M/);
 A.notEqual(await paths.first().getAttribute('fill'),'none');
 if(held)A.equal(await p.locator('#villageMap path[data-unit="'+held+'"]').count(),0);
 const wait=p.waitForEvent('download');
 await p.getByRole('button',{name:'导出当前范围 CSV'}).click();
 A.match(await readFile(await (await wait).path(),'utf8'),/https:\/\/data\.cec\.gov\.tw\//);

 const pick=await p.evaluate(()=>{const x=HistoryVillages.getData();const [id]=x.matches.keys();const u=x.units.find(r=>r.id===id);return {id,town:u.townCode,name:u.name}});
 await p.goto(base+'#/history/legislative/2020/'+encodeURIComponent(name)+'?level=village&villageBallot=regional&villageTown='+pick.town);
 const village=p.locator('#villageMap path[data-unit="'+pick.id+'"]');
 await village.waitFor();
 await village.focus();
 await village.press('Enter');
 const detail=p.locator('#villageDetail');
 await detail.getByText(pick.name,{exact:false}).first().waitFor();
 A.match(await detail.innerText(),/历史参考|参考边界/);
 A.match(await detail.innerText(),/得票数/);

 A.deepEqual(errors,[]);
});
