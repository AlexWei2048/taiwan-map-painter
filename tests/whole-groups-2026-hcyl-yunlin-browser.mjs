import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import {chromium} from 'playwright';import {readFile} from 'node:fs/promises';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8920/';let b;before(async()=>b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}));after(()=>b?.close());
for(const [co,county,ballot,singles,groups] of [['10004','新竹县','plains',168,9],['10004','新竹县','mountain',179,7],['10002','宜兰县','plains',218,4],['10002','宜兰县','mountain',199,13],['10009','云林县','plains',162,1],['10009','云林县','mountain',139,1]])test(co+' '+ballot+' original two-village group is separately clickable and never allocated',{timeout:90000},async t=>{
 const s=JSON.parse(await readFile(new URL('../assets/village-elections/2026-council-'+ballot+'/'+co+'.json',import.meta.url))),u=s.units.find(u=>u.unitType==='combined'),p=await b.newPage({viewport:ballot==='plains'?{width:1200,height:840}:{width:430,height:840}});t.after(()=>p.close());const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/council/2026/'+encodeURIComponent(county)+'?level=village&villageBallot='+ballot);
 await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(b=>HistoryVillages.getData()?.shards?.[0]?.ballot===b,ballot);if(await p.locator('#compactScope[aria-expanded=false]').isVisible()){assert.equal(await p.locator('#historyControls').isVisible(),false);await p.locator('#compactScope').click();}assert.equal(await p.locator('#villageTownFilter').isVisible(),true);
 const result=await p.evaluate(({id,co})=>{const d=HistoryVillages.getData(),u=d.units.find(x=>x.id===id),g=d.geometryByCounty.get(co),m=d.combined.get(id);return [d.matches.size,d.combined.size,g?.exactElectionDayBoundary,m?.memberIds,u?.statistics,u?.votes]},{id:u.id,co});
 assert.deepEqual(result,[singles,groups,false,s.wholeGroupReference2026.unitCodes[u.id].map(x=>x[0]),u.statistics,u.votes]);
 await p.selectOption('#villageTownFilter',u.townCode);const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();assert.equal(await loc.getAttribute('data-combined-members'),'2');
 await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));assert.match(await p.locator('#historyResultDialog').innerText(),/合并统计|不拆票/);assert.deepEqual(errors,[]);
});

const sixProof=JSON.parse(await readFile(new URL('../reports/research-handoffs/20261225-hsinchu-six-map-reference/proof.json',import.meta.url)));
for(const ballot of ['plains','mountain'])test('Hsinchu '+ballot+' new original scopes are independently clickable without member allocation',{timeout:90000},async t=>{
 const s=JSON.parse(await readFile(new URL('../assets/village-elections/2026-council-'+ballot+'/10004.json',import.meta.url))),p=await b.newPage({viewport:ballot==='plains'?{width:1200,height:840}:{width:430,height:840}});t.after(()=>p.close());
 await p.goto(base+'#/history/council/2026/'+encodeURIComponent('新竹县')+'?level=village&villageBallot='+ballot);
 await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(b=>HistoryVillages.getData()?.shards?.[0]?.ballot===b,ballot);if(await p.locator('#compactScope[aria-expanded=false]').isVisible()){assert.equal(await p.locator('#historyControls').isVisible(),false);await p.locator('#compactScope').click();}assert.equal(await p.locator('#villageTownFilter').isVisible(),true);
 for(const row of sixProof.geometry.rows.filter(r=>r.ballot===ballot)){
  const u=s.units.find(x=>x.id===row.unitId);assert.ok(u);
  const result=await p.evaluate(({id,combined})=>{const d=HistoryVillages.getData(),u=d.units.find(x=>x.id===id),shape=combined?d.combined.get(id):d.matches.get(id);return [u?.statistics,u?.votes,combined?shape?.memberIds:[shape?.id],d.geometryByCounty.get('10004')?.exactElectionDayBoundary]},{id:u.id,combined:u.unitType==='combined'});
  assert.deepEqual(result,[u.statistics,u.votes,row.codes,false]);await p.selectOption('#villageTownFilter',u.townCode);
  const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();if(u.unitType==='combined')assert.equal(await loc.getAttribute('data-combined-members'),String(row.codes.length));
  await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));if(u.unitType==='combined')assert.match(await p.locator('#historyResultDialog').innerText(),/合并统计|不拆票/);
  await p.locator('#historyResultDialog').evaluate(x=>x.close());
 }
});

