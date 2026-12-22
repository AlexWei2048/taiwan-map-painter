import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';import {readFile} from 'node:fs/promises';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8920/';let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}));after(()=>b?.close());
const m=JSON.parse(await readFile(new URL('../assets/village-elections/manifest.json',import.meta.url)));const d=m.datasets.find(d=>d.id==='2004-legislative-regional');
for(const e of d.counties)test('2004 legislative regional '+e.name+' verified village scope',{timeout:90000},async t=>{
 const expected=JSON.parse(await readFile(new URL('../'+e.file,import.meta.url)));const maps=Object.keys(expected.historicalReferenceScope.unitCodes).length,groups=Object.keys(expected.historicalReferenceScope.combinedCodes||{}).length+(e.code==='09007'?1:0);
 const u=expected.units.find(x=>Object.hasOwn(expected.historicalReferenceScope.unitCodes,x.id)&&x.statistics.valid_votes>0);
 const p=await b.newPage({viewport:{width:e.code==='09007'?430:1200,height:840}});t.after(()=>p.close());let errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/legislative/2004/'+encodeURIComponent(e.name)+'?level=village&villageBallot=regional');await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(c=>HistoryVillages.getData()?.shards?.[0]?.countyCode===c,e.code);
 const got=await p.evaluate(({code,id})=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get(code),u=d.units.find(x=>x.id===id);return [d.units.length,d.units.reduce((n,u)=>n+u.votes.length,0),d.matches.size,d.combined.size,g?.date??null,g?.exactElectionDayBoundary??false,u?.name??null,u?.votes??null,d.units.filter(u=>u.unitType!=='village').every(u=>!d.matches.has(u.id))]},{code:e.code,id:u?.id??null});
 assert.deepEqual(got,[expected.units.length,expected.units.reduce((n,u)=>n+u.votes.length,0),maps,groups,maps?'2011-01-01':null,false,u?.name??null,u?.votes??null,true]);assert.equal(await p.locator('#villageMap path[data-unit]').count(),maps+groups);
 if(e.code==='10002')assert.match(await p.locator('#villageYilan2004PartialScope').innerText(),/144.*96/);
 if(u){await p.selectOption('#villageTownFilter',u.townCode);const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));}
 assert.deepEqual(errs,[]);
});
