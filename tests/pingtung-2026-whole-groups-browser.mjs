import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8765/';let browser;
before(async()=>browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{})}));after(()=>browser?.close());
for(const [ballot,station,count] of [['plains','0148',2],['plains','0376',3],['mountain','0277',2],['mountain','0632',3]])test('Pingtung '+ballot+' '+station+' original group remains one clickable unit',{timeout:90000},async t=>{
 const s=JSON.parse(await readFile(new URL('../assets/village-elections/2026-council-'+ballot+'/10013.json',import.meta.url))),u=s.units.find(u=>u.unitType==='combined'&&u.stationIds.includes(station));
 const p=await browser.newPage({viewport:ballot==='plains'?{width:1200,height:840}:{width:430,height:840}});t.after(()=>p.close());const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/council/2026/'+encodeURIComponent('屏东县')+'?level=village&villageBallot='+ballot);await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(b=>HistoryVillages.getData()?.shards?.[0]?.ballot===b,ballot);
 const result=await p.evaluate(id=>{const d=HistoryVillages.getData(),u=d.units.find(x=>x.id===id),g=d.geometryByCounty.get('10013'),m=d.combined.get(id);return [d.matches.size,d.combined.size,g?.exactElectionDayBoundary,m?.memberIds,u?.statistics,u?.votes,d.matches.has(id)]},u.id);
 assert.deepEqual(result,[ballot==='plains'?222:293,ballot==='plains'?24:9,false,s.wholeGroupReference2026.unitCodes[u.id].map(x=>x[0]),u.statistics,u.votes,false]);
 await p.selectOption('#villageTownFilter',u.townCode);const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();assert.equal(await loc.getAttribute('data-combined-members'),String(count));
 await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));assert.match(await p.locator('#historyResultDialog').innerText(),/合并统计|不拆票/);assert.deepEqual(errors,[]);
});
