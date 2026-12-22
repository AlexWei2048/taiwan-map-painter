import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';import {readFile} from 'node:fs/promises';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8936/';let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}));after(()=>b?.close());
for(const [co,town]of [['10002','宜兰市'],['10004','竹北市'],['10013','屏东市'],['09020','乌坵乡']])test('2005 restored '+co+' '+town+' original village results',{timeout:90000},async t=>{
 const s=JSON.parse(await readFile(new URL('../assets/village-elections/2005-council-regional/'+co+'.json',import.meta.url))),u=s.units.find(x=>x.town===town&&x.statistics.valid_votes>0&&s.historicalReferenceScope.unitCodes[x.id]);
 assert.ok(u);assert.ok(u.officialParentBasis==='official_A_single_town'||u.formalTownNameVariant==='乌丘乡');
 const p=await b.newPage({viewport:{width:1200,height:840}});t.after(()=>p.close());
 await p.goto(base+'#/history/council/2006/'+encodeURIComponent(s.county)+'?level=village&villageBallot=regional');await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(()=>window.HistoryVillages?.getData()?.shards?.[0]?.year===2005);
 await p.selectOption('#villageTownFilter',u.townCode);const path=p.locator('#villageMap path[data-unit="'+u.id+'"]');await path.waitFor();await path.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();const title=await p.locator('#historyDialogTitle').innerText();assert.ok(title.includes(u.name)&&title.includes('2005年'));
});
