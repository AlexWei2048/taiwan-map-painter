const pre2002=JSON.parse(await readFile(new URL('../reports/research-handoffs/20261223-taipei-pre2002-reference-supplement/pre2002-proof.json',import.meta.url))).scopes;
import {glyphBrowserScope,assertGlyphBrowser} from './helpers/historical-glyph-browser.mjs';
import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';import {readFile} from 'node:fs/promises';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8921/';let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}));after(()=>b?.close());
for(const y of [1995,1998,2001])for(const co of [...['63000','10010','10002','10016'],...(y===1998?['10007','10009','10001','10011']:y===1995?['10001','10007','10008','10009','10011']:[])])test(y+' regional '+co+' historical map and voter table',{timeout:90000},async t=>{
 const s=JSON.parse(await readFile(new URL('../assets/village-elections/'+y+'-legislative-regional/'+co+'.json',import.meta.url))),codes=(s.countyCode==='63000'?pre2002[[s.year,s.office,s.ballot].join('-')]?.unitCodes:null)||s.historicalReferenceScope.unitCodes,maps=Object.keys(codes).length+Object.keys(s.preMillenniumCentralGlyphReference?.unitCodes||{}).length+Object.keys(s.preMillenniumMetroGlyphReference?.unitCodes||{}).length+Object.keys(s.millenniumHistoricalGlyphReference?.unitCodes||{}).length;
 const glyph=await glyphBrowserScope(s);if(glyph)assert.equal(maps,glyph.newMaps);
 const p=await b.newPage({viewport:{width:co==='10002'?430:1200,height:840}});t.after(()=>p.close());const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/legislative/'+y+'/'+encodeURIComponent(s.county)+'?level=village&villageBallot=regional');await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(y=>HistoryVillages.getData()?.shards?.[0]?.year===y,y);
 if(glyph)await assertGlyphBrowser(p,s,glyph);
 const d=await p.evaluate(co=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get(co);return [d.units.length,d.matches.size,g?.status,g?.exactElectionDayBoundary]},co);assert.equal(d[0],s.units.length);assert.equal(d[1],maps);assert.equal(d[2],maps?'historical_reference':'boundary_pending');
 if(maps){assert.equal(d[3],false);assert.equal(await p.locator('#villageMap path[data-unit]').count(),maps+(glyph?.oldDisplay||0));const u=s.units.find(x=>Object.hasOwn(codes,x.id)&&x.statistics.valid_votes>0);await p.selectOption('#villageTownFilter',u.townCode);const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));}
 assert.deepEqual(errs,[]);
});
test('2001 Lienchiang corrected nine groups preserve all votes, nine reference shapes with the whole group union',{timeout:90000},async t=>{
 const p=await b.newPage({viewport:{width:1200,height:840}});t.after(()=>p.close());const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/legislative/2001/'+encodeURIComponent('连江县')+'?level=village&villageBallot=regional');
 await p.locator('#villageMatsu2001Scope').waitFor({state:'attached'});
 const observed=await p.evaluate(()=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get('09007');return {units:d.units.length,single:d.matches.size,groups:d.combined.size,valid:d.units.reduce((n,u)=>n+u.statistics.valid_votes,0),reference:g.status,legal:g.exactElectionDayBoundary,held:d.units.filter(u=>!d.matches.has(u.id)&&!d.combined.has(u.id)).map(u=>u.stationIds[0])}});
 assert.deepEqual(observed,{units:9,single:3,groups:6,valid:4552,reference:'historical_reference',legal:false,held:[]});
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),9);
 assert.equal(await p.locator('#villageMap [data-combined-members]').count(),6);
 assert.match(await p.locator('#villageMatsu2001Scope').textContent(),/整组着色不拆票/);
 await p.selectOption('#villageTownFilter','09007010');
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),4);
 const loc=p.locator('#villageMap path[data-unit="04:002:01:001:0002"]');await loc.waitFor();await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();
 assert.match(await p.locator('#historyDialogTitle').innerText(),/复兴村/);assert.match(await p.locator('#historyResultDialog').innerText(),/180/);assert.match(await p.locator('#historyResultDialog').innerText(),/287/);
 await p.locator('#closeHistoryResult').click();const union=p.locator('#villageMap path[data-unit="04:002:01:001:0004"]');await union.waitFor();await union.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.match(await p.locator('#historyDialogTitle').innerText(),/清水村.*四维村/);const source=JSON.parse(await readFile(new URL('../assets/village-elections/2001-legislative-regional/09007.json',import.meta.url)));const whole=source.units.find(u=>u.id==='04:002:01:001:0004');const dialog=(await p.locator('#historyResultDialog').innerText()).replace(/,/g,'');for(const [,n] of whole.votes)assert.ok(dialog.includes(String(n)));assert.deepEqual(errs,[]);
});

