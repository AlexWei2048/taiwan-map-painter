import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}));
after(()=>b?.close());
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8862/';
const all=[
 ['2018','mayor','宜兰县','regional',233,233,'2018-11-30'],
 ['2018','township','宜兰县','regional',233,233,'2018-11-30'],
 ['2018','council','宜兰县','regional',233,233,'2018-11-30'],
 ['2018','council','宜兰县','plains',233,233,'2018-11-30'],
 ['2018','council','宜兰县','mountain',233,233,'2018-11-30'],
 ['2022','council','嘉义市','regional',84,84,'2022-11-18'],
 ['2022','council','金门县','regional',37,37,'2022-11-18'],
 ['2022','council','连江县','regional',9,1,'2022-11-18'],
 ['2022','council','屏东县','mountain',443,442,'2022-11-18'],
 ['2022','council','新北市','regional',1032,1032,'2022-11-18'],
 ['2022','council','台南市','plains',649,649,'2022-11-18']
];
const c=all.filter((x,i)=>process.env.STRIPE===undefined||i%2===Number(process.env.STRIPE));
for (const [year,office,county,ballot,units,matches,date] of c)test(year+' '+office+' '+county+' '+ballot+' uses exact local scope',{timeout:65000},async t=>{
 const p=await b.newPage({viewport:{width:1080,height:850},acceptDownloads:true});t.after(()=>p.close());
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/'+office+'/'+year+'/'+encodeURIComponent(county)+'?level=village&villageBallot='+ballot);
 await p.locator('#villageResultsSection').waitFor();
 const info=await p.evaluate(()=>{
  const a=HistoryVillages.getData(),s=a.shards[0],g=a.geometryByCounty.get(s.countyCode);
  const im=(fn)=>a.units.find(u=>fn(u)&&a.matches.has(u.id))?.id;
  return [s.year,s.office,s.ballot,s.units.length,a.matches.size,g.date,g.exactElectionDayBoundary,
    s.units.filter(x=>x.unitType!=='village').every(x=>!a.matches.has(x.id)),
    im(x=>x.statistics.registered_voters===0),im(x=>x.statistics.valid_votes>0)];
 });
 assert.deepEqual(info.slice(0,8),[Number(year),office,ballot,units,matches,date,false,true]);
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),matches);
 if(info[8]&&info[9]){
  const fill=id=>p.locator('#villageMap path[data-unit="'+id+'"]').getAttribute('fill');
  assert.notEqual(await fill(info[8]),await fill(info[9]));
 }
 if(county==='嘉义市'){
  const w=p.waitForEvent('download');await p.getByRole('button',{name:'导出当前范围 CSV'}).click();
  const csv=await readFile(await (await w).path(),'utf8');assert.match(csv,/https:\/\/data\.cec\.gov\.tw\//);
 }
 assert.deepEqual(errors,[]);
});
