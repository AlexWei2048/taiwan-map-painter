import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';import {readFile} from 'node:fs/promises';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8921/';let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}));after(()=>b?.close());
for(const y of [1994])for(const co of ['10001','10010','10002','10016'])test(y+' regional '+co+' historical map and voter table',{timeout:90000},async t=>{
 const s=JSON.parse(await readFile(new URL('../assets/village-elections/'+y+'-provincial-council-regional/'+co+'.json',import.meta.url))),maps=Object.keys(s.historicalReferenceScope.unitCodes).length+Object.keys(s.penghuHistoricReferenceSupplement?.unitCodes||{}).length+Number(!!s.penghuShiliReferenceSupplement?.unitId);
 if(co==='10016')assert.equal(maps,94);
 const p=await b.newPage({viewport:{width:co==='10002'?430:1200,height:840}});t.after(()=>p.close());const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/provincial-council/'+y+'/'+encodeURIComponent(s.county)+'?level=village&villageBallot=regional');await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(y=>HistoryVillages.getData()?.shards?.[0]?.year===y,y);
 const d=await p.evaluate(co=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get(co);return [d.units.length,d.matches.size,g?.status,g?.exactElectionDayBoundary]},co);assert.equal(d[0],s.units.length);assert.equal(d[1],maps);assert.equal(d[2],maps?'historical_reference':'boundary_pending');
 const located={'10001':671,'10002':48,'10010':125,'10016':0};
 assert.equal(await p.locator('#villageMap path[data-unit][data-location-only]').count(),located[co]);
 if(maps){assert.equal(d[3],false);assert.equal(await p.locator('#villageMap path[data-unit]:not([data-location-only])').count(),maps);const u=s.units.find(x=>Object.hasOwn(s.historicalReferenceScope.unitCodes,x.id)&&x.statistics.valid_votes>0);await p.selectOption('#villageTownFilter',u.townCode);const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));assert.ok((await p.locator('#historyDialogTitle').innerText()).includes('台湾省议员'));}
 assert.deepEqual(errs,[]);
});