for(const year of [1995,1998])test(year+' Lienchiang regional: original whole reporting group map and historical aliases',{timeout:90000},async t=>{
 const p=await b.newPage({viewport:{width:1200,height:840}});t.after(()=>p.close());const errs=[];p.on('pageerror',e=>errs.push(e.message));
 const s=JSON.parse(await readFile(new URL('../assets/village-elections/'+year+'-legislative-regional/09007.json',import.meta.url)));
 await p.goto(base+'#/history/legislative/'+year+'/'+encodeURIComponent(s.county)+'?level=village&villageBallot=regional');await p.locator('#villageMatsuEarlyScope').waitFor({state:'attached'});
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),year===1995?7:8);assert.equal(await p.locator('#villageMap [data-combined-members]').count(),7);
 assert.match(await p.locator('#villageMatsuEarlyScope').textContent(),/整组着色不拆票|完整组着色不拆票/);
 await p.selectOption('#villageTownFilter','09007010');
 const u=s.units[year===1995?0:1];await p.selectOption('#villageFilter',u.id);const d=p.locator('#villageDetail');await d.waitFor();const txt=await d.innerText();assert.match(txt,year===1995?/经泽村/:/福澳村/);assert.ok(txt.includes(String(u.statistics.valid_votes)));assert.equal(await d.locator('a[href*="matsunews/'+year+'_12.pdf"]').count(),1);assert.deepEqual(errs,[]);
});


test('2004 Taoyuan regional legislative 257 additional previously unrendered strict historic polygons',{timeout:90000},async t=>{
 const s=JSON.parse(await readFile(new URL('../assets/village-elections/2004-legislative-regional/10003.json',import.meta.url))),proof=JSON.parse(await readFile(new URL('../'+s.taoyuan2004to2005Stable515Reference.proofFile,import.meta.url))),q=proof.ballots.ref2004;assert.deepEqual(s.taoyuan2004to2005Stable515Reference.unitCodes,q.unitCodes);assert.equal(Object.keys(q.unitCodes).length,257);
 const p=await b.newPage({viewport:{width:1200,height:840}});t.after(()=>p.close());const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto(base+'#/history/legislative/2004/'+encodeURIComponent(s.county)+'?level=village&villageBallot=regional');await p.waitForFunction(()=>{const d=HistoryVillages.getData();return d?.shards?.[0]?.year===2004&&d.shards[0].countyCode==='10003'&&d.matches.size===330;});
 const rows=Object.entries(q.unitCodes),actual=await p.evaluate(rows=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get('10003');if(g.exactElectionDayBoundary!==false||d.displayOnly.size!==69)throw Error('Incorrect historical reference scope');return rows.map(([id,code])=>[id,d.matches.get(id)?.id,d.matches.get(id)?.exactElectionDayBoundary,!!document.querySelector('#villageMap path[data-unit="'+id+'"]:not([data-location-only=true])')])},rows);assert.deepEqual(actual,rows.map(([id,code])=>[id,code,false,true]));assert.equal(await p.locator('#villageMap path[data-unit]:not([data-location-only=true])').count(),330);assert.deepEqual(errs,[]);
});

test('2004 Taipei County regional legislative 125 additional previously unrendered strict historic polygons',{timeout:90000},async t=>{
 const s=JSON.parse(await readFile(new URL('../assets/village-elections/2004-legislative-regional/10001.json',import.meta.url))),proof=JSON.parse(await readFile(new URL('../'+s.taipeiCounty2004to2005FiveTowns125Reference.proofFile,import.meta.url))),q=proof.ballots.ref2004;assert.deepEqual(s.taipeiCounty2004to2005FiveTowns125Reference.unitCodes,q.unitCodes);assert.equal(Object.keys(q.unitCodes).length,125);
 const p=await b.newPage({viewport:{width:1200,height:840}});t.after(()=>p.close());const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto(base+'#/history/legislative/2004/'+encodeURIComponent(s.county)+'?level=village&villageBallot=regional');await p.waitForFunction(()=>{const d=HistoryVillages.getData();return d?.shards?.[0]?.year===2004&&d.shards[0].countyCode==='10001'&&d.matches.size===608;});
 const rows=Object.entries(q.unitCodes),actual=await p.evaluate(rows=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get('10001');if(g.exactElectionDayBoundary!==false||d.displayOnly.size!==364)throw Error('Incorrect historical reference scope');return rows.map(([id,code])=>[id,d.matches.get(id)?.id,d.matches.get(id)?.exactElectionDayBoundary,!!document.querySelector('#villageMap path[data-unit="'+id+'"]:not([data-location-only=true])')])},rows);assert.deepEqual(actual,rows.map(([id,code])=>[id,code,false,true]));assert.equal(await p.locator('#villageMap path[data-unit]:not([data-location-only=true])').count(),608);assert.deepEqual(errs,[]);
});
test('2004 Kaohsiung County 145 additional historical village references with old ballot scope preserved',{timeout:90000},async t=>{
 const s=JSON.parse(await readFile(new URL('../assets/village-elections/2004-legislative-regional/10012.json',import.meta.url))),m=s.kaohsiungCounty2004to2005Stable145Reference;assert.equal(Object.keys(m.unitCodes).length,145);
 const p=await b.newPage({viewport:{width:1200,height:840}});t.after(()=>p.close());const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/legislative/2004/'+encodeURIComponent(s.county)+'?level=village&villageBallot=regional');await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(()=>HistoryVillages.getData()?.shards?.[0]?.year===2004&&HistoryVillages.getData()?.shards?.[0]?.countyCode==='10012');
 const ids=Object.keys(m.unitCodes),obs=await p.evaluate(ids=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get('10012');return [d.units.length,d.matches.size,d.displayOnly.size,d.combined.size,g?.exactElectionDayBoundary,ids.every(id=>d.matches.has(id))]},ids);
 assert.deepEqual(obs,[s.units.length,410,3,0,false,true]);const id=ids[0],u=s.units.find(x=>x.id===id);await p.selectOption('#villageTownFilter',u.townCode);const loc=p.locator('#villageMap path[data-unit="'+id+'"]');await loc.waitFor();await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));assert.deepEqual(errs,[]);
});
