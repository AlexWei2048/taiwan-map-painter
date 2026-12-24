import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';import {readFile} from 'node:fs/promises';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8920/';let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}));after(()=>b?.close());
for(const ballot of ['plains','mountain'])test('2004 Pingtung '+ballot+' map, individual village table and historical label',{timeout:90000},async t=>{
 const expected=JSON.parse(await readFile(new URL('../assets/village-elections/2004-legislative-'+ballot+'/10013.json',import.meta.url))),maps=Object.keys(expected.historicalReferenceScope.unitCodes).length;
 const u=expected.units.find(x=>Object.hasOwn(expected.historicalReferenceScope.unitCodes,x.id)&&x.statistics.valid_votes>0);
 const p=await b.newPage({viewport:{width:ballot==='mountain'?430:1200,height:840}});t.after(()=>p.close());let errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/legislative/2004/'+encodeURIComponent('屏东县')+'?level=village&villageBallot='+ballot);await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(b=>HistoryVillages.getData()?.shards?.[0]?.ballot===b,ballot);
 const got=await p.evaluate(id=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get('10013'),u=d.units.find(x=>x.id===id);return [d.units.length,d.matches.size,g?.status,g?.exactElectionDayBoundary,u.votes,u.statistics] },u.id);
 assert.deepEqual(got,[expected.units.length,maps,'historical_reference',false,u.votes,u.statistics]);assert.equal(await p.locator('#villageMap path[data-unit]').count(),maps);assert.match(await p.locator('#villagePt2004IndigenousScope').textContent(),/不是当届法定边界/);
 await p.selectOption('#villageTownFilter',u.townCode);const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));assert.deepEqual(errs,[]);
});
test('2004 all legislative ballots separated, no pre-2008 party ballot',{timeout:90000},async t=>{
 const p=await b.newPage({viewport:{width:1200,height:900}});t.after(()=>p.close());
 await p.goto(base+'#/history/legislative/2004/'+encodeURIComponent('屏东县')+'?level=village&villageBallot=all');
 await p.locator('.village-ballot-grid[data-ballot-count="3"]').waitFor();assert.equal(await p.locator('.village-ballot-panel').count(),3);
 for(const [b,n] of [['regional',361],['plains',359],['mountain',327]])assert.equal(await p.locator('.village-ballot-panel[data-village-ballot="'+b+'"] path[data-unit]').count(),n);
 assert.equal(await p.locator('.village-ballot-panel[data-village-ballot="party"]').count(),0);
});
