const pre2002=JSON.parse(await readFile(new URL('../reports/research-handoffs/20261223-taipei-pre2002-reference-supplement/pre2002-proof.json',import.meta.url))).scopes;
import {glyphBrowserScope,assertGlyphBrowser} from './helpers/historical-glyph-browser.mjs';
import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';import {readFile} from 'node:fs/promises';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8920/';let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}));after(()=>b?.close());
const m=JSON.parse(await readFile(new URL('../assets/village-elections/manifest.json',import.meta.url)));
for(const year of [1996,2000])for(const e of m.datasets.find(d=>d.id===year+'-president-regional').counties)test(year+' president '+e.name+' verified village scope',{timeout:90000},async t=>{
 const expected=JSON.parse(await readFile(new URL('../'+e.file,import.meta.url)));const originalCodes=(expected.countyCode==='63000'?pre2002[[expected.year,expected.office,expected.ballot].join('-')]?.unitCodes:null)||expected.historicalReferenceScope.unitCodes,codes={...originalCodes,...(expected.preMillenniumCentralGlyphReference?.unitCodes||{}),...(expected.preMillenniumMetroGlyphReference?.unitCodes||{})},maps=Object.keys(codes).length+Object.keys(expected.millenniumHistoricalGlyphReference?.unitCodes||{}).length;
 const glyph=await glyphBrowserScope(expected);if(glyph)assert.equal(maps,glyph.newMaps);
 const u=expected.units.find(x=>Object.hasOwn(codes,x.id)&&x.statistics.valid_votes>0);
 const p=await b.newPage({viewport:{width:e.code==='09007'?430:1200,height:840}});t.after(()=>p.close());let errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/president/'+year+'/'+encodeURIComponent(e.name)+'?level=village');await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(c=>HistoryVillages.getData()?.shards?.[0]?.countyCode===c,e.code);
 const ext={"1996-president-regional-10020": 100, "2000-president-regional-10020": 98, "1996-president-regional-10021": 48, "2000-president-regional-10021": 50}[[expected.year,expected.office,expected.ballot,e.code].join('-')]||0;
 const rebuilt=ext?null:JSON.parse(await readFile(new URL('../assets/reverse-split-references.json',import.meta.url))).cases[[expected.year,expected.office,expected.ballot,e.code].join('-')];
 const combined=Object.keys(expected.historicalReferenceScope.combinedCodes||{}).length+(year===1996&&e.code==='09007'?1:0),links=rebuilt?.links||[],single=links.filter(a=>a[6]==='village').length;
 if(glyph)await assertGlyphBrowser(p,expected,glyph);
 const got=await p.evaluate(({code,id})=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get(code),u=d.units.find(x=>x.id===id);return [d.units.length,d.units.reduce((n,u)=>n+u.votes.length,0),d.matches.size,d.combined.size,g?.date??null,g?.exactElectionDayBoundary??false,u?.name??null,u?.votes??null,d.units.filter(u=>u.unitType!=='village').every(u=>!d.matches.has(u.id))]},{code:e.code,id:u?.id??null});
 assert.deepEqual(got,[expected.units.length,expected.units.reduce((n,u)=>n+u.votes.length,0),maps+single+ext,links.length-single+combined,ext?(e.code==='10020'?'2010年调整前，测绘日期未明':'安南区旧图，测绘日期未明'):rebuilt&&e.code==='09007'?'2015-10-01':maps||rebuilt||combined?'2011-01-01':null,false,u?.name??null,u?.votes??null,true]);assert.equal(await p.locator('#villageMap path[data-unit]').count(),maps+links.length+combined+ext+(glyph?.oldDisplay||0));
 if(year===1996&&e.code==='09007'){assert.match(await p.locator('#villageMatsu1996Scope').textContent(),/7组合报整组着色不拆票/);assert.equal(await p.locator('#villageMap path[data-combined-members]').count(),7);}
 if(year===1996&&e.code==='10011')assert.match(await p.locator('#villageTainan1996PartialScope').textContent(),/98.*89.*-9/);
 if(u){await p.selectOption('#villageTownFilter',u.townCode);const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));}
 assert.deepEqual(errs,[]);
});

