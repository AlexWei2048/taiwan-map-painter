import test from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';import {createRequire} from 'node:module';
const read=createRequire(import.meta.url),base=process.env.MAP_TEST_URL||'http://127.0.0.1:8873/';
for(const [ballot,code] of [['regional','10002'],['regional','10014'],['plains','10013'],['mountain','10015']]){
 test('2002 '+ballot+' '+code+' actual village figures, missing statistics and dated map',{timeout:90000},async t=>{
 const s=read('../assets/village-elections/2002-council-'+ballot+'/'+code+'.json'),b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});t.after(()=>b.close());const p=await b.newPage({viewport:{width:1280,height:920}});
 await p.goto(base+'#/history/council/2002/'+encodeURIComponent(s.county)+'?level=village&villageBallot='+ballot);await p.waitForSelector('#villageResultsSection',{timeout:25000});
 const m=await p.locator('#villageMap path[data-unit]').count();assert.equal(m,Object.keys(s.historicalReferenceScope.unitCodes).length);
 assert.ok((await p.locator('#villageCouncil2002Scope').textContent()).includes('2002年1月26日'));assert.ok((await p.locator('#villageCoverage').textContent()).includes(m+'/'+s.units.length));
 const partial=s.units.find(u=>u.statistics.valid_votes===null&&s.historicalReferenceScope.unitCodes[u.id]);
 if(partial){const loc=p.locator('#villageMap path[data-unit="'+partial.id+'"]');assert.equal(await loc.count(),1);assert.ok((await loc.getAttribute('aria-label')).includes('原印有效票')||!['#000099','#1B9431'].includes(await loc.getAttribute('fill')));}
 });
}

for(const office of ['council','township'])test('2002 Lienchiang '+office+' eight original groups and seven safe reference paths',{timeout:90000},async t=>{
 const s=read('../assets/village-elections/2002-'+office+'-regional/09007.json'),b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});t.after(()=>b.close());
 const p=await b.newPage({viewport:{width:1280,height:920}}),errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/'+office+'/2002/'+encodeURIComponent(s.county)+'?level=village&villageBallot=regional');
 await p.locator('#villageMatsu2002Scope').waitFor({state:'attached'});
 const d=await p.evaluate(()=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get('09007');return {units:d.units.length,single:d.matches.size,combined:d.combined.size,reference:g.status,legal:g.exactElectionDayBoundary,held:d.units.filter(u=>!d.matches.has(u.id)&&!d.combined.has(u.id)).map(u=>u.stationIds[0])}});
 assert.deepEqual(d,{units:8,single:1,combined:7,reference:'historical_reference',legal:false,held:[]});
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),8);assert.equal(await p.locator('#villageMap [data-combined-members]').count(),7);
 assert.match(await p.locator('#villageMatsu2002Scope').textContent(),/整组着色不拆票/);
 await p.selectOption('#villageTownFilter','09007010');
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),3);
 const u=s.units[1];await p.selectOption('#villageFilter',u.id);const detail=p.locator('#villageDetail');await detail.waitFor();
 const text=await detail.innerText();assert.match(text,/福沃/);assert.ok(text.includes(String(u.statistics.valid_votes)));assert.ok(text.includes(String(u.votes[0][1])));assert.equal(await detail.locator('a[href*="2002_01.pdf#page=52"]').count(),1);
 assert.deepEqual(errs,[]);
});

test('Changhua 2002 regional village table and dated reference map preserve source limitations',{timeout:90000},async t=>{
 const s=read('../assets/village-elections/2002-council-regional/10007.json'),b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});t.after(()=>b.close());
 const p=await b.newPage({viewport:{width:1280,height:920}}),errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/council/2002/'+encodeURIComponent(s.county)+'?level=village&villageBallot=regional');
 await p.locator('#villageChanghua2002Scope').waitFor({state:'attached',timeout:25000});
 assert.match(await p.locator('#villageChanghua2002Scope').textContent(),/中选会未提供本县直接村里票表/);
 assert.match(await p.locator('#villageCoverage').innerText(),/326\/586/);
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),326);
 const u=s.units.find(u=>s.historicalReferenceScope.unitCodes[u.id]);
 await p.selectOption('#villageTownFilter',u.townCode);
 await p.selectOption('#villageFilter',u.id);
 const detail=p.locator('#villageDetail');await detail.waitFor();
 const txt=await detail.innerText();assert.ok(txt.includes(u.name));assert.ok(txt.includes(String(u.statistics.valid_votes)));assert.ok(txt.includes(String(u.votes[0][1])));assert.deepEqual(errs,[]);
});

for(const code of ['10001','10006'])test('2002 plains '+code+' candidate and unknown-stat village maps with explicit district count note',{timeout:90000},async t=>{
 const s=read('../assets/village-elections/2002-council-plains/'+code+'.json'),b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});t.after(()=>b.close());
 const p=await b.newPage({viewport:{width:1280,height:920}});await p.goto(base+'#/history/council/2002/'+encodeURIComponent(s.county)+'?level=village&villageBallot=plains');
 await p.locator('#villagePlains2002Variant').waitFor({state:'attached',timeout:25000});
 assert.match(await p.locator('#villagePlains2002Variant').textContent(),/各差1张/);
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),Object.keys(s.historicalReferenceScope.unitCodes).length);
 const u=s.units.find(u=>s.historicalReferenceScope.unitCodes[u.id]&&u.statistics.valid_votes===null);
 assert.ok(u);const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');assert.equal(await loc.count(),1);assert.match(await loc.getAttribute('aria-label'),/原印有效票|未知/);
});
