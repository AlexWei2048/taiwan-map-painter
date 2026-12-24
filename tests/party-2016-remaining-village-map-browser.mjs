import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
let b;
before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}));
after(async()=>b?.close());
const url=process.env.MAP_TEST_URL??'http://127.0.0.1:8830/';
for(const [county,code,units,maps] of [
 ["新竹县","10004",191,191],
 ["苗栗县","10005",275,274],
 ["彰化县","10007",589,589],
 ["南投县","10008",263,257],
 ["云林县","10009",388,388],
 ["嘉义县","10010",357,357],
 ["屏东县","10013",451,438],
 ["台东县","10014",148,147],
 ["基隆市","10017",157,156],
 ["新竹市","10018",121,119],
 ["嘉义市","10020",84,84],
 ["台北市","63000",456,454],
 ["高雄市","64000",891,891],
 ["新北市","65000",1032,1028],
 ["台中市","66000",626,623],
 ["台南市","67000",751,748],
 ["桃园市","68000",495,494]
])test(county+' 2016 party results use only verified same-date historical references',{timeout:45000},async t=>{
 const p=await b.newPage({acceptDownloads:true,viewport:{width:1100,height:850}});t.after(()=>p.close());
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 const route=url+'#/history/legislative/2016/'+encodeURIComponent(county)+'?level=village&villageBallot=party';
 await p.goto(route);
 await p.waitForFunction(()=>document.querySelector('#villageResultsSection')||document.querySelector('#villageWorkspace')?.innerText.includes('该年份／选举类别的村里资料尚未收录'));
 const q=await p.evaluate(code=>{const x=HistoryVillages.getData();if(!x)return null;
   const g=x.geometryByCounty.get(code), id=x.matches.keys().next().value, v=x.units.find(q=>q.id===id);
   return {units:x.units.length,maps:x.matches.size,type:g?.status,date:g?.date,exact:g?.exactElectionDayBoundary,
     parties:x.shards[0].candidates.length,matchedCombined:x.units.some(u=>u.unitType!=='village'&&x.features.has(u.id)),
     id, town:v?.townCode, name:v?.name};
 },code);
 assert.ok(q,'original party ballot village table must be loaded');
 assert.deepEqual([q.units,q.maps,q.type,q.date,q.exact,q.parties,q.matchedCombined],[units,maps,'historical_reference','2015-10-01',false,18,false]);
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),maps);
 await p.goto(route+'&villageTown='+q.town);
 const feature=p.locator('#villageMap path[data-unit="'+q.id+'"]');
 await feature.waitFor();await feature.focus();await feature.press('Enter');
 const detail=p.locator('#villageDetail');await detail.locator('h3').filter({hasText:q.name}).waitFor();
 assert.equal(await detail.locator('table').first().locator('tbody tr').count(),18);
 if(await p.locator('#historyResultDialog').evaluate(d=>d.open))await p.locator('#closeHistoryResult').click();
 await p.goto(route);await p.waitForFunction(()=>globalThis.HistoryVillages?.getData()?.units?.length>0);
 const waiting=p.waitForEvent('download');await p.getByRole('button',{name:'导出当前范围 CSV'}).click();
 const csv=await readFile(await (await waiting).path(),'utf8');
 assert.match(csv,/elctks_T4\.csv/);assert.ok(csv.includes(q.name));assert.deepEqual(errs,[]);
});

test('2016 party village table covers all 22 counties without claiming complete legal boundaries',{timeout:90000},async t=>{
 const p=await b.newPage({viewport:{width:1440,height:940}});t.after(()=>p.close());
 await p.goto(url+'#/history/legislative/2016?level=village&villageBallot=party');
 await p.waitForFunction(()=>globalThis.HistoryVillages?.getData()?.shards.length===22);
 const q=await p.evaluate(()=>{const x=HistoryVillages.getData();return [x.units.length,x.units.reduce((a,u)=>a+u.votes.length,0),document.querySelector('#villageMap')?.querySelectorAll('path[data-unit]').length]});
 assert.deepEqual(q.slice(0,2),[7825,140850]);
 assert.ok(q[2]>=7238);
 const coverage=await p.locator('#villagePartialCoverage').textContent();
 assert.match(coverage,/22\/22 县市/);assert.match(coverage,/历史边界/);
 assert.doesNotMatch(coverage,/其余县市待核/);
});