test('Yilan D11 all sixty-six original villages have exact geographic references and six township clicks',{timeout:90000},async t=>{
 const proof=JSON.parse(await readFile(new URL('../reports/research-handoffs/20261225-yilan-sixtysix-map-reference/proof.json',import.meta.url))),s=JSON.parse(await readFile(new URL('../assets/village-elections/2026-council-plains/10002.json',import.meta.url))),p=await b.newPage({viewport:{width:1200,height:840}});t.after(()=>p.close());
 await p.goto(base+'#/history/council/2026/'+encodeURIComponent('宜兰县')+'?level=village&villageBallot=plains');
 await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(()=>HistoryVillages.getData()?.shards?.[0]?.ballot==='plains');
 const found=await p.evaluate(rows=>{const d=HistoryVillages.getData();return [d.matches.size,d.combined.size,d.geometryByCounty.get('10002')?.exactElectionDayBoundary,rows.map(r=>{const u=d.units.find(x=>x.id===r.id);return [d.matches.get(r.id)?.id,u?.statistics,u?.votes]})]},proof.accepted);
 assert.deepEqual(found,[218,4,false,proof.accepted.map(r=>{const u=s.units.find(x=>x.id===r.id);return [r.code,u.statistics,u.votes]})]);
 for(const row of new Map(proof.accepted.map(r=>[r.town,r])).values()){
  const u=s.units.find(x=>x.id===row.id);await p.selectOption('#villageTownFilter',u.townCode);
  const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));await p.locator('#historyResultDialog').evaluate(x=>x.close());
 }
});

test('Yilan D12/D13 all seventy-five original villages have exact geographic references and six township clicks',{timeout:90000},async t=>{
 const proof=JSON.parse(await readFile(new URL('../reports/research-handoffs/20261225-yilan-seventyfive-map-reference/proof.json',import.meta.url))),s=JSON.parse(await readFile(new URL('../assets/village-elections/2026-council-mountain/10002.json',import.meta.url))),p=await b.newPage({viewport:{width:1200,height:840}});t.after(()=>p.close());
 await p.goto(base+'#/history/council/2026/'+encodeURIComponent('宜兰县')+'?level=village&villageBallot=mountain');
 await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(()=>HistoryVillages.getData()?.shards?.[0]?.ballot==='mountain');
 const found=await p.evaluate(rows=>{const d=HistoryVillages.getData();return [d.matches.size,d.combined.size,d.geometryByCounty.get('10002')?.exactElectionDayBoundary,rows.map(r=>{const u=d.units.find(x=>x.id===r.id);return [d.matches.get(r.id)?.id,u?.statistics,u?.votes]})]},proof.accepted);
 assert.deepEqual(found,[199,13,false,proof.accepted.map(r=>{const u=s.units.find(x=>x.id===r.id);return [r.code,u.statistics,u.votes]})]);
 for(const row of new Map(proof.accepted.map(r=>[r.town,r])).values()){
  const u=s.units.find(x=>x.id===row.id);await p.selectOption('#villageTownFilter',u.townCode);
  const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));await p.locator('#historyResultDialog').evaluate(x=>x.close());
 }
});

