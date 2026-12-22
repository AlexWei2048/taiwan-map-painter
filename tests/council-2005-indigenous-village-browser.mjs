import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';import {readFile} from 'node:fs/promises';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8936/';let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}));after(()=>b?.close());
for(const [ballot,co]of [['plains','10001'],['plains','10015'],['mountain','10013'],['mountain','10014']])test('2005 '+ballot+' '+co+' original village results and reference map',{timeout:90000},async t=>{
 const s=JSON.parse(await readFile(new URL('../assets/village-elections/2005-council-'+ballot+'/'+co+'.json',import.meta.url))),maps=Object.keys(s.historicalReferenceScope.unitCodes).length;
 const p=await b.newPage({viewport:{width:co==='10015'?430:1200,height:840}});t.after(()=>p.close());const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/council/2006/'+encodeURIComponent(s.county)+'?level=village&villageBallot='+ballot);await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(x=>window.HistoryVillages?.getData()?.shards?.[0]?.year===2005&&window.HistoryVillages.getData()?.shards?.[0]?.ballot===x,ballot);
 const d=await p.evaluate(co=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get(co);return [d.units.length,d.matches.size,g?.status,g?.exactElectionDayBoundary]},co);assert.equal(d[0],s.units.length);assert.equal(d[1],maps);assert.equal(d[2],maps?'historical_reference':'boundary_pending');
 if(maps){assert.equal(d[3],false);assert.equal(await p.locator('#villageMap path[data-unit]').count(),maps);
 const u=s.units.find(x=>Object.hasOwn(s.historicalReferenceScope.unitCodes,x.id)&&x.statistics.valid_votes>0);assert.ok(u);await p.selectOption('#villageTownFilter',u.townCode);const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();await loc.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));assert.ok((await p.locator('#historyDialogTitle').innerText()).includes('2005年'));await p.keyboard.press('Escape');
 const z=s.units.find(x=>Object.hasOwn(s.historicalReferenceScope.unitCodes,x.id)&&x.statistics.valid_votes===null&&x.statistics.registered_voters>0);
 if(z){await p.selectOption('#villageTownFilter',z.townCode);const shape=p.locator('#villageMap path[data-unit="'+z.id+'"]');await shape.waitFor();assert.equal(await shape.getAttribute('fill'),'#e3e7e9');await p.selectOption('#villageMetric','turnout');assert.equal(await shape.getAttribute('fill'),'#e5e7eb');assert.match(await shape.getAttribute('aria-label'),/投票统计缺失/);}
 }
 assert.deepEqual(errs,[]);
});
