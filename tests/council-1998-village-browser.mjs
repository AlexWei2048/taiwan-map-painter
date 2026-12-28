import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';import {readFile} from 'node:fs/promises';
import {glyphBrowserScope,assertGlyphBrowser} from './helpers/historical-glyph-browser.mjs';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8936/';let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}));after(()=>b?.close());
for(const [ballot,co]of [['regional','10001'],['regional','10007'],['regional','10009'],['plains','10014'],['mountain','10013'],['mountain','10015']])test('1998 '+ballot+' '+co+' original constituency and village result',{timeout:90000},async t=>{
 const s=JSON.parse(await readFile(new URL('../assets/village-elections/1998-council-'+ballot+'/'+co+'.json',import.meta.url))),maps=Object.keys(s.historicalReferenceScope.unitCodes).length+Object.keys(s.late1990LocalGlyphReference?.unitCodes||{}).length;
 const glyph=await glyphBrowserScope(s);if(glyph)assert.equal(maps,glyph.newMaps);
 const p=await b.newPage({viewport:{width:co==='10007'?430:1200,height:840}});t.after(()=>p.close());const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/council/1998/'+encodeURIComponent(s.county)+'?level=village&villageBallot='+ballot);await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(x=>HistoryVillages.getData()?.shards?.[0]?.year===1998&&HistoryVillages.getData()?.shards?.[0]?.ballot===x,ballot);
 if(glyph)await assertGlyphBrowser(p,s,glyph);
 const d=await p.evaluate(co=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get(co);return [d.units.length,d.matches.size,g?.status,g?.exactElectionDayBoundary]},co);assert.equal(d[0],s.units.length);assert.equal(d[1],maps);assert.equal(d[2],maps?'historical_reference':'boundary_pending');
 if(maps){assert.equal(d[3],false);assert.equal(await p.locator('#villageMap path[data-unit]').count(),maps+(glyph?.oldDisplay||0));const u=s.units.find(x=>Object.hasOwn(s.historicalReferenceScope.unitCodes,x.id)&&x.statistics.valid_votes>0);assert.ok(u);await p.selectOption('#villageTownFilter',u.townCode);const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));}
 assert.deepEqual(errs,[]);
});
test('1998 partial indigenous village is drawn without claiming a leading party or unknown turnout as zero',{timeout:90000},async t=>{
 const p=await b.newPage({viewport:{width:1200,height:840}});t.after(()=>p.close());
 const s=JSON.parse(await readFile(new URL('../assets/village-elections/1998-council-plains/10001.json',import.meta.url)));
 const u=s.units.find(x=>x.statistics.valid_votes===null&&x.statistics.registered_voters>0&&s.historicalReferenceScope.unitCodes[x.id]);assert.ok(u);
 await p.goto(base+'#/history/council/1998/'+encodeURIComponent(s.county)+'?level=village&villageBallot=plains');
 await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(()=>window.HistoryVillages?.getData()?.shards?.[0]?.ballot==='plains');
 await p.selectOption('#villageTownFilter',u.townCode);
 const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();
 assert.equal(await loc.getAttribute('fill'),'#e3e7e9');assert.ok((await p.locator('body').innerText()).includes('候选票为零，原有效票缺失'));
 await p.selectOption('#villageMetric','turnout');
 assert.equal(await loc.getAttribute('fill'),'#e5e7eb');assert.ok((await p.locator('body').innerText()).includes('投票统计缺失（未核实）'));
});