test('Hsinchu #777 Baoshan 0456 whole original two-village return is clickable without allocating member votes',{timeout:90000},async t=>{
 const q=JSON.parse(await readFile(new URL('../reports/research-handoffs/20261230-hsinchu-777-baoshan-whole-group/proof.json',import.meta.url))),u=q.row,p=await b.newPage({viewport:{width:1200,height:840}});t.after(()=>p.close());const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/council/2026/'+encodeURIComponent('新竹县')+'?level=village&villageBallot=mountain');await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(()=>HistoryVillages.getData()?.shards?.[0]?.ballot==='mountain'&&HistoryVillages.getData()?.combined?.size===7);
 const result=await p.evaluate(({id,names})=>{const d=HistoryVillages.getData(),u=d.units.find(x=>x.id===id),g=d.combined.get(id);return [d.units.length,d.matches.size,d.combined.size,d.geometryByCounty.get('10004')?.exactElectionDayBoundary,g?.memberIds,g?.wholeGroupOnly,u?.statistics,u?.votes,d.units.some(x=>x.townOfficial==='寶山鄉'&&names.includes(x.nameOfficial)),d.displayOnly.has(id)]},{id:u.id,names:u.printedVillageLabels});
 assert.deepEqual(result,[186,179,7,false,q.pins.map(x=>x[0]),true,u.statistics,u.votes,false,false]);
 await p.selectOption('#villageTownFilter','10004100');const el=p.locator('#villageMap path[data-unit="'+u.id+'"]');await el.waitFor();assert.equal(await el.getAttribute('data-combined-members'),'2');await el.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));assert.match(await p.locator('#historyResultDialog').innerText(),/合并统计|不拆票/);assert.deepEqual(errors,[]);
});

test('Hsinchu #776 three new original whole groups are clickable without allocating votes to six member villages',{timeout:90000},async t=>{
 const q=JSON.parse(await readFile(new URL('../reports/research-handoffs/20270101-hsinchu-776-three-whole-groups/proof.json',import.meta.url))),p=await b.newPage({viewport:{width:1200,height:840}});t.after(()=>p.close());const errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push(r.url()));
 await p.goto(base+'#/history/council/2026/'+encodeURIComponent('新竹县')+'?level=village&villageBallot=plains');await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(()=>HistoryVillages.getData()?.shards?.[0]?.ballot==='plains'&&HistoryVillages.getData()?.combined?.size===9);
 if(await p.locator('#compactScope[aria-expanded=false]').isVisible())await p.locator('#compactScope').click();
 assert.ok(requests.some(u=>u.includes('2026-council-plains/10004.json?v=20261226-council-rows1-hsinchu776-whole-groups3-v1')));
 const actual=await p.evaluate(rows=>{const d=HistoryVillages.getData();return [d.units.length,d.matches.size,d.combined.size,d.geometryByCounty.get('10004')?.exactElectionDayBoundary,rows.map(r=>{const u=d.units.find(x=>x.id===r.unit.id),m=d.combined.get(r.unit.id);return [m?.memberIds,m?.wholeGroupOnly,u?.votes,u?.statistics,d.displayOnly.has(r.unit.id),d.units.some(x=>x.unitType==='village'&&x.townOfficial===r.unit.townOfficial&&r.unit.printedVillageLabels.includes(x.nameOfficial))]})]},q.rows);
 assert.deepEqual(actual,[177,168,9,false,q.rows.map(r=>[r.referenceMembers.map(x=>x[0]),true,r.unit.votes,r.unit.statistics,false,false])]);
 for(const r of q.rows){const u=r.unit;await p.selectOption('#villageTownFilter',u.townCode);const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();assert.equal(await loc.getAttribute('data-combined-members'),'2');await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));assert.match(await p.locator('#historyResultDialog').innerText(),/合并统计|不拆票/);await p.locator('#historyResultDialog').evaluate(x=>x.close());}assert.deepEqual(errors,[]);
});

