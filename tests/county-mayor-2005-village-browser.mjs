import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';import {readFile} from 'node:fs/promises';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8920/';let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}));after(()=>b?.close());
const m=JSON.parse(await readFile(new URL('../assets/village-elections/manifest.json',import.meta.url))),d=m.datasets.find(d=>d.id==='2005-mayor-regional');
for(const e of d.counties)test('Mayor 2005 cycle 2006 '+e.name+' verified original villages',{timeout:90000},async t=>{
 const expected=JSON.parse(await readFile(new URL('../'+e.file,import.meta.url)));const isTaoyuan=e.code==='10003',isFengshan=e.code==='10012',newProof=isTaoyuan?JSON.parse(await readFile(new URL('../reports/research-handoffs/20261231-2005-taoyuan-mayor262/proof.json',import.meta.url))):isFengshan?JSON.parse(await readFile(new URL('../reports/research-handoffs/20261231-2005-kaohsiung-fengshan-mayor74/proof.json',import.meta.url))):null;
 if(isTaoyuan){assert.equal(expected.taoyuan2005Mayor262Reference.proofSHA256,'defd6a3ad581b5685a994e89db36efde68d68f23ac0d827f6e677dfc3ecdf8b3');assert.deepEqual(expected.taoyuan2005Mayor262Reference.unitCodes,newProof.unitCodes);assert.equal(newProof.rows.length,262);}
 else assert.equal(expected.taoyuan2005Mayor262Reference,undefined);
 if(isFengshan){assert.equal(expected.fengshan2005ExecutiveCouncil74Reference.proofSHA256,'9fb9676ab70bbafdc46dd210b9f3bea59e1db5fcaadacf35cab1e988b6a7d384');assert.deepEqual(expected.fengshan2005ExecutiveCouncil74Reference.unitCodes,newProof.unitCodes);assert.equal(newProof.rows.length,74);}
 else assert.equal(expected.fengshan2005ExecutiveCouncil74Reference,undefined);
 const additional=isFengshan?JSON.parse(await readFile(new URL('../reports/research-handoffs/20261231-2005-kaohsiung-executive-council-sameday142/proof.json',import.meta.url))).offices.mayor:null;if(isFengshan){assert.deepEqual(expected.kaohsiung2005ExecutiveCouncil71Reference,additional.pin);assert.equal(additional.rows.length,71);}
 const maps=(e.code==='10020'?100:0)+Object.keys(expected.historicalReferenceScope.unitCodes).length+Object.keys(expected.earlyCentralGlyphReference?.unitCodes||{}).length+(e.code==='10015'?2:0)+(isTaoyuan?262:0)+(isFengshan?145:0);
 const u=(e.code==='10015'?expected.units.find(x=>x.nameOfficial==='富世村'):null)||expected.units.find(x=>Object.hasOwn(expected.historicalReferenceScope.unitCodes,x.id)&&x.statistics.valid_votes>0);
 const p=await b.newPage({viewport:{width:e.code==='09007'?430:1200,height:840}});t.after(()=>p.close());let errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/mayor/2006/'+encodeURIComponent(e.name)+'?level=village');await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(c=>HistoryVillages.getData()?.shards?.[0]?.countyCode===c,e.code);
 const got=await p.evaluate(({code,id})=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get(code),u=d.units.find(x=>x.id===id);return [d.shards[0].electionDate,d.units.length,d.units.reduce((n,u)=>n+u.votes.length,0),d.matches.size,d.combined.size,g?.date??null,g?.exactElectionDayBoundary??false,u?.name??null,u?.votes??null,d.units.filter(u=>u.unitType!=='village').every(u=>!d.matches.has(u.id))]},{code:e.code,id:u?.id??null});
 assert.deepEqual(got,['2005-12-03',expected.units.length,expected.units.reduce((n,u)=>n+u.votes.length,0),maps,0,e.code==='10020'?'2010年调整前，测绘日期未明':maps?'2011-01-01':null,false,u?.name??null,u?.votes??null,true]);if(isTaoyuan||isFengshan){
  assert.equal(maps,isTaoyuan?335:411);assert.equal(await p.locator('#villageMap path[data-unit]:not([data-location-only=true])').count(),isTaoyuan?335:411);assert.equal(await p.locator('#villageMap path[data-unit][data-location-only=true]').count(),isTaoyuan?69:3);assert.equal(await p.locator('#villageMap path[data-unit]').count(),isTaoyuan?404:414);
  const exact=await p.evaluate(rows=>{const d=HistoryVillages.getData();return rows.map(r=>{const u=d.units.find(x=>x.id===r.id),f=d.matches.get(r.id),p=document.querySelector('#villageMap path[data-unit="'+r.id+'"]:not([data-location-only=true])');return [r.id,f?.id,u?.votes,u?.statistics,f?.exactElectionDayBoundary,!!p]})},[...newProof.rows,...(additional?.rows||[])]);
  assert.deepEqual(exact,[...newProof.rows,...(additional?.rows||[])].map(r=>[r.id,r.mapId,r.votes,r.statistics,false,true]));
 }else assert.equal(await p.locator('#villageMap path[data-unit]').count(),maps);
 if(u){await p.selectOption('#villageTownFilter',u.townCode);const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));}
 if(isTaoyuan||isFengshan){if(u)await p.locator('#closeHistoryResult').click();const r=newProof.rows[0],n=expected.units.find(x=>x.id===r.id);await p.selectOption('#villageTownFilter',n.townCode);const loc=p.locator('#villageMap path[data-unit="'+r.id+'"]:not([data-location-only=true])');await loc.waitFor();await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(n.name));}
 assert.deepEqual(errs,[]);
});
for(const county of ['台北市','高雄市'])test('2006 distinct metro mayor '+county+' remains missing, not substituted from 2005', {timeout:90000},async t=>{
 const p=await b.newPage({viewport:{width:1024,height:768}});t.after(()=>p.close());
 await p.goto(base+'#/history/mayor/2006/'+encodeURIComponent(county)+'?level=village');
 await p.getByText('该年份／选举类别的村里资料尚未收录或核实。',{exact:false}).waitFor();
 assert.equal(await p.locator('#villageMap').count(),0);
 assert.equal(await p.locator('#villageCoverageOpen').count(),1);
});
