import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';import {readFile} from 'node:fs/promises';
import {glyphBrowserScope,assertGlyphBrowser} from './helpers/historical-glyph-browser.mjs';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8921/';let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}));after(()=>b?.close());
for(const y of [1998])for(const co of ['10001','10010','10002','09020','10007','10009'])test(y+' regional '+co+' historical map and voter table',{timeout:90000},async t=>{
 const s=JSON.parse(await readFile(new URL('../assets/village-elections/'+y+'-township-regional/'+co+'.json',import.meta.url))),maps=Object.keys(s.historicalReferenceScope.unitCodes).length+Object.keys(s.late1990LocalGlyphReference?.unitCodes||{}).length;
 const glyph=await glyphBrowserScope(s);if(glyph)assert.equal(maps,glyph.newMaps);
 const p=await b.newPage({viewport:{width:co==='10002'?430:1200,height:840}});t.after(()=>p.close());const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/township/'+y+'/'+encodeURIComponent(s.county)+'?level=village&villageBallot=regional');await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(y=>HistoryVillages.getData()?.shards?.[0]?.year===y,y);
 if(glyph)await assertGlyphBrowser(p,s,glyph);
 const d=await p.evaluate(co=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get(co);return [d.units.length,d.matches.size,g?.status,g?.exactElectionDayBoundary]},co);assert.equal(d[0],s.units.length);assert.equal(d[1],maps);assert.equal(d[2],maps?'historical_reference':'boundary_pending');
 if(maps){assert.equal(d[3],false);assert.equal(await p.locator('#villageMap path[data-unit]').count(),maps+(glyph?.oldDisplay||0));const u=s.units.find(x=>Object.hasOwn(s.historicalReferenceScope.unitCodes,x.id)&&x.statistics.valid_votes>0);await p.selectOption('#villageTownFilter',u.townCode);const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));}
 assert.deepEqual(errs,[]);
});
