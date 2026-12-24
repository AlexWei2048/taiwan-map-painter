import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';import {readFile} from 'node:fs/promises';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8920/';let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}));after(()=>b?.close());
const m=JSON.parse(await readFile(new URL('../assets/village-elections/manifest.json',import.meta.url)));
for(const y of [1997,2001])for(const e of m.datasets.find(d=>d.id===y+'-mayor-regional').counties)test('Mayor '+y+' '+e.name+' checked original villages without fake map',{timeout:90000},async t=>{
 const expected=JSON.parse(await readFile(new URL('../'+e.file,import.meta.url))),maps=Object.keys(expected.historicalReferenceScope.unitCodes).length,u=expected.units.find(x=>Object.hasOwn(expected.historicalReferenceScope.unitCodes,x.id)&&x.statistics.valid_votes>0)||expected.units[0];
 const p=await b.newPage({viewport:{width:e.code==='09007'?430:1200,height:840}});t.after(()=>p.close());let errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/mayor/'+(y+1)+'/'+encodeURIComponent(e.name)+'?level=village');await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(c=>HistoryVillages.getData()?.shards?.[0]?.countyCode===c,e.code);
 const rebuilt=JSON.parse(await readFile(new URL('../assets/reverse-split-references.json',import.meta.url))).cases[[expected.year,expected.office,expected.ballot,e.code].join('-')];
 const combined=Object.keys(expected.historicalReferenceScope.combinedCodes||{}).length+(e.code==='09007'?1:0),links=rebuilt?.links||[],single=links.filter(a=>a[6]==='village').length;
 const got=await p.evaluate(({code,id})=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get(code),u=d.units.find(x=>x.id===id);return [d.shards[0].electionDate,d.units.length,d.units.reduce((n,u)=>n+u.votes.length,0),d.matches.size,d.combined.size,g?.status,u?.votes,u?.statistics]},{code:e.code,id:u.id});
 assert.deepEqual(got,[expected.electionDate,expected.units.length,expected.units.reduce((n,u)=>n+u.votes.length,0),maps+single,links.length-single+combined,rebuilt?'reconstructed':maps||combined?'historical_reference':'boundary_pending',u.votes,u.statistics]);assert.equal(await p.locator('#villageMap path[data-unit]').count(),maps+links.length+combined);
 assert.match(await p.locator('#villageEarlyMayorScope').textContent(),/不以现代区界着色/);await p.selectOption('#villageTownFilter',u.townCode);assert.equal(await p.locator('#villageTownFilter').inputValue(),u.townCode);
 if(Object.hasOwn(expected.historicalReferenceScope.unitCodes,u.id)){const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));}
 if(e.code==='09007'){assert.match(await p.locator('#villageMatsuMayorScope').textContent(),/整组着色不拆票/);}
 assert.deepEqual(errs,[]);
});
