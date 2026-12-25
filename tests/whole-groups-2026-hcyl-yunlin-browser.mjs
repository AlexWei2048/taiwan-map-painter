import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';import {readFile} from 'node:fs/promises';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8920/';let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}));after(()=>b?.close());
for(const [co,county,ballot,singles,groups] of [['10004','新竹县','plains',168,6],['10004','新竹县','mountain',176,4],['10002','宜兰县','plains',152,4],['10002','宜兰县','mountain',124,10],['10009','云林县','plains',162,1],['10009','云林县','mountain',139,1]])test(co+' '+ballot+' original two-village group is separately clickable and never allocated',{timeout:90000},async t=>{
 const s=JSON.parse(await readFile(new URL('../assets/village-elections/2026-council-'+ballot+'/'+co+'.json',import.meta.url))),u=s.units.find(u=>u.unitType==='combined'),p=await b.newPage({viewport:ballot==='plains'?{width:1200,height:840}:{width:430,height:840}});t.after(()=>p.close());const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/council/2026/'+encodeURIComponent(county)+'?level=village&villageBallot='+ballot);
 await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(b=>HistoryVillages.getData()?.shards?.[0]?.ballot===b,ballot);
 const result=await p.evaluate(({id,co})=>{const d=HistoryVillages.getData(),u=d.units.find(x=>x.id===id),g=d.geometryByCounty.get(co),m=d.combined.get(id);return [d.matches.size,d.combined.size,g?.exactElectionDayBoundary,m?.memberIds,u?.statistics,u?.votes]},{id:u.id,co});
 assert.deepEqual(result,[singles,groups,false,s.wholeGroupReference2026.unitCodes[u.id].map(x=>x[0]),u.statistics,u.votes]);
 await p.selectOption('#villageTownFilter',u.townCode);const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();assert.equal(await loc.getAttribute('data-combined-members'),'2');
 await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));assert.match(await p.locator('#historyResultDialog').innerText(),/合并统计|不拆票/);assert.deepEqual(errors,[]);
});

const sixProof=JSON.parse(await readFile(new URL('../reports/research-handoffs/20261225-hsinchu-six-map-reference/proof.json',import.meta.url)));
for(const ballot of ['plains','mountain'])test('Hsinchu '+ballot+' new original scopes are independently clickable without member allocation',{timeout:90000},async t=>{
 const s=JSON.parse(await readFile(new URL('../assets/village-elections/2026-council-'+ballot+'/10004.json',import.meta.url))),p=await b.newPage({viewport:ballot==='plains'?{width:1200,height:840}:{width:430,height:840}});t.after(()=>p.close());
 await p.goto(base+'#/history/council/2026/'+encodeURIComponent('新竹县')+'?level=village&villageBallot='+ballot);
 await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(b=>HistoryVillages.getData()?.shards?.[0]?.ballot===b,ballot);
 for(const row of sixProof.geometry.rows.filter(r=>r.ballot===ballot)){
  const u=s.units.find(x=>x.id===row.unitId);assert.ok(u);
  const result=await p.evaluate(({id,combined})=>{const d=HistoryVillages.getData(),u=d.units.find(x=>x.id===id),shape=combined?d.combined.get(id):d.matches.get(id);return [u?.statistics,u?.votes,combined?shape?.memberIds:[shape?.id],d.geometryByCounty.get('10004')?.exactElectionDayBoundary]},{id:u.id,combined:u.unitType==='combined'});
  assert.deepEqual(result,[u.statistics,u.votes,row.codes,false]);await p.selectOption('#villageTownFilter',u.townCode);
  const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();if(u.unitType==='combined')assert.equal(await loc.getAttribute('data-combined-members'),String(row.codes.length));
  await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));if(u.unitType==='combined')assert.match(await p.locator('#historyResultDialog').innerText(),/合并统计|不拆票/);
  await p.locator('#historyResultDialog').evaluate(x=>x.close());
 }
});