test('Hsinchu #777 five admitted source rows display three single villages and two whole groups without split votes',{timeout:90000},async t=>{
 const q=JSON.parse(await readFile(new URL('../reports/research-handoffs/20270101-hsinchu-777-five-scope/proof.json',import.meta.url))),p=await b.newPage({viewport:{width:1200,height:840}});t.after(()=>p.close());const errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push(r.url()));
 await p.goto(base+'#/history/council/2026/'+encodeURIComponent('新竹县')+'?level=village&villageBallot=mountain');await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(()=>HistoryVillages.getData()?.shards?.[0]?.ballot==='mountain'&&HistoryVillages.getData()?.combined?.size===7);
 if(await p.locator('#compactScope[aria-expanded=false]').isVisible())await p.locator('#compactScope').click();
 assert.ok(requests.some(u=>u.includes('2026-council-mountain/10004.json?v=20261230-hsinchu777-baoshan-group-v1-hsinchu777-five-scope-v1')));
 const actual=await p.evaluate(rows=>{const d=HistoryVillages.getData();return [d.units.length,d.matches.size,d.combined.size,d.geometryByCounty.get('10004')?.exactElectionDayBoundary,rows.map(r=>{const u=d.units.find(x=>x.id===r.unit.id),combined=u.unitType==='combined',m=combined?d.combined.get(u.id):d.matches.get(u.id);return [combined?m?.memberIds:[m?.id],combined?m?.wholeGroupOnly:null,u?.votes,u?.statistics,d.displayOnly.has(r.unit.id),combined&&d.units.some(x=>x.unitType==='village'&&x.townOfficial===r.unit.townOfficial&&r.unit.printedVillageLabels.includes(x.nameOfficial))]})]},q.rows);
 assert.deepEqual(actual,[186,179,7,false,q.rows.map(r=>[r.referenceMembers.map(x=>x[0]),r.unit.unitType==='combined'?true:null,r.unit.votes,r.unit.statistics,false,false])]);
 for(const r of q.rows){const u=r.unit;await p.selectOption('#villageTownFilter',u.townCode);const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();if(u.unitType==='combined')assert.equal(await loc.getAttribute('data-combined-members'),'2');await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));if(u.unitType==='combined')assert.match(await p.locator('#historyResultDialog').innerText(),/合并统计|不拆票/);await p.locator('#historyResultDialog').evaluate(x=>x.close());}assert.deepEqual(errors,[]);
});

for(const [co,county,ballot,singles,groups,unitCount,proofPath,token] of [
 ['10007','彰化县','plains',408,31,439,'20270101-changhua-783-fifteen-whole-groups','20270101-changhua783-five-whole-scope-v1'],
 ['10007','彰化县','mountain',425,35,460,'20270101-changhua-783-fifteen-whole-groups','20270101-changhua783-ten-whole-scope-v1'],
 ['10002','宜兰县','mountain',199,13,212,'20270101-yilan-807-three-whole-groups','20270101-yilan807-three-whole-scope-v1']
])test(co+' '+ballot+' exact added original whole scopes, cache and all group dialogs',{timeout:90000},async t=>{
 const q=JSON.parse(await readFile(new URL('../reports/research-handoffs/'+proofPath+'/proof.json',import.meta.url))),rows=co==='10007'?q.rows[ballot]:q.rows,p=await b.newPage({viewport:{width:1200,height:840}});
 t.after(()=>p.close());const errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push(r.url()));
 await p.goto(base+'#/history/council/2026/'+encodeURIComponent(county)+'?level=village&villageBallot='+ballot);
 await p.locator('#villageResultsSection').waitFor();await p.waitForFunction(x=>HistoryVillages.getData()?.shards?.[0]?.ballot===x.ballot&&HistoryVillages.getData()?.combined?.size===x.groups,{ballot,groups});
 if(await p.locator('#compactScope[aria-expanded=false]').isVisible())await p.locator('#compactScope').click();
 assert.ok(requests.some(u=>u.includes('2026-council-'+ballot+'/'+co+'.json?v='+token)));
 const actual=await p.evaluate(({rows,co})=>{const d=HistoryVillages.getData();return [d.units.length,d.matches.size,d.combined.size,d.geometryByCounty.get(co)?.exactElectionDayBoundary,rows.map(r=>{const u=d.units.find(x=>x.id===r.unit.id),m=d.combined.get(r.unit.id);return [m?.memberIds,m?.wholeGroupOnly,u?.votes,u?.statistics,d.displayOnly.has(r.unit.id),d.units.some(x=>x.unitType==='village'&&x.townOfficial===r.unit.townOfficial&&r.unit.printedVillageLabels.includes(x.nameOfficial))]})]},{rows,co});
 assert.deepEqual(actual,[unitCount,singles,groups,false,rows.map(r=>[r.referenceMembers.map(x=>x[0]),true,r.unit.votes,r.unit.statistics,false,false])]);
 for(const r of rows){const u=r.unit;await p.selectOption('#villageTownFilter',u.townCode);const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();assert.equal(await loc.getAttribute('data-combined-members'),String(r.referenceMembers.length));await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));assert.match(await p.locator('#historyResultDialog').innerText(),/合并统计|不拆票/);await p.locator('#historyResultDialog').evaluate(x=>x.close());}assert.deepEqual(errors,[]);
});
