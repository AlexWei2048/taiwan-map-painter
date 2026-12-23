import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';import {readFile} from 'node:fs/promises';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8936/';let browser;
before(async()=>browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}));after(()=>browser?.close());
const root=n=>new URL('../'+n,import.meta.url),read=async n=>JSON.parse(await readFile(root(n)));
for(const [county,co,ballot,n,singles,mobile]of [['高雄市','64000','plains',34,635,false],['高雄市','64000','mountain',40,586,false],['台南市','67000','plains',47,421,false],['台南市','67000','mountain',43,422,true],['桃园市','68000','mountain',1,378,false],['台北市','63000','plains',8,440,false],['台北市','63000','mountain',11,434,true]]){
 test('Whole group 2026 '+county+' '+ballot+' exact scope and no split',{timeout:120000},async t=>{
 const proof=await read(co==='63000'?'reports/research-handoffs/20261223-taipei-786-zero-groups/proof.json':'reports/research-handoffs/20261223-three-city-combined-map/proof.json'),x=proof.groups.find(x=>x.county===co&&x.ballot===ballot&&x.stats.valid_votes>0);assert.ok(x);
 const p=await browser.newPage({viewport:{width:mobile?430:1200,height:840}});t.after(()=>p.close());
 await p.goto(base+'#/history/council/2026/'+encodeURIComponent(county)+'?level=village&villageBallot='+ballot);
 await p.waitForFunction(([ballot,n,singles])=>window.HistoryVillages?.getData()?.shards?.[0]?.ballot===ballot&&HistoryVillages.getData().combined.size===n&&HistoryVillages.getData().matches.size===singles,[ballot,n,singles]);
 const a=await p.evaluate(id=>{const d=HistoryVillages.getData(),u=d.units.find(u=>u.id===id),f=d.combined.get(id);return {u,memberIds:f.memberIds}},x.id);assert.deepEqual(a.memberIds,x.codes.map(z=>z[0]));assert.deepEqual(a.u.votes,x.votes);assert.deepEqual(a.u.statistics,x.stats);
 await p.selectOption('#villageTownFilter',a.u.townCode);const el=p.locator('#villageMap path[data-unit="'+a.u.id+'"]');await el.waitFor();const fill=await el.getAttribute('fill');assert(fill&&fill!=='#e5e7eb');await el.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert((await p.locator('#historyDialogTitle').innerText()).includes(a.u.name));assert.match(await p.locator('#historyResultDialog').innerText(),/整组|合并统计单元/);
 });
}
