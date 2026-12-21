import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
let browser;
before(async()=>{browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH})});
after(async()=>browser.close());
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8776/';
for(const [name,code,town,units,shapes,split] of [
 ['新竹县','10004','10004010',192,189,{'01':12,'02':19}],
 ['台南市','67000','67000320',649,646,{'05':16,'06':29}],
 ['台北市','63000','63000110',456,454,{'01':13,'02':38}],
 ['台北市','63000','63000010',456,454,{'03':20,'07':13}],
 ['台北市','63000','63000050',456,454,{'05':21,'08':10}],
 ['桃园市','68000','68000010',504,501,{'01':13,'04':66}],
 ['桃园市','68000','68000020',504,501,{'03':73,'06':12}],
 ['新北市','65000','65000020',1032,1027,{'02':16,'03':103}],
 ['新北市','65000','65000050',1032,1027,{'04':75,'05':9}],
 ['新北市','65000','65000010',1032,1027,{'06':65,'07':61}],
 ['新北市','65000','65000030',1032,1027,{'08':76,'09':17}],
 ['高雄市','64000','64000080',891,890,{'05':8,'06':61}],
]) test(name+' preserves separate candidate ballots in map, popup and CSV', {timeout:45000},async t=>{
 const p=await browser.newPage({acceptDownloads:true}); t.after(()=>p.close());
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const url=base+'#/history/legislative/2020/'+encodeURIComponent(name)+'?level=village&villageBallot=regional';
 await p.goto(url);
 await p.waitForFunction(c=>globalThis.HistoryVillages?.getData()?.shards[0]?.countyCode===c,code);
 const model=await p.evaluate(({code,town,split})=>{
  const d=HistoryVillages.getData(),u=d.units.filter(v=>v.townCode===town);
  return {units:d.units.length,shapes:d.matches.size,legal:d.geometryByCounty.get(code).exactElectionDayBoundary,
   groups:Object.fromEntries(Object.keys(split).map(k=>[k,u.filter(v=>v.districtCode===k).length])),
   entries:Object.keys(split).map(k=>{const row=u.find(v=>v.districtCode===k&&d.matches.has(v.id));return {id:row.id,name:row.name,sourceCode:row.sourceCode,votes:row.votes.map(([id,n])=>[id.split(':').at(-1),n])}})};
 },{code,town,split});
 assert.deepEqual([model.units,model.shapes,model.legal,model.groups],[units,shapes,false,split]);
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),shapes);
 await p.goto(url+'&villageTown='+town);
 const wait=p.waitForEvent('download');
 await p.getByRole('button',{name:'导出当前范围 CSV'}).click();
 const csv=(await readFile(await (await wait).path(),'utf8')).split(/\r?\n/).map(line=>line.split(',').map(x=>x.replace(/^"|"$/g,'')));
 for(const {id,name,sourceCode,votes} of model.entries){
  await p.goto(url+'&villageTown='+town);
  const path=p.locator('#villageMap path[data-unit="'+id+'"]');
  await path.waitFor(); assert.notEqual(await path.getAttribute('fill'),'none');
  await path.focus(); await path.press('Enter');
  await p.locator('#villageDetail h3').filter({hasText:name}).waitFor();
  await p.locator('#villageDetail table').first().waitFor();
  const actual=await p.locator('#villageDetail table').first().locator('tbody tr').evaluateAll(rows=>rows.map(x=>[x.cells[1].textContent.trim(),Number(x.cells[3].textContent.trim().replace(/,/g,''))]));
  const cmp=(a,b)=>a[0].localeCompare(b[0],'zh');
  assert.deepEqual(actual.sort(cmp),votes.slice().sort(cmp));
  assert.deepEqual(csv.filter(row=>row[7]===sourceCode).map(row=>[row[10],Number(row[12])]).sort(cmp),votes.slice().sort(cmp));
 }
 assert.deepEqual(errors,[]);
});
