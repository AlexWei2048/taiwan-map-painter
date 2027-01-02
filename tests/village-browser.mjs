import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
import {mkdir,readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
let browser;const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8765/';
before(async()=>{browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{})});await mkdir('artifacts/village-browser',{recursive:true})});after(async()=>browser?.close());
async function page(t,route,viewport){const c=await browser.newContext({viewport:viewport||{width:1440,height:1000}});t.after(()=>c.close());await c.route('https://static.cloudflareinsights.com/**',r=>r.fulfill({body:''}));const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));await p.goto(base+route);await p.locator('#villageResultsSection').waitFor({timeout:30000});if(await p.locator('#compactScope[aria-expanded=false]').isVisible()){assert.equal(await p.locator('#historyControls').isVisible(),false);await p.locator('#compactScope').click()}return p}
const route=(office,year,county='',ballot='regional')=>'#/history/'+office+'/'+year+(county?'/'+encodeURIComponent(county):'')+'?level=village'+(['council','legislative'].includes(office)&&ballot?'&villageBallot='+ballot:'');
test('Village map presentation keeps methodology out of the workspace and export by default',{timeout:120000},async t=>{
 for(const [url,viewport] of [[route('council',2026,'高雄市','all'),{width:1440,height:900}],[route('president',2004,'台北县'),{width:390,height:844}]]){
  const p=await page(t,url,viewport);
  assert.equal(await p.locator('#villageWorkspace > .village-note:visible').count(),0,'No standalone explanatory paragraphs');
  assert.equal(await p.locator('.village-legend > .village-note:visible').count(),0,'No verbose legend notes');
  assert.equal(await p.locator('.village-map-main > .village-note:visible').count(),0,'No verbose map footer');
  assert.match(await p.locator('.village-boundary-badge:visible').first().innerText(),/非投票日法定边界/);
  assert.equal(await p.locator('.village-source-info').evaluate(e=>e.open),false);
  if(url.includes('president'))assert.match(await p.locator('.village-tally-badge').innerText(),/初次开票/);
  assert.ok(await p.locator('#villageWorkspace path[data-unit]').count()>0);
  const download=p.waitForEvent('download');await p.getByRole('button',{name:url.includes('council')?'导出全部票种 SVG':'导出 SVG',exact:true}).click();const file=await download,raw=await readFile(await file.path(),'utf8');
  assert.doesNotMatch(raw,/仅供参考定位，非已核实当届准确边界|离岛移位示意。合并统计单元整组着色|领先数量仅统计地图已匹配地区/);
  assert.match(raw,/非投票日法定边界/);
 }
});
test('Village atlas desktop: geography, results, statistics, zoom, downloads and parent-layer return',{timeout:90000},async t=>{
 const p=await page(t,route('president',2024,'台北市'));await p.locator('#villageMap path[data-unit]').first().waitFor();assert.equal(await p.locator('#villageMap path[data-unit]').count(),456);
 const locked=await p.evaluateHandle(()=>HistoryVillages.getData());
 await p.selectOption('#villageTownFilter','63000010');assert.ok(await p.evaluate(prior=>prior===HistoryVillages.getData(),locked));await p.locator('#villageMap path[data-unit]').first().waitFor();assert.equal(await p.locator('#villageMap path[data-unit]').count(),33);await p.locator('#villageMap path[data-unit]').first().focus();await p.keyboard.press('Enter');if(await p.locator('#historyResultDialog').evaluate(d=>d.open))await p.locator('#closeHistoryResult').click();await p.locator('#villageDetail table').first().waitFor();assert.match(await p.locator('#villageDetail').innerText(),/正式当选/);
 const point=await p.locator('#villageMap path[data-unit]').first().evaluate(path=>{const f=HistoryVillages.getData().matches.get(path.dataset.unit),v=new DOMPoint(...f.labelAnchor).matrixTransform(path.getScreenCTM());return{x:v.x,y:v.y}});await p.mouse.click(point.x,point.y);await p.locator('#historyResultDialog[open]').waitFor();await p.locator('#closeHistoryResult').click();assert.match(await p.locator('#villageDetail').innerText(),/庄敬里/);
 const vb=await p.locator('#villageMap').getAttribute('viewBox');await p.getByRole('button',{name:'＋ 放大',exact:true}).click();assert.notEqual(await p.locator('#villageMap').getAttribute('viewBox'),vb);await p.getByRole('button',{name:'复位',exact:true}).click();assert.equal(await p.locator('#villageMap').getAttribute('viewBox'),vb);
 await p.selectOption('#villageMetric','turnout');assert.match(await p.locator('#villageMap').getAttribute('aria-label'),/参考地图/);
 const svg=p.waitForEvent('download');await p.getByRole('button',{name:'导出 SVG',exact:true}).click();const file=await svg;assert.match(file.suggestedFilename(),/\.svg$/);await file.saveAs('artifacts/village-browser/taipei.svg');
 const csv=p.waitForEvent('download');await p.getByRole('button',{name:'导出当前范围 CSV',exact:true}).click();const csvfile=await csv;await csvfile.saveAs('artifacts/village-browser/taipei.csv');
 await p.click('#villageView-statistics');assert.match(await p.locator('#villageWorkspace').innerText(),/有效村里 33/);await p.screenshot({path:'artifacts/village-browser/desktop-statistics.png',fullPage:true});
 await p.locator('.export-menu summary').click();await p.click('#previewExport');await p.waitForFunction(()=>!document.querySelector('#previewExportSvg').disabled);assert.equal(await p.locator('#previewWinnerTable').isVisible(),false);const native=p.waitForEvent('download');await p.click('#previewExportSvg');const nativeFile=await native;await nativeFile.saveAs('artifacts/village-browser/header-village.svg');await p.click('#closeExportPreview');
 await p.selectOption('#historyScale','town');await p.locator('#regions path[data-region]').first().waitFor();assert.equal(await p.locator('#villageWorkspace').isVisible(),false);assert.ok(await p.locator('#historyScale option[value=village]').count());await p.selectOption('#historyScale','village');await p.locator('#villageResultsSection').waitFor();
});
test('Village sidebar filters and centered candidate results use one active tab',{timeout:90000},async t=>{
 const p=await page(t,route('president',2024,'台北市'));
 const check=async()=>{
  assert.equal(await p.locator('#historyControls #villageFilter').isVisible(),true);
  assert.equal(await p.locator('#historyControls #villageMetric').isVisible(),true);
  assert.equal(await p.locator('#villageWorkspace .village-controls').count(),0);
  const audit=p.locator('#villageCoverageOpen');
  assert.equal(await audit.getAttribute('aria-haspopup'),'dialog');
  assert.equal(await audit.evaluate(e=>getComputedStyle(e).backgroundColor),'rgba(0, 0, 0, 0)');
  assert.equal(await p.locator('#villageResultsSection .village-tabs .active').count(),1);
  assert.equal(await p.locator('#villageView-results').getAttribute('aria-pressed'),'true');
  const cells=await p.locator('.village-grouped-table thead th,.village-grouped-table tbody td').evaluateAll(es=>es.map(e=>[getComputedStyle(e).textAlign,getComputedStyle(e).verticalAlign]));
  assert.ok(cells.length>8);assert.ok(cells.every(([x,y])=>x==='center'&&y==='middle'));
  const bar=await p.locator('.village-grouped-table .map-stat-track').first().evaluate(e=>{const a=e.getBoundingClientRect(),b=e.parentElement.getBoundingClientRect();return Math.abs((a.left+a.right-b.left-b.right)/2)});
  assert.ok(bar<2,'vote share bar is centered');
 };
 await check();
 await p.selectOption('#villageTownFilter','63000010');
 await p.selectOption('#villageMetric','share');assert.equal(await p.locator('#historyControls #villageCandidate').isVisible(),true);
 assert.equal(await p.locator('#villageBasis').count(),0);
 await p.setViewportSize({width:390,height:844});await p.locator('#compactScope').click();await check();assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
 await p.selectOption('#historyScale','town');assert.equal(await p.locator('#villageRangeControls,#villageDisplayControls').count(),0);assert.equal(await p.locator('#historyAdvancedSettings').isVisible(),true);assert.equal(await p.locator('#historyAdvancedSettings summary').count(),0);
});
test('Village offshore combined units remain unsplit, and missing ballots never show a fabricated map',{timeout:90000},async t=>{
 const p=await page(t,route('president',2024,'连江县'));assert.equal(await p.locator('#villageFilter option').filter({hasText:'复兴村、福沃村'}).count(),0);await p.locator('.history-group-name').filter({hasText:'复兴村、福沃村'}).first().click();await p.locator('#villageResultsSection').waitFor();assert.equal(await p.locator('#villageMap path[data-unit]').count(),1);
 assert.equal(await p.locator('#villageMap [data-combined-members="2"]').count(),1);
 assert.match(await p.locator('#villageMap [data-unit]').getAttribute('aria-label'),/复兴村、福沃村.*合并统计，不拆票/);
 assert.match(await p.locator('#villageWorkspace').innerText(),/合并统计单元/);
 await p.click('#villageView-results');assert.equal(await p.locator('#villageResultsSection .village-grouped-table tbody tr:not(.history-district-divider)').count(),3);await p.selectOption('#historyYear','2012');await p.waitForFunction(()=>HistoryVillages.getData()?.d.year===2012);
 const oldYear=await p.evaluate(()=>{const d=HistoryVillages.getData();return [d.units.length,d.matches.size,d.combined.size,d.units.filter(u=>u.unitType==='combined').length,d.units.filter(u=>u.unitType==='combined').every(u=>!d.matches.has(u.id)),d.units.find(u=>u.name==='介寿村')?.votes]});assert.deepEqual(oldYear,[8,1,7,7,true,[['00:000:01:1',79],['00:000:01:2',913],['00:000:01:3',55]]]);assert.equal(await p.locator('#villageMap path[data-unit]').count(),8);assert.equal(await p.locator('#villageMap [data-combined-members]').count(),7);assert.equal(await p.locator('#villageMap path[data-unit="07:002:00:001:0003"][data-combined-members="6"]').count(),1);
 const manifest=JSON.parse(await readFile(new URL('../assets/village-elections/manifest.json',import.meta.url)));
 assert.ok(!manifest.datasets.some(d=>d.office==='legislative'&&d.year===1998&&d.ballot==='plains'),'1998 plains legislative fixture must be a real uncollected village ballot');
 await p.goto(base+route('legislative',1998,'台北市'));await p.waitForFunction(()=>window.HistoryVillages?.getData()?.d.year===1998,null,{timeout:60000});await p.selectOption('#villageBallot','plains');await p.getByText('该年份／选举类别的村里资料尚未收录或核实。',{exact:false}).waitFor();assert.equal(await p.locator('#villageMap').count(),0);assert.equal(await p.locator('#villageWorkspace').getByRole('button',{name:'数据完整度',exact:true}).count(),1);assert.equal(await p.locator('#villageWorkspace > #villageCoverageOpen').isVisible(),true);
});
test('Village observation restores source unit, disconnected historical comparisons and mobile exports',{timeout:90000},async t=>{
 const p=await page(t,route('president',2024,'台北市'),{width:390,height:844});await p.selectOption('#villageTownFilter','63000010');const id=await p.locator('#villageFilter option').nth(1).getAttribute('value');await p.selectOption('#villageFilter',id);await p.click('#villageView-trends');await p.locator('svg[aria-label*=历届政党]').waitFor();assert.equal(await p.locator('#villageResultsSection svg polyline,#villageResultsSection svg path').count(),0);assert.match(await p.locator('#villageWorkspace').innerText(),/待核，不连接/);
 await p.click('#categoryAnalysis');await p.locator('#villageResultsSection').waitFor();assert.equal(await p.locator('#villageFilter').inputValue(),id);assert.ok(await p.locator('#villageWorkspace').isVisible());assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);await p.screenshot({path:'artifacts/village-browser/mobile-observation.png',fullPage:true});
 assert.equal(await p.getByRole('button',{name:'导出 PNG',exact:true}).count(),1);assert.equal(await p.getByRole('button',{name:'导出图表 PNG',exact:true}).count(),1);
 const chartPng=p.waitForEvent('download');await p.getByRole('button',{name:'导出图表 PNG',exact:true}).click();assert.match((await chartPng).suggestedFilename(),/村里历届对比\.png$/);
 await p.click('#villageView-map');const png=p.waitForEvent('download');await p.getByRole('button',{name:'导出 PNG',exact:true}).click();const filename=(await png).suggestedFilename();assert.match(filename,/\.png$/);assert.doesNotMatch(filename,/村里历届对比/);await p.screenshot({path:'artifacts/village-browser/mobile-map.png',fullPage:true});
 const hash=await p.evaluate(()=>location.hash);assert.match(hash,/villageUnit=/);await p.reload();await p.locator('#villageResultsSection').waitFor();assert.equal(await p.locator('#villageFilter').inputValue(),id);
});
test('Village legislative four ballots preserve zero-electorate units and same-party aggregation',{timeout:90000},async t=>{
 const p=await page(t,route('legislative',2024,'台北市'));await p.locator('#villageMap').waitFor();await p.selectOption('#villageBallot','party');await p.waitForFunction(()=>HistoryVillages.getData()?.d.ballot==='party');assert.equal(await p.locator('#villageMap path[data-unit]').count(),456);await p.selectOption('#villageBallot','plains');await p.waitForFunction(()=>HistoryVillages.getData()?.d.ballot==='plains');await p.selectOption('#villageBallot','mountain');await p.waitForFunction(()=>HistoryVillages.getData()?.d.ballot==='mountain');await p.click('#villageView-results');assert.match(await p.locator('#villageWorkspace').innerText(),/全选区正式当选/);await p.screenshot({path:'artifacts/village-browser/legislative.png',fullPage:true});
});
test('Village nationwide loading and selection changes do not leak stale county data',{timeout:90000},async t=>{const p=await page(t,route('president',2024));const n=await p.locator('#villageMap path[data-unit]').count();assert.ok(n>7000);await p.selectOption('#historyCounty','金门县');await p.waitForFunction(()=>HistoryVillages.getData()?.units.every(u=>u.county==='金门县'));assert.match(await p.locator('#villageCoverage').textContent(),/参考地图匹配/);await p.selectOption('#historyCounty','澎湖县');await p.waitForFunction(()=>HistoryVillages.getData()?.units.every(u=>u.county==='澎湖县'));assert.ok(await p.locator('#villageMap path[data-unit]').count()>80)});

test('Village 2022 mayor rerun keeps December polling date, explicit station source and absent codes', {timeout:90000}, async t=>{
 const p=await page(t,route('mayor',2022,'嘉义市'));
 assert.match(await p.locator('#villageCoverage').textContent(),/84 个单村里/);
 const unit=await p.locator('#villageFilter option').nth(1).getAttribute('value');
 await p.selectOption('#historyCounty','');await p.waitForFunction(()=>HistoryVillages.getData()?.shards.length===22);await p.getByRole('searchbox',{name:'搜索村里选项'}).fill('嘉义市');await p.selectOption('#villageFilter',unit);
 await p.locator('#villageMap path[data-unit]').first().focus();await p.keyboard.press('Enter');if(await p.locator('#historyResultDialog').evaluate(d=>d.open))await p.locator('#closeHistoryResult').click();assert.match(await p.locator('#villageDetail').innerText(),/2022-12-18/);assert.match(await p.locator('#villageDetail').innerText(),/原件未列，待核/);assert.match(await p.locator('#villageDetail a').getAttribute('href'),/prof.csv$/);
 const download=p.waitForEvent('download');await p.getByRole('button',{name:'导出当前范围 CSV',exact:true}).click();const d=await download;await d.saveAs('artifacts/village-browser/chiayi-rerun.csv');const text=await readFile('artifacts/village-browser/chiayi-rerun.csv','utf8');assert.match(text,/选举日期/);assert.match(text,/2022-12-18/);assert.doesNotMatch(text,/2022-11-26/);
 await p.screenshot({path:'artifacts/village-browser/chiayi-rerun.png',fullPage:true});
});

test('Village 2026 mayor intake labels partial coverage, original sources, new villages and missing counties', {timeout:90000}, async t=>{
 const p=await page(t,route('mayor',2026,'新北市'));
 assert.match(await p.locator('#villageCoverage').textContent(),/1,039 个单村里/);
 const manifest=JSON.parse(await readFile(new URL('../assets/village-elections/manifest.json',import.meta.url),'utf8'));
 const dataset=manifest.datasets.find(d=>d.id==='2026-mayor-regional');
 const names=dataset.counties.map(c=>c.name);
 const expected=dataset.coverage.expectedCounties;
 assert.equal(expected,22);assert.equal(new Set(names).size,names.length);
 for(const known of ['新北市','苗栗县','云林县','屏东县','澎湖县','宜兰县','花莲县','台东县','金门县','连江县'])assert.ok(names.includes(known),known+' must remain covered');
 assert.equal(dataset.coverage.includedCounties,names.length);
 assert.deepEqual(await p.evaluate(()=>HistoryVillages.getData().d.counties.map(c=>c.name)),names);
 if(names.length<expected){assert.match(await p.locator('#villagePartialCoverage').textContent(),new RegExp(names.length+'/'+expected));assert.match(await p.locator('#villagePartialCoverage').textContent(),/其余县市待核/)}
 else assert.equal(await p.locator('#villagePartialCoverage').count(),0);
 const town=await p.locator('#villageTownFilter option').evaluateAll(os=>os.find(o=>o.textContent==='林口区')?.value);assert.ok(town);await p.selectOption('#villageTownFilter',town);await p.locator('#villageResultsSection').waitFor();
 assert.equal(await p.locator('#villageFilter option').count(),22);
 const unit=await p.locator('#villageFilter option').evaluateAll(os=>os.find(o=>o.textContent==='新林里')?.value);assert.ok(unit);await p.selectOption('#villageFilter',unit);
 await p.locator('#villageMap path[data-unit]').first().focus();await p.keyboard.press('Enter');if(await p.locator('#historyResultDialog').evaluate(d=>d.open))await p.locator('#closeHistoryResult').click();const voteLink=p.locator('#villageDetail a[href="https://web.cec.gov.tw/api/file/42a69eb4-8ea0-45c1-a0d3-46a7738b7747.pdf"]'),codeLink=p.locator('#villageDetail a[href="sources/history-expansion/research/2026-new-taipei-ris-cec-official-code-2070/evidence.json"]');assert.equal(await voteLink.count(),1);assert.equal(await codeLink.count(),1);assert.equal(await voteLink.getAttribute('href'),'https://web.cec.gov.tw/api/file/42a69eb4-8ea0-45c1-a0d3-46a7738b7747.pdf');assert.equal(await codeLink.getAttribute('href'),'sources/history-expansion/research/2026-new-taipei-ris-cec-official-code-2070/evidence.json');assert.match(await p.locator('#villageDetail').innerText(),/选委会当届原始票表/);assert.match(await p.locator('#villageDetail').innerText(),/同期户政官方村里代码（台湾地区选举事务主管机构辖里核对） 65000170018/);
 await p.screenshot({path:'artifacts/village-browser/new-taipei-2026.png',fullPage:true});
 await p.selectOption('#historyCounty','金门县');await p.waitForFunction(()=>HistoryVillages.getData()?.units.length===37);assert.match(await p.locator('#villageCoverage').textContent(),/37 个单村里/);
 const missing=['台北市','台中市','台南市','高雄市','基隆市','桃园市','嘉义市','新竹市','彰化县','新竹县','嘉义县','南投县'].filter(n=>!names.includes(n));
 assert.equal(missing.length,expected-names.length);
 if(missing.length){
  await p.selectOption('#historyCounty',missing[0]);await p.getByText('当前县市：'+missing[0]+'。',{exact:false}).waitFor();assert.equal(await p.locator('#villageMap').count(),0);
  const unavailable=await p.locator('#villageWorkspace').innerText();
  assert.match(unavailable,/2026 县市长（仅/);
  for(const n of names)assert.ok(unavailable.includes(n)||n==='金门县'&&unavailable.includes('金门')||n==='连江县'&&unavailable.includes('马祖'),n+' must be listed as covered');
 }else{
  await p.selectOption('#historyCounty','台北市');await p.waitForFunction(()=>HistoryVillages.getData()?.units.every(u=>u.county==='台北市')&&HistoryVillages.getData()?.units.length>0);await p.locator('#villageMap path[data-unit]').first().waitFor();
 }
});

test('Village atlas scope labels follow county, township and village with linked range choices and sparse leaders', {timeout:90000}, async t=>{
 const p=await page(t,route('president',2024));
 async function check(tier){await p.waitForFunction(tier=>document.querySelector('#villageMap')?.dataset.labelTier===tier,tier);const info=await p.locator('#villageMap').evaluate(g=>({tiers:[...g.querySelectorAll('text[data-label-tier]')].map(t=>t.dataset.labelTier),labels:[...g.querySelectorAll('text[data-label-tier]')].map(t=>({name:t.textContent,box:(()=>{const r=t.getBoundingClientRect();return[r.left,r.top,r.right,r.bottom]})()})),leaders:g.querySelectorAll('[data-village-label-leader]').length}));assert.ok(info.labels.length);assert.ok(info.tiers.every(t=>t===tier));assert.ok(info.leaders<=6);for(let i=0;i<info.labels.length;i++)for(let j=i+1;j<info.labels.length;j++){const a=info.labels[i].box,b=info.labels[j].box;assert.ok(!(a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1]),info.labels[i].name+' overlaps '+info.labels[j].name)}return info}
 const nation=await check('county');assert.match(await p.locator('#villageDetail').innerText(),/点击县市进入乡镇市区范围/);assert.equal(nation.labels.length,22,JSON.stringify(nation.labels.map(l=>l.name)));assert.equal(await p.locator('#historyCounty option[value^="village-town:"]').count(),0);await p.screenshot({path:'artifacts/village-browser/scope-nation.png',fullPage:true});
 await p.selectOption('#historyCounty','台北市');await check('town');assert.match(await p.locator('#villageDetail').innerText(),/点击乡镇市区进入村里范围/);assert.equal(await p.locator('#villageTownFilter option:not([value=""])').count(),12);await p.screenshot({path:'artifacts/village-browser/scope-county.png',fullPage:true});
 await p.locator('#villageMap text[data-scope-id="台北市|信义区"]').click();await check('village');assert.equal(await p.locator('#villageTownFilter').inputValue(),'63000020');assert.equal(await p.locator('#villageMap [data-village-label-leader]').count(),0);await p.screenshot({path:'artifacts/village-browser/scope-town.png',fullPage:true});
 const download=p.waitForEvent('download');await p.getByRole('button',{name:'导出 SVG',exact:true}).click();const exported=await download;await exported.saveAs('artifacts/village-browser/scope-town.svg');const xml=await readFile('artifacts/village-browser/scope-town.svg','utf8');assert.match(xml,/data-label-tier="village"/);assert.doesNotMatch(xml,/data-label-tier="(?:county|town)"/);
 await p.getByRole('button',{name:'＋ 放大',exact:true}).click();await check('village');await p.getByRole('button',{name:'复位',exact:true}).click();await check('village');
 await p.setViewportSize({width:390,height:844});await p.getByRole('button',{name:'复位',exact:true}).click();await check('village');assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);await p.screenshot({path:'artifacts/village-browser/scope-town-mobile.png',fullPage:true});
 await p.locator('#villageReturnParent').click();await check('town');assert.equal(await p.locator('#historyCounty').inputValue(),'台北市');await p.locator('#villageReturnParent').click();await check('county');assert.equal(await p.locator('#historyCounty option[value^="village-town:"]').count(),0);
});

test('Village coverage links the actual date, archived units and separate by-election queue',async t=>{
 const p=await page(t,route('mayor',2026,'金门县'),{width:390,height:844});
 assert.equal(await p.locator('#villageWorkspace').getByRole('button',{name:'数据完整度',exact:true}).count(),1);
 assert.equal(await p.locator('#villageResultsSection #villageCoverageOpen').count(),1);
 await p.click('#villageCoverageOpen');await p.locator('#historyCoverageMatrix tbody button').first().waitFor();
 assert.equal(await p.inputValue('#villageAuditYear'),'2026');
 await p.fill('#coverageCountyFilter','金门');
 assert.deepEqual(await p.locator('#villageAuditDimension option').allTextContents(),['整场概览','县市','乡镇市区','村里']);
 await p.selectOption('#villageAuditDimension','village');
 await p.selectOption('#coverageStatusFilter','partial_verified');
 const cell=p.locator('#historyCoverageMatrix tbody button');
 assert.equal(await cell.count(),1);assert.equal(await cell.innerText(),'部分已核实');assert.match(await cell.getAttribute('title'),/村里 · 部分已核实/);
 await cell.click();
 await p.locator('.audit-integrated > summary').click();
 // Restore the exact earlier missing-code fixture before admitting the newly proved 37 codes.
 const proofPath='sources/history-expansion/research/2026-kinmen-ordinary-ris-cec-official-code-111/evidence.json',proof=JSON.parse(await readFile(proofPath,'utf8')),q=proof.ballots.mayor;
 const raw=await readFile(q.path),live=JSON.parse(raw),fp=b=>({bytes:b.length,sha256:createHash('sha256').update(b).digest('hex'),gitBlob:createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')});
 assert.equal(q.path,'assets/village-elections/2026-mayor-regional/09020.json');assert.deepEqual(fp(raw),q.new);assert.deepEqual([live.units.length,q.acceptedRows.length,q.heldRows.length],[37,37,0]);
 const accepted=new Map(q.acceptedRows.map(r=>[r[0],r]));assert.equal(accepted.size,37);
 const prior={...live,units:live.units.map(u=>{const r=accepted.get(u.id);assert.ok(r);assert.deepEqual([u.id,u.sourceCode,u.sourceCodeStatus,u.stationIds,u.sourceCodeEvidence],[r[0],r[1],'official_ris_election_period_corroborated',r[3],{kind:'official_ris_cec_election_period',proofFile:proofPath,risMonths:['11509','11510','11511'],electionDate:'2026-11-28'}]);assert.match(u.sourceCode,/^09020[0-9]{6}$/);const old={...u,sourceCode:null,sourceCodeStatus:r[2]};delete old.sourceCodeEvidence;return old;})};
 assert.deepEqual(fp(Buffer.from(JSON.stringify(prior,null,q.space)+'\n')),q.prior);
 assert.equal(live.units.reduce((n,u)=>n+u.votes.length,0),259);
 assert.match(await p.locator('.audit-integrated .audit-overview').innerText(),/村里原始记录 · 部分已核实 · 原始单元 37 · 票格 259 · 合并单元 0 · 范围待核 0/);
 assert.match(await p.locator('.audit-integrated .audit-badges').first().innerText(),/投开票所映射 · 部分已核实/);
 await p.fill('#villageAuditSearch','东门里');await p.locator('.audit-unit-list summary').click();
 await p.locator('.audit-unit-list details[open] p').first().waitFor();
 assert.match(await p.innerText('.audit-unit-list'),/0001、0002、0003、0004/);
 await p.selectOption('#historyCoverageNature','by-election');
 await p.fill('#coverageCountyFilter','');
 await p.selectOption('#historyCoverageOffice','township');
 await p.waitForFunction(()=>document.querySelectorAll('#historyCoverageMatrix tbody button').length>0);
 assert.deepEqual(await p.locator('#villageAuditDimension option').allTextContents(),['整场概览','县市','乡镇市区','村里']);
 assert.equal(await p.inputValue('#villageAuditDimension'),'village');
 await p.selectOption('#villageAuditDimension','');
 await p.selectOption('#historyCoverageOffice','provincial-council');
 await p.selectOption('#coverageStatusFilter','');
 await p.waitForFunction(()=>document.querySelectorAll('#historyCoverageMatrix tbody button').length>=2);
 assert.equal(await p.locator('#coverageLayer').count(),0);assert.equal(await p.locator('#villageAuditYear').isVisible(),true);
});
test('Mobile map shortcuts and numeric key stay visible with a small viewport',async t=>{
 const p=await page(t,route('president',2024,'台北市'),{width:390,height:844});
 await p.selectOption('#villageMetric','share');
 await p.locator('.village-legend-card .village-band-scale [data-band]').first().waitFor();
 const tie=p.locator('#villageMap path[data-unit][aria-label*="并列领先"]').first();
 assert.match(await tie.getAttribute('fill'),/^url\(#vote-tie-/);
 assert.match(await tie.getAttribute('aria-label'),/各 [\d,]+ 票.*%/);
 assert.match(await p.innerText('.village-legend-card'),/并列领先/);
 for(const width of [320,390,768]){
  await p.setViewportSize({width,height:844});
  assert.ok(await p.locator('.village-legend-card').isVisible());
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
 }
 await p.setViewportSize({width:390,height:844});
 await p.click('#mobileResultsJump');await p.locator('#villageWorkspace tbody').first().waitFor();
 await p.click('#mobileMapJump');await p.locator('#villageMap [data-decoration="scale-bar"]').waitFor();
 assert.ok((await p.locator('#villageMap').boundingBox()).y<440);
 await p.uncheck('#showLabels');await p.locator('#villageMap text[data-label-tier]').first().waitFor({state:'hidden'});
 assert.ok(await p.locator('#villageMap [data-decoration="north-arrow"]').isVisible());
});

test('Village selected detail clears on election changes and restores a linked unit',{timeout:90000},async t=>{
 const p=await page(t,route('president',2024,'台北市'));
 await p.selectOption('#villageTownFilter','63000010');
 const first=p.locator('#villageMap path[data-unit]').first();
 await first.focus();await p.keyboard.press('Enter');if(await p.locator('#historyResultDialog').evaluate(d=>d.open))await p.locator('#closeHistoryResult').click();
 await p.locator('#villageDetail table').first().waitFor();
 await p.selectOption('#historyYear','2020');
 await p.waitForFunction(()=>HistoryVillages.getData()?.d.year===2020);
 await p.selectOption('#villageTownFilter','63000010');
 const next=p.locator('#villageMap path[data-unit]').first();
 await next.focus();
 assert.equal(await p.locator('#villageDetail').innerText(),await next.getAttribute('aria-label'));
 assert.equal(await p.locator('#villageMap .village-selected').count(),0);
 const unit=await next.getAttribute('data-unit');
 await p.selectOption('#villageFilter',unit);
 assert.equal(await p.evaluate(()=>SiteRouting.parse(location.hash).villageUnit),unit);
 await p.reload();await p.locator('#villageResultsSection').waitFor();
 assert.equal(await p.locator('#villageFilter').inputValue(),unit);
 assert.equal(await p.locator('#villageMap .village-selected').count(),1);
 await p.locator('#villageDetail table').first().waitFor();
});

test('Village detail and result list share election marks, exports identify office and search stays in results',{timeout:90000},async t=>{
 const p=await page(t,route('president',2024,'台北市'));
 await p.selectOption('#villageTownFilter','63000010');
 const item=p.locator('#villageMap path[data-unit]').first();
 await item.focus();await p.keyboard.press('Enter');if(await p.locator('#historyResultDialog').evaluate(d=>d.open))await p.locator('#closeHistoryResult').click();
 await p.locator('#villageDetail img[alt=当选]').waitFor();
 assert.equal(await p.locator('#villageDetail img[alt=当选]').count(),1);
 assert.doesNotMatch(await p.locator('#villageDetail').innerText(),/未当选/);
 await p.click('#villageView-results');
 assert.ok(await p.locator('.village-grouped-table img[alt=当选]').count()>0);
 await p.fill('#villageSearch','不存在的测试村里');await p.locator('#villageSearch').press('Tab');
 await p.getByText('没有符合当前范围或搜索条件的统计单元。').waitFor();
 await p.click('#villageView-map');
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),33);
 const d=p.waitForEvent('download');await p.getByRole('button',{name:'导出 SVG',exact:true}).click();
 assert.match((await d).suggestedFilename(),/台湾地区领导人/);
});

test('Village presidential legends use complete tickets and precise tied village counts',{timeout:90000},async t=>{
 const p=await page(t,route('president',2024,'台北市'));
 for(const metric of ['party','share','votes']){
  await p.selectOption('#villageMetric',metric);
  const legend=await p.locator('.village-legend-card').innerText();
  assert.match(legend,/赖清德 & 萧美琴/);assert.match(legend,/侯友宜 & 赵少康/);
  assert.match(legend,/239 个村里领先/);assert.match(legend,/215 个村里领先/);
  assert.match(legend,/2 个村里并列领先/);assert.doesNotMatch(legend,/\d+\s+单元并列领先/);
  const exported=await p.evaluate(()=>new DOMParser().parseFromString(HistoryVillages.preparedSvg(),'image/svg+xml').documentElement.textContent);
  assert.match(exported,/赖清德 & 萧美琴/);assert.match(exported,/2 个村里并列领先/);
 }
 assert.equal(await p.locator('#villageBasis').count(),0);
 assert.match(await p.locator('#villageCandidate').innerText(),/柯文哲 & 吴欣盈/);
 await p.selectOption('#villageCandidate',await p.locator('#villageCandidate option').evaluateAll(os=>os.find(o=>o.textContent.includes('赖清德')).value));
 const selected=await p.locator('.village-legend-card').innerText();
 assert.match(selected,/456 个村里有数据/);assert.match(selected,/2 个村里并列领先/);
 await p.selectOption('#historyCounty','连江县');
 await p.waitForFunction(()=>HistoryVillages.getData()?.units.every(u=>u.county==='连江县'));
 await p.selectOption('#villageMetric','party');
 assert.match(await p.locator('.village-legend-card').innerText(),/合并统计单元领先/);
});
test('Village map and exported legend use identical shared discrete bands',{timeout:90000},async t=>{
 const p=await page(t,route('president',2024,'台北市'));
 const solid=await p.locator('.village-legend-card').innerText();
 assert.match(solid,/赖清德|侯友宜|柯文哲/);
 assert.match(solid,/村里领先/);
 for(const metric of ['share','votes','turnout','validRate']){
  await p.selectOption('#villageMetric',metric);
  await p.locator('.village-band-scale [data-band]').first().waitFor();
  const result=await p.evaluate(()=>{
   const get=(g,attr)=>[...g.querySelectorAll('['+attr+']')].map(row=>({name:row.getAttribute(attr),bands:[...row.querySelectorAll('rect[data-band]')].map(n=>[n.getAttribute('data-band'),n.getAttribute('fill')])}));
   const ui=get(document,'data-village-band-party');
   const exported=new DOMParser().parseFromString(HistoryVillages.preparedSvg(),'image/svg+xml');
   const output=get(exported,'data-export-band-party');
   const map=[...document.querySelectorAll('#villageMap path[data-village-band]')].filter(n=>!n.getAttribute('fill').startsWith('url(')).map(n=>[n.getAttribute('data-village-band'),n.getAttribute('fill')]);
   const known=new Set(ui.flatMap(g=>g.bands.map(b=>JSON.stringify(b))));
   return {ui,output,allMapBandsKnown:map.length>0&&map.every(b=>known.has(JSON.stringify(b)))};
  });
  assert.ok(result.ui.length);
  if(metric==='share'||metric==='votes'){
   const names=await p.locator('.village-gradient-row strong').allTextContents();
   assert.ok(names.some(name=>/赖清德|侯友宜|柯文哲/.test(name)), 'candidate name is present in gradient legend');
   assert.ok(names.every(name=>/村里领先/.test(name)), 'candidate legend includes unique village-leading counts');
  }
  assert.deepEqual(result.ui,result.output);
  assert.ok(result.allMapBandsKnown);
 }
 await p.setViewportSize({width:320,height:844});
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),320);
 await p.screenshot({path:'artifacts/village-browser/shared-band-legend-mobile.png',fullPage:true});
});

test('Village scope navigation, keyboard map movement and rerendered controls remain accessible',{timeout:90000},async t=>{
 const p=await page(t,route('president',2024,'台北市'));
 assert.equal(await p.locator('#villageReturnAll').count(),0);
 assert.equal(await p.locator('#historyCounty').inputValue(),'台北市');
 await p.selectOption('#villageTownFilter','63000010');
 assert.equal(await p.locator('#villageReturnAll').count(),1);
 const metric=p.locator('#villageMetric');await metric.focus();await metric.selectOption('share');
 assert.equal(await p.evaluate(()=>document.activeElement.id),'villageMetric');
 const g=p.locator('#villageMap'),base=await g.getAttribute('viewBox');
 await g.focus();await p.keyboard.press('ArrowRight');assert.notEqual(await g.getAttribute('viewBox'),base);
 await p.keyboard.press('Home');assert.equal(await g.getAttribute('viewBox'),base);
 await p.keyboard.press('=');assert.notEqual(await g.getAttribute('viewBox'),base);
 await p.keyboard.press('Home');assert.equal(await g.getAttribute('viewBox'),base);
 const item=g.locator('path[data-unit]').first();assert.equal(await item.getAttribute('role'),'button');
 await item.focus();await p.keyboard.press('Enter');if(await p.locator('#historyResultDialog').evaluate(d=>d.open))await p.locator('#closeHistoryResult').click();
 const dot=p.locator('#villageDetail .village-result-party img,#villageDetail .village-party-dot').first();
 assert.ok((await dot.boundingBox()).width>=9);
 const unit=await item.getAttribute('data-unit');
 await p.selectOption('#villageFilter',unit);
 assert.equal(await p.locator('#villageFilter').inputValue(),unit);
 assert.equal(await p.locator('.village-scope-trail,#villageWorkspace > .village-note,#villageMapScopeHint,#villageUnitFilter,.sidebar [data-find-select]').count(),0);
 await p.setViewportSize({width:390,height:844});
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);
 await p.screenshot({path:'artifacts/village-browser/accessible-controls-mobile.png',fullPage:true});
});

// Export labels are independently laid out at the fixed output dimensions.
// Validate all expected names, including every numbered or unplaced fallback.
async function assertExportVillageLabels(p,xml,tier){
 const result=await p.evaluate(({xml,tier})=>{
  const doc=new DOMParser().parseFromString(xml,'image/svg+xml'),graph=doc.querySelector('[data-export-village-map]');
  const index=graph?.dataset.villageIndex?JSON.parse(graph.dataset.villageIndex):[];
  const data=HistoryVillages.getData(),expected=new Map();
  if(tier==='town'){
   for(const u of data.units.filter(u=>data.features.has(u.id)))expected.set(u.county+'|'+u.town,u.town);
  }else{
   for(const path of document.querySelectorAll('#villageMap path[data-unit]')){
    const u=data.units.find(u=>u.id===path.dataset.unit);if(u)expected.set(u.id,u.name);
   }
  }
  const normalize=value=>window.XinhuaWording.normalize(value||'').replace(/\s+/g,'');
  const labels=[...graph?.querySelectorAll('[data-scope-id]')||[]],bad=[];
  for(const [id,name] of expected){
   const label=labels.find(n=>n.dataset.scopeId===id),number=label?.dataset.villageNumber;
   if(number){
    if(!index.some(row=>normalize(row)===normalize(number+' '+name)))bad.push(id+' unmatched export number');
   }else if(label){
    if(normalize(label.textContent)!==normalize(name))bad.push(id+' wrong export name');
   }else if(!index.some(row=>normalize(row)===normalize('未标注：'+name)))bad.push(id+' missing export name');
  }
  return{expected:expected.size,bad,indexCount:index.length,indexVisible:xml.includes('行政区索引'),numbered:labels.filter(n=>n.dataset.villageNumber).length};
 },{xml,tier});
 assert.ok(result.expected>0);assert.deepEqual(result.bad,[]);
 assert.ok(result.indexCount>=result.numbered);
 if(result.indexCount)assert.equal(result.indexVisible,true);
}
test('Village boundary appearance and complete township label or index coverage in Kaohsiung',{timeout:90000},async t=>{
 const p=await page(t,route('president',2024,'高雄市'));
 await p.waitForFunction(()=>document.querySelector('#villageMap')?.dataset.labelTier==='town');
 assert.ok(await p.locator('#mapAdvancedAppearance').isVisible());assert.ok(await p.locator('#villageBoundarySettings').isVisible());
 const coverage=()=>p.evaluate(()=>{const d=HistoryVillages.getData(),towns=new Set(d.units.filter(u=>d.features.has(u.id)).map(u=>u.county+'|'+u.town)),shown=new Set([...document.querySelectorAll('#villageMap [data-scope-id]')].map(n=>n.dataset.scopeId));for(const n of document.querySelectorAll('[data-village-index-town]')){const u=d.units.find(u=>u.townCode===n.dataset.villageIndexTown);if(u)shown.add(u.county+'|'+u.town)}return [...towns].filter(t=>!shown.has(t))});
 assert.deepEqual(await coverage(),[]);
 await p.locator('#villageBoundaryColor').evaluate(n=>{n.value='#345678';n.dispatchEvent(new Event('input',{bubbles:true}))});
 await p.locator('#villageBoundaryWidth').evaluate(n=>{n.value='1';n.dispatchEvent(new Event('input',{bubbles:true}))});
 assert.equal(await p.locator('#villageMap path[data-unit]').first().getAttribute('stroke'),'#345678');
 assert.equal(await p.locator('#villageMap path[data-unit]').first().getAttribute('stroke-width'),'1');
 await p.locator('#showVillageBoundaries').uncheck();assert.equal(await p.locator('#villageMap path[data-unit]').first().getAttribute('stroke-width'),'0');
 await p.locator('#showVillageBoundaries').check();assert.equal(await p.locator('#villageMap path[data-unit]').first().getAttribute('stroke-width'),'1');
 const townOutline=p.locator('#villageMap path[data-village-boundary-tier="town"]').first();assert.ok(await townOutline.count());
 await p.locator('#showTownBoundaries').uncheck();assert.equal(await townOutline.getAttribute('stroke-width'),'0');assert.equal(await p.locator('#villageMap path[data-unit]').first().getAttribute('stroke-width'),'1');
 await p.locator('#showTownBoundaries').check();assert.notEqual(await townOutline.getAttribute('stroke-width'),'0');
 const xml=await p.evaluate(()=>HistoryVillages.preparedSvg());
 assert.match(xml,/stroke="#345678"/);
 await assertExportVillageLabels(p,xml,'town');
 await p.locator('#villageBoundaryWidth').evaluate(n=>{n.value='0';n.dispatchEvent(new Event('input',{bubbles:true}))});
 assert.equal(await p.locator('#villageMap path[data-unit]').first().getAttribute('stroke-width'),'0');assert.equal(await p.locator('#villageBoundaryColor').inputValue(),'#345678');
 await p.setViewportSize({width:390,height:844});
 await p.waitForFunction(()=>document.querySelector('#villageMap').getBoundingClientRect().width<390);
 assert.deepEqual(await coverage(),[]);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);
});
test('Village administrative index is docked in the information rail and starts from one in each map',{timeout:90000},async t=>{
 const p=await page(t,route('president',2024,'高雄市'));
 const check=async()=>{const result=await p.evaluate(()=>{const index=document.querySelector('.village-admin-index'),numbers=[...document.querySelectorAll('#villageMap [data-village-number]')].map(n=>Number(n.dataset.villageNumber)).sort((a,b)=>a-b),rows=[...index.querySelectorAll('.village-index-entry strong')].map(n=>n.textContent).filter(n=>n!=='—').map(Number);return {docked:!!index.closest('.village-map-rail'),numbers,rows}});assert.equal(result.docked,true);assert.deepEqual(result.numbers,result.numbers.map((_,i)=>i+1));assert.deepEqual(result.rows,result.numbers);return result.numbers.length};
 await p.waitForFunction(()=>document.querySelector('#villageMap')?.dataset.labelTier==='town');
 await check();
 const code=await p.evaluate(()=>HistoryVillages.getData().units.find(u=>u.town==='三民区').townCode);
 await p.selectOption('#villageTownFilter',code);
 await p.waitForFunction(()=>document.querySelector('#villageMap')?.dataset.labelTier==='village');
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),86);
 assert.ok(await check()>0);
 assert.equal(await p.locator('.village-admin-index').isVisible(),true);
 const bounds=await p.evaluate(()=>{const a=document.querySelector('.village-admin-index').getBoundingClientRect(),m=document.querySelector('#villageMap').getBoundingClientRect();return {index:a.left,map:m.right}});
 assert.ok(bounds.index>=bounds.map-2);
 await p.setViewportSize({width:390,height:844});
 await p.waitForFunction(()=>document.querySelector('#villageMap').getBoundingClientRect().width<390);
 await check();
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);
});
test('Township result dialog opens village vote distribution for the same election and exact town',{timeout:90000},async t=>{
 const p=await page(t,route('president',2024,'高雄市'));
 await p.selectOption('#historyScale','town');
 await p.waitForFunction(()=>!History2022View.villageActive()&&state.level==='towns'&&document.querySelector('#regions path[data-region]'));
 const id=await p.evaluate(()=>String(currentItems().find(f=>f.county==='高雄市'&&f.name==='旗津区').id));
 await p.locator('#regions path[data-region="'+id+'"]').focus();
 await p.keyboard.press('Enter');
 await p.locator('#historyResultDialog[open]').waitFor();
 assert.match(await p.locator('#historyDialogTitle').textContent(),/旗津区/);
 assert.equal(await p.locator('#historyDialogDrilldown').textContent(),'查看村里得票分布');
 await p.locator('#historyDialogDrilldown').click();
 await p.waitForFunction(()=>History2022View.villageActive()&&HistoryVillages.getData()?.d.year===2024&&HistoryVillages.getState().town&&document.querySelector('#villageMap path[data-unit]'));
 assert.equal(await p.locator('#historyScale').inputValue(),'village');
 assert.equal(await p.locator('#historyCounty').inputValue(),'高雄市');
 assert.equal(await p.locator('#historyYear').inputValue(),'2024');
 assert.equal(await p.locator('#historyOffice').inputValue(),'president');
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),13);
 assert.match(await p.locator('#villageTownFilter option:checked').textContent(),/旗津区/);
 assert.equal(await p.locator('#historyResultDialog').evaluate(d=>d.open),false);
 const resolved=await p.evaluate(()=>HistoryVillages.resolveTownScope({office:'legislative',year:2024,ballot:'regional',county:'南投县',town:'埔里镇',district:'第1选区'}));
 assert.equal(resolved.villageTown,'10008020');assert.equal(resolved.villageDistrict,'01');assert.equal(resolved.villageBallot,'regional');
 const council=await p.evaluate(()=>HistoryVillages.resolveTownScope({office:'council',year:2022,ballot:'regional',county:'高雄市',town:'旗津区'}));
 assert.deepEqual(council,{villageTown:'64000100',villageDistrict:'',villageBallot:'regional'});
 assert.equal(await p.evaluate(()=>HistoryVillages.resolveTownScope({office:'council',year:2022,ballot:'regional',county:'高雄市',town:'非有效行政区'})),null);
});
test('Village index and map highlight the same geographic scope and open the same result',{timeout:90000},async t=>{
 const p=await page(t,route('president',2024,'高雄市'));
 const code=await p.evaluate(()=>HistoryVillages.getData().units.find(u=>u.town==='三民区').townCode);
 await p.selectOption('#villageTownFilter',code);
 await p.waitForFunction(()=>document.querySelector('#villageMap')?.dataset.labelTier==='village'&&document.querySelector('.village-index-entry'));
 const row=p.locator('.village-index-entry').first(),key=await row.getAttribute('data-village-index-key'),name=await row.locator('span').textContent(),path=p.locator('#villageMap path[data-unit="'+key+'"]');
 const fill=await path.getAttribute('fill'),count=await p.locator('#villageMap path[data-unit]').count();
 await row.hover();assert.ok(await path.evaluate(n=>n.classList.contains('village-region-highlighted')));
 await p.locator('#villageMap').hover({position:{x:4,y:4}});
 await path.dispatchEvent('pointerenter');assert.ok(await row.evaluate(n=>n.classList.contains('village-region-highlighted')));
 await path.dispatchEvent('pointerleave');assert.equal(await row.evaluate(n=>n.classList.contains('village-region-highlighted')),false);
 await row.focus();assert.ok(await path.evaluate(n=>n.classList.contains('village-region-highlighted')));
 assert.equal(await path.getAttribute('fill'),fill);
 assert.doesNotMatch(await p.evaluate(()=>HistoryVillages.preparedSvg()),/village-region-highlighted/);
 await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();
 assert.ok((await p.locator('#historyDialogTitle').textContent()).includes(name));
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),count);
 assert.equal(await p.locator('#villageTownFilter').inputValue(),code);
 await p.locator('#closeHistoryResult').click();
 await p.selectOption('#villageTownFilter','');
 await p.waitForFunction(()=>document.querySelector('#villageMap')?.dataset.labelTier==='town'&&document.querySelector('.village-index-entry'));
 const townRow=p.locator('.village-index-entry').first(),townKey=await townRow.getAttribute('data-village-index-key'),townCode=await townRow.getAttribute('data-village-index-town'),townPaths=p.locator('#villageMap path[data-village-region-key="'+townKey+'"]');
 await townRow.hover();assert.ok(await townPaths.count()>0);assert.ok(await townPaths.evaluateAll(ns=>ns.every(n=>n.classList.contains('village-region-highlighted'))));
 await townRow.click();await p.waitForFunction(code=>document.querySelector('#villageTownFilter')?.value===code,townCode);
});
test('Cijin township view identifies every mapped village by name or index',{timeout:90000},async t=>{
 const p=await page(t,route('president',2024,'高雄市'));
 const code=await p.evaluate(()=>HistoryVillages.getData().units.find(u=>u.town==='旗津区').townCode);
 await p.selectOption('#villageTownFilter',code);
 await p.waitForFunction(()=>document.querySelector('#villageMap')?.dataset.labelTier==='village');
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),13);
 const check=()=>p.evaluate(()=>{const expected=[...document.querySelectorAll('#villageMap path[data-unit]')].map(n=>n.dataset.unit),shown=new Set([...document.querySelectorAll('#villageMap [data-scope-id]')].map(n=>n.dataset.scopeId));for(const n of document.querySelectorAll('[data-village-index-key]'))shown.add(n.dataset.villageIndexKey);return expected.filter(id=>!shown.has(id))});
 assert.deepEqual(await check(),[]);
 assert.ok(await p.locator('#mapAdvancedAppearance').isVisible());assert.ok(await p.locator('#villageBoundarySettings').isVisible());
 const legend=await p.locator('.village-legend-card').innerText();
 assert.match(legend,/赖清德|侯友宜/);assert.match(legend,/村里领先/);
 await assertExportVillageLabels(p,await p.evaluate(()=>HistoryVillages.preparedSvg()),'village');
 await p.setViewportSize({width:390,height:844});
 await p.waitForFunction(()=>document.querySelector('#villageMap').getBoundingClientRect().width<390);
 assert.deepEqual(await check(),[]);
});
test('Village historical snapshot is selected by actual polling date and used for map and export',{timeout:90000},async t=>{
 const p=await page(t,route('president',2024,'高雄市'));
 await p.locator('.village-source-info summary').click();
 assert.match(await p.locator('#villageBoundaryVersion').textContent(),/历史参考边界 2023-09-28/);
 assert.match(await p.locator('#villageBoundaryVersion').textContent(),/美浓区、那玛夏区/);
 const prior=await p.evaluate(()=>{const d=HistoryVillages.getData(),u=d.units.find(u=>u.town==='盐埕区'&&u.name==='慈爱里');return {date:d.geometryByCounty.get('64000').date,unit:u.id,feature:d.matches.get(u.id)?.id,path:d.matches.get(u.id)?.d}});
 assert.equal(prior.date,'2023-09-28');assert.equal(prior.feature,'64000010002');
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),890);
 const path=JSON.parse(await readFile('assets/village-history/2023-09-28/64000.json','utf8')).find(f=>f.id===prior.feature).d;
 assert.equal(prior.path,path);assert.equal(await p.locator('#villageMap path[data-unit="'+prior.unit+'"]').getAttribute('d'),path);
 assert.match(await p.evaluate(()=>HistoryVillages.preparedSvg()),/历史参考边界 2023-09-28/);
 const csv=p.waitForEvent('download');await p.getByRole('button',{name:'导出当前范围 CSV',exact:true}).click();
 const file=await csv;await file.saveAs('artifacts/village-browser/kaohsiung-historical.csv');
 assert.match(await readFile('artifacts/village-browser/kaohsiung-historical.csv','utf8'),/历史参考边界 2023-09-28/);
 await p.screenshot({path:'artifacts/village-browser/kaohsiung-2024-historical.png',fullPage:true});
 await p.selectOption('#historyYear','2020');await p.waitForFunction(()=>HistoryVillages.getData()?.d.year===2020);
 assert.match(await p.locator('#villageBoundaryVersion').textContent(),/历史参考边界 2019-11-21/);
});

test('Village map stays above default candidate results and drills county then town then opens shared result dialog',{timeout:90000},async t=>{
 const p=await page(t,route('president',2024));
 assert.equal(await p.locator('#villageView-results').getAttribute('aria-pressed'),'true');
 assert.ok(await p.locator('#villageMap').isVisible());assert.ok(await p.locator('.village-grouped-table').isVisible());
 assert.ok((await p.locator('#villageResultsSection').boundingBox()).y>(await p.locator('#villageMap').boundingBox()).y);
 const insets=await p.locator('#villageMap [data-inset-county]').evaluateAll(n=>n.map(x=>x.getAttribute('data-inset-county')));assert.ok(['澎湖县','金门县','连江县'].every(c=>insets.includes(c)));
 const id=await p.evaluate(()=>HistoryVillages.getData().units.find(u=>u.county==='台北市'&&u.townCode==='63000010').id);
 await p.locator('#villageMap path[data-unit="'+id+'"]').evaluate(n=>n.dispatchEvent(new MouseEvent('click',{bubbles:true})));await p.waitForFunction(()=>HistoryVillages.getData()?.units.every(u=>u.county==='台北市'));
 assert.equal(await p.locator('#historyResultDialog').evaluate(d=>d.open),false);
 await p.locator('#villageMap path[data-unit="'+id+'"]').evaluate(n=>n.dispatchEvent(new MouseEvent('click',{bubbles:true})));await p.waitForFunction(()=>HistoryVillages.getState().town==='63000010');
 assert.equal(await p.locator('#historyResultDialog').evaluate(d=>d.open),false);
 await p.locator('#villageMap path[data-unit="'+id+'"]').evaluate(n=>n.dispatchEvent(new MouseEvent('click',{bubbles:true})));await p.locator('#historyResultDialog[open]').waitFor();
 assert.match(await p.locator('#historyDialogTitle').innerText(),/台北市/);assert.equal(await p.locator('#historyDialogRows tr').count(),3);
 await p.locator('#closeHistoryResult').click();await p.click('#villageView-statistics');assert.ok(await p.locator('#villageMap').isVisible());await p.click('#villageView-results');assert.ok(await p.locator('.village-grouped-table').isVisible());
});

test('Village offshore geometry retains canvas coordinates and titles stay centered inside frames on mobile and export',{timeout:90000},async t=>{
 const p=await page(t,route('president',2024));
 const map=p.locator('#villageMap');
 for(const width of [1920,390]){
  await p.setViewportSize({width,height:910});
  await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  const boxes=await map.evaluate(g=>[...g.querySelectorAll('[data-inset-county]')].map(f=>{
   const c=f.dataset.insetCounty,b=f.getBoundingClientRect(),label=g.querySelector('[data-scope-id="'+c+'"]').getBoundingClientRect();
   const shapes=[...g.querySelectorAll('path[data-island="'+c+'"]')],rs=shapes.map(p=>p.getBoundingClientRect());
   const left=Math.min(...rs.map(r=>r.left)),right=Math.max(...rs.map(r=>r.right)),bottom=Math.max(...rs.map(r=>r.bottom));
   return {c,viewport:window.innerWidth,geometryInside:left>b.left&&right<b.right&&rs.every(r=>r.top>b.top),titleInside:label.left>b.left&&label.right<b.right&&label.top>bottom&&label.bottom<b.bottom,inside:left>b.left&&right<b.right&&rs.every(r=>r.top>b.top)&&label.left>b.left&&label.right<b.right&&label.top>bottom&&label.bottom<b.bottom,frame:[b.left,b.top,b.right,b.bottom],titleBounds:[label.left,label.top,label.right,label.bottom],shapeBounds:[left,Math.min(...rs.map(r=>r.top)),right,bottom],
    labelCentered:Math.abs(label.left+label.right-b.left-b.right)<2,
    sourceCoordinates:shapes.every(p=>p.getAttribute('d')===HistoryVillages.getData().features.get(p.dataset.unit)?.d&&!p.hasAttribute('transform')),
    canvasFrame:(()=>{const canonical=typeof insetDefinitions==='function'?insetDefinitions().find(q=>q.county===c):null;if(!canonical)return false;const q=f.getBBox(),[l,t,r,bt]=canonical.box;return q.x<=l+0.01&&q.y<=t+0.01&&q.x+q.width>=r-0.01&&q.y+q.height>=bt-0.01})(),
    n:shapes.length,groups:shapes.filter(s=>s.dataset.combinedMembers).length,fills:shapes.map(s=>s.getAttribute('fill'))};
  }));
  assert.equal(boxes.length,3);
  for(const x of boxes)assert.ok(x.inside&&x.labelCentered&&x.sourceCoordinates&&x.canvasFrame,JSON.stringify(x));
  const m=boxes.find(x=>x.c==='连江县');
  assert.equal(m.n,9);assert.equal(m.groups,8);assert.equal(new Set(m.fills).size,1);assert.equal(m.fills[0],await p.evaluate(()=>predictionParty('中国国民党').color));
  await map.screenshot({path:'artifacts/village-browser/insets-'+width+'.png'});
 }
 const download=p.waitForEvent('download');await p.getByRole('button',{name:'导出 SVG',exact:true}).click();
 const file=await download;const raw=await readFile(await file.path(),'utf8');
 assert.equal((raw.match(/data-island="连江县"/g)||[]).length,9);
 assert.equal((raw.match(/data-inset-county=/g)||[]).length,3);
 assert.ok(await p.evaluate(raw=>{const doc=new DOMParser().parseFromString(raw,'image/svg+xml');const paths=[...doc.querySelectorAll('path[data-island]')];return paths.length>0&&paths.every(x=>!x.hasAttribute('transform')&&x.getAttribute('d')===HistoryVillages.getData().features.get(x.dataset.unit)?.d)},raw),'Export must preserve the same unshifted village geometry');
 assert.match(raw,/整组合报/);
 await map.locator('[data-scope-id="连江县"]').click();await p.waitForFunction(()=>document.querySelector('#villageMap')?.dataset.labelTier==='town');
 assert.equal(await map.locator('[data-label-tier=town]').count(),4);
});
test('Village coverage uses one shared matrix with core findings, town checks and separate ballot evidence',{timeout:90000},async t=>{
 const p=await page(t,route('president',2024,'连江县'));await p.click('#villageCoverageOpen');
 const matrix=p.locator('#historyCoverageMatrix'),detail=p.locator('#historyCoverageDetail');
 await matrix.locator('button').first().waitFor();
 assert.equal(await p.locator('#coverageLayer').count(),0);
 assert.equal(await p.locator('#historyCoverageDialog table.coverage-matrix').count(),1);
 await p.selectOption('#villageAuditYear','');
 assert.equal(await matrix.locator('thead th').count(),9);
 await p.fill('#coverageCountyFilter','马祖');
 assert.equal(await matrix.locator('tbody tr').count(),1);
 await matrix.locator('button').last().click();
 await detail.locator('.audit-integrated > summary').click();
 await p.locator('#villageAuditSearch').waitFor();
 const text=await detail.innerText();
 assert.match(text,/单村里参考匹配 1，整组显示 8，已核当届边界 0/);
 assert.match(text,/分乡镇市区候选人得票明细/);
 assert.match(text,/数据收录完整度/);
 await p.selectOption('#historyCoverageOffice','legislative');
 await matrix.locator('button').first().waitFor({timeout:60000});await p.selectOption('#villageAuditYear','2024');
 await matrix.locator('button').first().click();
 assert.deepEqual(await p.locator('#villageAuditDimension option').allTextContents(),['整场概览','县市','选区','乡镇市区','村里']);
 await detail.locator('.audit-integrated > summary').click();
 const choices=detail.locator('.audit-choices select');
 assert.equal(await choices.locator('option[value^="2024-legislative-"]').count(),4);
 await choices.selectOption('2024-legislative-party:09007');
 await p.locator('#villageAuditSearch').waitFor();
 assert.match(await detail.locator('.audit-integrated h5').innerText(),/不分区政党票/);
});

test('Linked village filters support nationwide shortcuts and clearing each level',{timeout:90000},async t=>{
 const p=await page(t,route('president',2024));
 const values=()=>p.evaluate(()=>['historyCounty','villageTownFilter','villageFilter'].map(id=>document.getElementById(id).value));
 assert.deepEqual(await values(),['','','']);
 assert.deepEqual(await p.locator('#historyCounty option:checked,#villageRangeControls option:checked').allTextContents(),['所有县市','所有乡镇市区','所有村里']);
 assert.equal(await p.locator('#historyTownFocusBox').isVisible(),false);
 const u=await p.evaluate(()=>HistoryVillages.getData().units.find(u=>u.county==='台北市'&&u.town==='信义区'));
 await p.getByRole('searchbox',{name:'搜索村里选项'}).fill('台北市信义区');
 await p.selectOption('#villageFilter',u.id);
 await p.locator('#villageFilter').waitFor();
 assert.deepEqual(await values(),[u.county,u.townCode,u.id]);
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),1);
 await p.selectOption('#villageFilter','');
 assert.deepEqual(await values(),[u.county,u.townCode,'']);
 await p.selectOption('#villageTownFilter','');
 assert.deepEqual(await values(),[u.county,'','']);
 await p.selectOption('#historyCounty','');
 await p.selectOption('#villageTownFilter',u.townCode);
 await p.locator('#villageFilter').waitFor();
 assert.deepEqual(await values(),[u.county,u.townCode,'']);
 await p.click('#historyResetFilters');
 await p.waitForFunction(()=>window.HistoryVillages.getData()?.shards.length===22);
 assert.deepEqual(await values(),['','','']);
});

test('Village 2026 general returns use distinct contests and never substitute regional votes for missing council ballots', {timeout:90000}, async t=>{
 const p=await page(t,route('council',2026,'苗栗县'));
 const manifest=JSON.parse(await readFile(new URL('../assets/village-elections/manifest.json',import.meta.url),'utf8'));
 const regional=manifest.datasets.find(d=>d.id==='2026-council-regional');
 const names=regional.counties.map(c=>c.name);
 assert.equal(new Set(names).size,names.length);assert.equal(regional.coverage.expectedCounties,22);assert.equal(regional.coverage.includedCounties,names.length);
 for(const known of ['新北市','苗栗县','云林县','屏东县','澎湖县','宜兰县','花莲县','台东县','金门县','连江县'])assert.ok(names.includes(known),known+' must remain covered');
 assert.deepEqual(await p.evaluate(()=>HistoryVillages.getData().d.counties.map(c=>c.name)),names);
 if(names.length<22){assert.match(await p.locator('#villagePartialCoverage').textContent(),new RegExp(names.length+'/22'));assert.match(await p.locator('#villagePartialCoverage').textContent(),/其余县市待核/)}
 else assert.equal(await p.locator('#villagePartialCoverage').count(),0);
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),277);
 assert.equal(await p.locator('#villageDistrictFilter option').count(),7);
 await p.selectOption('#villageDistrictFilter','01');
 assert.ok(await p.locator('#villageMap path[data-unit]').count()<277);
 for(const [value,singles,merged,partial] of [['plains',226,21,6],['mountain',216,18,23]]){
  await p.selectOption('#villageBallot',value);
  await p.waitForFunction(b=>window.HistoryVillages.getData()?.d.ballot===b,value);
  assert.deepEqual(await p.evaluate(()=>{
   const {units,features}=HistoryVillages.getData();
   return [...['village','combined','unresolved'].map(k=>units.filter(u=>u.unitType===k).length),
    units.some(u=>u.unitType==='unresolved'&&features.has(u.id))];
  }),[singles,merged,partial,false]);
  assert.deepEqual(await p.evaluate(()=>{
   const d=HistoryVillages.getData(),added=d.units.filter(u=>u.sourceId==='833-direct-zero-20261223');
   return [added.length,added.filter(u=>d.features.has(u.id)).length,added.every(u=>Object.values(u.statistics).every(v=>v===0)&&u.votes.every(v=>v[1]===0))];
  }),value==='plains'?[41,41,true]:[46,46,true]);
  assert.deepEqual(await p.evaluate(()=>{const d=HistoryVillages.getData(),rows=d.units.filter(u=>u.verifiedScopeAlias);return [rows.length,rows.filter(u=>d.matches.has(u.id)).length]}),value==='plains'?[1,1]:[2,2]);
 }
 // Pingtung now has independently verified, partial returns for both ballots.
 const pt=await page(t,route('council',2026,'屏东县'));
 for(const [value,units,matched,groups,valid,contests] of [
  ['plains',247,222,24,1118,['08']],['mountain',303,293,9,27273,['09','10','11','12','13','14','15','16']]
 ]){
  await pt.selectOption('#villageBallot',value);
  await pt.waitForFunction(([b,n,g])=>HistoryVillages.getData()?.d.ballot===b&&HistoryVillages.getData().matches.size===n&&HistoryVillages.getData().combined.size===g&&document.querySelectorAll('#villageMap path[data-unit]').length===n+g,[value,matched,groups]);
  const data=await pt.evaluate(()=>{
   const d=HistoryVillages.getData(),s=d.shards[0],g=d.geometryByCounty.get('10013');
   return {units:d.units.length,matches:d.matches.size,combined:d.combined.size,valid:d.units.reduce((n,u)=>n+u.statistics.valid_votes,0),
    contests:[...new Set(d.units.map(u=>u.districtCode))].sort(),partial:s.coverage.status,
    reference:g.status,legal:g.exactElectionDayBoundary,
    distinct:d.units.every(u=>['village','combined'].includes(u.unitType)&&u.votes.every(([id])=>id.startsWith('council:10013:'+u.districtCode+':')))&&(d.units.filter(u=>u.unitType==='combined').every(u=>d.combined.has(u.id)&&!d.matches.has(u.id)))};
  });
  assert.deepEqual(data,{units,matches:matched,combined:groups,valid,contests,partial:'partial',reference:'current_reference',legal:false,distinct:true});
  assert.match(await pt.locator('#villagePingtung681Scope').textContent(),/223个单村里及24组合报.*294个单村里及9组合报.*不拆票/);
 }
 // Penghu has no included minority-ballot council returns; never substitute its regional results.
 const missing=await page(t,route('council',2026,'澎湖县'));
 for(const value of ['plains','mountain']){
  assert.ok(!manifest.datasets.find(d=>d.id==='2026-council-'+value).counties.some(c=>c.name==='澎湖县'));
  await missing.selectOption('#villageBallot',value);
  await missing.getByText('该年份／选举类别的村里资料尚未收录或核实。',{exact:false}).waitFor();
  assert.equal(await missing.locator('#villageMap').count(),0);
 }
 await p.selectOption('#villageBallot','regional');
 await p.locator('#villageMap').waitFor();
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),277);
 const q=await page(t,route('township',2026,'连江县'),{width:390,height:844});
 const township=manifest.datasets.find(d=>d.id==='2026-township-regional');
 const townCounties=township.counties.map(c=>c.name);
 assert.equal(new Set(townCounties).size,townCounties.length);
 assert.equal(township.coverage.expectedCounties,13);
 assert.equal(township.coverage.includedCounties,townCounties.length);
 assert.deepEqual(await q.evaluate(()=>HistoryVillages.getData().d.counties.map(c=>c.name)),townCounties);
 if(townCounties.length<13){
  assert.match(await q.locator('#villagePartialCoverage').textContent(),new RegExp(townCounties.length+'/13'));
  assert.match(await q.locator('#villagePartialCoverage').textContent(),/其余县市待核/);
 }else assert.equal(await q.locator('#villagePartialCoverage').count(),0);
 assert.match(await q.locator('#villageCoverage').textContent(),/4 个单村里 · 7 个合并统计单元/);
 assert.equal(await q.locator('#villageMap path[data-unit]').count(),11);
});

test('Village 2026 New Taipei separates regional, plains and mountain reporting scopes',{timeout:90000},async t=>{
 const p=await page(t,route('council',2026,'新北市'));
 for(const [value,label,singles,merged,partial,matched] of [
  ['plains','平地少数民族',975,27,48,975],['mountain','山地少数民族',940,45,86,940],['regional','区域',1039,0,0,1039]
 ]){
  await p.selectOption('#villageBallot',value);
  await p.waitForFunction(b=>window.HistoryVillages.getData()?.d.ballot===b,value);
  const coverage=await p.evaluate(()=>{const d=HistoryVillages.getData().d;return {status:d.coverage.status,included:d.coverage.includedCounties,expected:d.coverage.expectedCounties,count:d.counties.length}});
  assert.equal(coverage.included,coverage.count);
  if(coverage.included<coverage.expected){
   assert.equal(coverage.status,'partial');
   assert.match(await p.locator('#villagePartialCoverage').textContent(),new RegExp(label));
   assert.match(await p.locator('#villagePartialCoverage').textContent(),new RegExp(coverage.included+'/'+coverage.expected));
  }else{
   assert.equal(coverage.included,coverage.expected);
   if(value==='regional'){
    assert.equal(coverage.status,'complete');
    assert.equal(await p.locator('#villagePartialCoverage').count(),0);
   }else{
    // All applicable counties are present, but individual reporting groups remain partial.
    assert.equal(coverage.status,'partial');
    const notice=await p.locator('#villagePartialCoverage').textContent();
    assert.match(notice,new RegExp(coverage.included+'/'+coverage.expected));
    assert.match(notice,/部分合报、历史边界或个别字段仍待核/);
    assert.doesNotMatch(notice,/其余县市待核/);
   }
  }
  assert.deepEqual(await p.evaluate(()=>{
   const {units,matches,features}=HistoryVillages.getData();
   return [...['village','combined','unresolved'].map(k=>units.filter(u=>u.unitType===k).length),
    matches.size,units.some(u=>u.unitType==='unresolved'&&features.has(u.id))];
  }),[singles,merged,partial,matched,false]);
 }
});

test('Village 2026 administrative warning follows the split township only', {timeout:90000},async t=>{
 const p=await page(t,route('mayor',2026,'宜兰县'));
 for(const town of ['员山乡','三星乡']){
  const id=await p.evaluate(town=>HistoryVillages.getData().units.find(u=>u.name==='员山村'&&u.town===town).id,town);
  await p.getByRole('searchbox',{name:'搜索村里选项'}).fill(town+'员山村');await p.selectOption('#villageFilter',id);
  await p.locator('#villageDetail table').first().waitFor();
  assert.equal((await p.locator('#villageDetail').innerText()).includes('2026-03-01 区划调整'),town==='员山乡');
  await p.selectOption('#villageFilter','');
  await p.selectOption('#villageTownFilter','');
 }
});

test('Village Penghu 2024 avoids whole-village fills for partial or inconsistent returns',{timeout:90000},async t=>{
 const p=await page(t,route('legislative',2024,'澎湖县'));
 for(const b of ['plains','mountain']){
  await p.selectOption('#villageBallot',b);
  await p.waitForFunction(v=>HistoryVillages.getData()?.d.ballot===v,b);
  assert.deepEqual(await p.evaluate(()=>{
   const d=HistoryVillages.getData(),partial=d.units.filter(u=>u.unitType==='unresolved');
   return [partial.length,partial.some(u=>d.features.has(u.id)),d.units.filter(u=>u.unitType==='combined').length];
  }),[70,false,8]);
 }
});

 test('Mayor village legend lists actual candidates and aggregate shares, with canvas coordinates preserved',{timeout:90000},async t=>{const p=await page(t,route('mayor',2022,'台北市'));await p.locator('#villageMap path[data-unit]').first().waitFor();const result=await p.evaluate(()=>{const d=HistoryVillages.getData(),total=d.units.reduce((n,u)=>n+u.statistics.valid_votes,0),expected=[...d.candidates.values()].map(c=>({name:c.name,pct:(100*d.units.reduce((n,u)=>n+(u.votes.find(v=>v[0]===c.id)?.[1]||0),0)/total).toFixed(2)+'%'})),legend=document.querySelector('.village-legend-card').innerText;return {expected,legend}});for(const c of result.expected){assert.ok(result.legend.includes(c.name));assert.ok(result.legend.includes(c.pct));}assert.match(result.legend,/村里领先/);await p.selectOption('#historyCounty','');await p.waitForFunction(()=>HistoryVillages.getData()?.shards.length>20);assert.equal(await p.locator('#villageMap path[data-unit][data-island][transform]').count(),0);});

 test('Village regional legislative legends automatically switch from party to candidate within a single constituency',{timeout:90000},async t=>{
 const p=await page(t,route('legislative',2024,'台北市'));await p.locator('#villageMap path[data-unit]').first().waitFor();
 const names=async()=>await p.locator('.village-gradient-row strong').allTextContents();
 const checkParty=async()=>{assert.equal(await p.locator('#villageBasis').count(),0);assert.equal(await p.locator('#villageParty').isVisible(),true);assert.equal(await p.locator('#villageCandidate').count(),0);const rows=await names();assert.ok(rows.some(x=>x.startsWith('民主进步党 · ')));assert.ok(rows.some(x=>x.startsWith('中国国民党 · ')));assert.ok(rows.every(x=>!x.includes('｜')));assert.equal(new Set(rows.map(x=>x.split(' · ')[0])).size,rows.length);const e=await p.evaluate(()=>{const data=HistoryVillages.getData(),total=data.units.reduce((s,u)=>s+u.statistics.valid_votes,0),votes=data.units.reduce((s,u)=>s+u.votes.reduce((n,[id,v])=>n+(data.candidates.get(id).party==='民主进步党'?v:0),0),0);return (votes/total*100).toFixed(2)+'%'});assert.ok(rows.find(x=>x.startsWith('民主进步党 · ')).includes(e));};
 for(const metric of ['share','votes']){await p.selectOption('#villageMetric',metric);await checkParty();}
 await p.selectOption('#villageDistrictFilter','01');assert.equal(await p.locator('#villageBasis').count(),0);assert.equal(await p.locator('#villageCandidate').isVisible(),true);assert.equal(await p.locator('#villageParty').count(),0);assert.ok((await names()).some(x=>x.startsWith('吴思瑶｜民主进步党')));assert.ok((await names()).every(x=>x.includes('｜')));
 const exported=await p.evaluate(()=>new DOMParser().parseFromString(HistoryVillages.preparedSvg(),'image/svg+xml').documentElement.textContent);assert.match(exported,/吴思瑶/);
 await p.selectOption('#villageDistrictFilter','');await checkParty();for(const metric of ['party','candidate']){await p.selectOption('#villageMetric',metric);assert.equal(await p.locator('#villageBasis').count(),0);const labels=await p.locator('.village-legend-candidate strong').allTextContents();assert.ok(labels.includes('民主进步党')&&labels.includes('中国国民党'));assert.ok(labels.every(x=>!x.includes('｜')));}await p.selectOption('#villageDistrictFilter','01');assert.equal(await p.locator('#villageMetric option[value=candidate]').count(),0);assert.match(await p.locator('.village-legend-card').innerText(),/吴思瑶/);
 });

test('Village all legislators keeps four ballot maps, scopes, statistics and export independent',{timeout:120000},async t=>{
 const p=await page(t,route('legislative',2024,'台北市',''));
 assert.equal(await p.locator('#villageBallot').inputValue(),'all');
 await p.waitForFunction(()=>HistoryVillages.getData()?.d.ballot==='all'&&document.querySelectorAll('[data-village-ballot-map]').length===4);
 assert.equal(await p.locator('#villageBallot option[value=all]').textContent(),'所有民代');
 assert.deepEqual(await p.locator('[data-village-ballot-map]').evaluateAll(ns=>ns.map(n=>n.dataset.villageBallotMap)),['regional','party','plains','mountain']);
 assert.equal(await p.locator('[data-village-ballot-map=party] path[data-unit]').count(),456);
 assert.equal(await p.locator('#villageMetric').count(),1);
 assert.equal(await p.locator('.village-ballot-panel .village-map-rail').count(),0);
 assert.equal(await p.locator('.village-combined-rail [data-village-rail-group]:visible').count(),1);
 const positions=await p.locator('.village-ballot-panel').evaluateAll(ns=>ns.map(n=>{const a=n.getBoundingClientRect();return {x:a.x,y:a.y,w:a.width}}));assert.ok(positions[0].w>positions[1].w&&positions[0].x<positions[1].x&&positions[1].y<positions[2].y&&positions[2].y<positions[3].y);
 await p.locator('[data-village-rail-ballot=party]').click();assert.equal(await p.locator('[data-village-rail-group=party]').isVisible(),true);assert.equal(await p.locator('[data-village-rail-group=regional]').isVisible(),false);
 await p.screenshot({path:'artifacts/village-browser/all-legislative-shared-rail.png'});
 assert.equal(await p.locator('#villageTownFilter').count(),1);
 assert.equal(await p.locator('#villageFilter').count(),1);
 const expected=await p.evaluate(()=>HistoryVillages.getData().panels.map(q=>[q.ballot,q.data.units.reduce((sum,u)=>sum+u.statistics.valid_votes,0)]));
 assert.equal(expected.length,4);assert.ok(expected.every(q=>q[1]>0));
 await p.locator('#villageView-statistics').click();
 for(const [ballot,total] of expected){const row=p.locator('[data-village-result-ballot="'+ballot+'"] table').first().locator('tbody tr').first();assert.equal((await row.locator('td').nth(2).textContent()).replaceAll(',',''),String(total))}
 const output=await p.evaluate(()=>new DOMParser().parseFromString(HistoryVillages.preparedSvg(),'image/svg+xml').documentElement.textContent);
 for(const title of ['区域民代','不分区政党票','平地少数民族民代','山地少数民族民代'])assert.match(output,new RegExp(title));
 const town=await p.locator('#villageTownFilter option').nth(1).getAttribute('value');
 await p.selectOption('#villageTownFilter',town);await p.waitForFunction(()=>[...document.querySelectorAll('[data-village-ballot-map]')].every(g=>g.dataset.labelTier==='village'));
 const unit=await p.locator('#villageFilter option').nth(1).getAttribute('value');await p.selectOption('#villageFilter',unit);
 assert.equal(await p.locator('#villageBallot').inputValue(),'all');
 assert.ok(await p.locator('[data-village-ballot-map=party] path[data-unit]').count()>0);
 await p.selectOption('#villageBallot','party');await p.waitForFunction(()=>HistoryVillages.getData()?.d.ballot==='party');
 assert.equal(await p.locator('#villageMap').count(),1);
});
test('Village all council maps preserve separate partial Pingtung returns and missing minority ballot coverage without substitute data',{timeout:120000},async t=>{
 const p=await page(t,route('council',2026,'屏东县',''),{width:390,height:844});assert.equal(await p.locator('#villageBallot').inputValue(),'all');
 await p.waitForFunction(()=>HistoryVillages.getData()?.d.ballot==='all'&&document.querySelectorAll('[data-village-ballot-map]').length===3);
 assert.equal(await p.locator('#villageBallot option[value=all]').textContent(),'所有议员');
 assert.equal(await p.locator('[data-village-ballot=regional] [data-village-ballot-map]').count(),1);
 for(const [ballot,matched] of [['plains',246],['mountain',302]]){
  const q=p.locator('[data-village-ballot="'+ballot+'"]');
  assert.equal(await q.locator('[data-village-ballot-map] path[data-unit]').count(),matched);
  const evidence=p.locator('.village-source-info [data-village-ballot-coverage="'+ballot+'"]');assert.match(await evidence.textContent(),/部分合报、历史边界或个别字段仍待核/);assert.equal(await evidence.isVisible(),false);
 }
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await p.selectOption('#historyCounty','澎湖县');
 await p.waitForFunction(()=>HistoryVillages.getData()?.d.ballot==='all'&&HistoryVillages.getData()?.panels?.find(q=>q.ballot==='regional')?.data?.shards?.[0]?.countyCode==='10016'&&document.querySelectorAll('.village-ballot-panel').length===3);
 assert.equal(await p.locator('[data-village-ballot=regional] [data-village-ballot-map]').count(),1);
 for(const ballot of ['plains','mountain']){const q=p.locator('[data-village-ballot="'+ballot+'"]');assert.equal(await q.locator('[data-village-ballot-map]').count(),0);assert.match(await q.innerText(),/尚未收录或核实/)}
 await p.selectOption('#historyCounty','苗栗县');await p.waitForFunction(()=>HistoryVillages.getData()?.d.ballot==='all'&&document.querySelectorAll('[data-village-ballot-map]').length===3);
 assert.equal(await p.locator('#villageBallot').inputValue(),'all');
});

test('Village 2026 Yunlin renders both partial minority ballots without splitting printed combined scopes',{timeout:120000},async t=>{
 const p=await page(t,route('council',2026,'云林县','plains'));
 for(const [ballot,singles,district,valid,accepted,groupName,groupValid] of [['plains',162,'07',546,'0412','七座里、公馆里',1],['mountain',139,'08',543,'0226','鹿北村、瓦磘村',4]]){
  await p.selectOption('#villageBallot',ballot);
  await p.waitForFunction(([b,n])=>HistoryVillages.getData()?.d.ballot===b&&HistoryVillages.getData()?.matches.size===n&&HistoryVillages.getData()?.combined.size===1,[ballot,singles]);
  const d=await p.evaluate(h=>{
   const d=HistoryVillages.getData(),s=d.shards[0];
   const g=d.geometryByCounty.get('10009'),rows=d.units.filter(u=>u.stationIds.includes(h)),u=rows[0],group=d.combined.get(u?.id);
   return {rows:d.units.length,singles:d.matches.size,combined:d.combined.size,reference:g.status,legal:g.exactElectionDayBoundary,partial:s.coverage.status,
    sum:d.units.reduce((n,u)=>n+u.statistics.valid_votes,0),districts:[...new Set(d.units.map(u=>u.districtCode))],
    acceptedRows:rows.length,name:u?.name,kind:u?.unitType,groupValid:u?.statistics.valid_votes,members:group?.memberIds.length,singleMapped:d.matches.has(u?.id)};
  },accepted);
  assert.deepEqual(d,{rows:singles+1,singles,combined:1,reference:'current_reference',legal:false,partial:'partial',sum:valid,districts:[district],acceptedRows:1,name:groupName,kind:'combined',groupValid,members:2,singleMapped:false});
  assert.match(await p.locator('#villageYunlin873Scope').textContent(),/非投票日法定边界/);
  assert.ok(await p.locator('#villageMap path[data-unit]').count()>0);
 }
 const m=await page(t,route('council',2026,'云林县',''),{width:390,height:844});
 await m.waitForFunction(()=>HistoryVillages.getData()?.d.ballot==='all'&&document.querySelectorAll('[data-village-ballot-map]').length===3);
 assert.equal(await m.locator('[data-village-ballot=plains] [data-village-ballot-map]').count(),1);
 assert.equal(await m.locator('[data-village-ballot=mountain] [data-village-ballot-map]').count(),1);
 assert.ok(await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
});

test('Penghu 2020 official village rows stay selectable with dated reference geometry',{timeout:90000},async t=>{
 const p=await page(t,route('legislative',2020,'澎湖县','regional'));
 await p.waitForFunction(()=>HistoryVillages.getData()?.units?.length===96);
 const proof=await p.evaluate(()=>{const d=HistoryVillages.getData();return {ballot:d.d.ballot,county:d.shards[0].county,rows:d.units.length,shapeCount:d.features.size,mode:d.geometryByCounty.get('10016').status,valid:d.units.reduce((t,x)=>t+x.statistics.valid_votes,0)}});
 assert.deepEqual(proof,{ballot:'regional',county:'澎湖县',rows:96,shapeCount:96,mode:'historical_reference',valid:49722});
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),96);
 await p.locator('#villageView-results').click();
 assert.ok(await p.locator('#villageResultsSection .village-grouped-table tbody tr').count()>0);
});

test('Village east coast dated references color the actual map and keep the Hualien combined return once',{timeout:90000},async t=>{
 const p=await page(t,route('legislative',2016,'花莲县','party'));
 await p.locator('#villageMap path[data-unit]').first().waitFor();
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),175);
 assert.equal(await p.locator('#villageMap path[data-unit][aria-label*="森荣里"]').count(),0);
 const group=p.locator('#villageMap path[data-combined-members="2"]');assert.equal(await group.count(),1);
 assert.match(await group.getAttribute('aria-label'),/民治里、民主里.*不拆票/);
 const notice=p.locator('[data-village-reference-notice="true"]');
 assert.match(await notice.innerText(),/历史参考边界 2015-12.*非投票日法定边界/);assert.match(await p.locator('#villageBoundaryVersion').textContent(),/非已核实当届准确边界.*SEGIS/);
 await p.selectOption('#villageTownFilter','10015010');
 await p.waitForFunction(()=>document.querySelector('#villageMap')?.dataset.labelTier==='village');
 await group.focus();await p.keyboard.press('Enter');
 const modal=p.locator('#historyResultDialog[open]');
 if(await modal.count())await p.locator('#closeHistoryResult').click();
 assert.match(await p.locator('#villageDetail').innerText(),/民治里、民主里/);
 const stat=await p.evaluate(()=>{const d=HistoryVillages.getData();const unit=d.units.find(u=>d.combined.has(u.id));return [d.units.filter(u=>u.id===unit.id).length,unit.statistics.valid_votes]});
 assert.deepEqual(stat,[1,332]);
 await p.goto(base+route('legislative',2020,'宜兰县','party'));
 await p.waitForFunction(()=>HistoryVillages.getData()?.d.year===2020&&HistoryVillages.getData()?.d.ballot==='party');
 await p.locator('#villageResultsSection').waitFor({timeout:30000});
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),233);
 assert.match(await notice.innerText(),/2019-11-21.*非投票日法定边界/);assert.match(await p.locator("#villageBoundaryVersion").textContent(),/政府资料开放授权条款/);
 assert.equal(await p.locator('#villageMap [data-combined-members]').count(),0);
 await p.setViewportSize({width:390,height:844});
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
});

test('Tainan plains formal village table keeps combined results separate from dated reference geometry',{timeout:90000},async t=>{
 const p=await page(t,route('council',2026,'台南市','plains'));
 await p.waitForFunction(()=>HistoryVillages.getData()?.d.ballot==='plains'&&HistoryVillages.getData()?.units.length===468);
 const got=await p.evaluate(()=>{
  const {units,features,shards,combined}=HistoryVillages.getData();
  const joint=units.filter(u=>u.unitType==='combined');
  return [units.filter(u=>u.unitType==='village').length,joint.length,units.reduce((s,u)=>s+u.statistics.valid_votes,0),features.size,shards[0].mapRenderable,units.some(u=>u.nameOfficial==='三股里'),joint.every(u=>features.has(u.id)&&combined.has(u.id))];
 });
 assert.deepEqual(got,[421,47,1898,468,false,false,true]);
 const note=p.locator('#villageTainan798PlainsRefScope');
 await note.waitFor({state:'attached'});
 assert.match(await note.textContent(),/2026-11-26.*非投票日法定边界/);
 assert.match(await note.textContent(),/47\s*组合报整组着色，不拆票；仍保留原票表/);
});

test('Kaohsiung 2026 mountain reference maps paint only checked single villages',{timeout:90000},async t=>{
 const p=await page(t,route('council',2026,'高雄市','mountain'));
 await p.locator('#villageKhMountain803Scope').waitFor({state:'attached'});
 assert.match(await p.locator('#villageKhMountain803Scope').textContent(),/788.*26.*40组合报整组.*不拆票/);
 const counts=await p.evaluate(()=>{const d=HistoryVillages.getData();return [d.d.ballot,d.units.length,[...new Set(d.units.map(x=>x.districtCode))].sort(),d.features.size]});
 assert.deepEqual(counts,['mountain',788,['13','14','15'],788]);
 assert.deepEqual(await p.evaluate(()=>{const d=HistoryVillages.getData(),r=d.units.find(u=>u.sourceId==='20261228-kaohsiung-862-tongde');return [r?.nameOfficial,r?.votes.map(x=>x[1]),r?.stationIds,d.matches.get(r?.id)?.id,d.combined.size]}),['同德里',[1,2],['1204','1205'],'64000050052',40]);
 assert.deepEqual(await p.evaluate(()=>{const d=HistoryVillages.getData(),r=d.units.filter(u=>u.sourceId==='829-direct-20261224');return [r.length,r.filter(u=>d.matches.has(u.id)).length,r.filter(u=>u.statistics.registered_voters===0).length]}),[106,106,61]);
 assert.deepEqual(await p.evaluate(()=>{const d=HistoryVillages.getData(),r=d.units.filter(u=>u.sourceId==='20261225-kaohsiung-mountain-161-exact');return [r.length,r.filter(u=>d.matches.has(u.id)).length,r.reduce((n,u)=>n+u.statistics.valid_votes,0),d.combined.size]}),[161,161,2016,40]);
 const picked=await p.evaluate(()=>{const d=HistoryVillages.getData();return d.units.find(u=>u.townOfficial==='桃源區'&&u.unitType==='village'&&d.features.has(u.id));});
 assert.ok(picked);
 await p.selectOption('#villageTownFilter',picked.townCode);
 const selector='#villageMap path[data-unit="'+picked.id+'"]';
 const shape=p.locator(selector);await shape.waitFor();
 const shapes=await p.locator('#villageMap path[data-unit]').evaluateAll(nodes=>nodes.map(x=>x.dataset.unit));
 const combinedInTown=await p.evaluate(t=>HistoryVillages.getData().units.filter(u=>u.townCode===t&&u.unitType==='combined').map(u=>u.id),picked.townCode);
 assert.ok(combinedInTown.every(id=>shapes.includes(id)));
 await shape.focus();await p.keyboard.press('Enter');
 const work=p.locator('#villageWorkspace');assert.match(await work.innerText(),/2026-11-26.*非投票日法定边界/);

 const results=p.locator('#villageResultsSection');
 await results.locator('tbody tr').first().waitFor();
 await p.selectOption('#villageBallot','all');
 await p.locator('#villageKhMountain803Scope').waitFor({state:'attached'});
 assert.match(await p.locator('#villageKhMountain803Scope').textContent(),/不是选区总票表/);
});

test('Kaohsiung plains reference maps draw 747 checked single villages without pooling the 0635 ballots',{timeout:90000},async t=>{
 const p=await page(t,route('council',2026,'高雄市','plains'));
 await p.locator('#villageKhPlains803Scope').waitFor({state:'attached'});
 assert.match(await p.locator('#villageKhPlains803Scope').textContent(),/781.*33.*34组合报整组.*不拆票/);
 assert.deepEqual(await p.evaluate(()=>{const d=HistoryVillages.getData(),r=d.units.filter(u=>u.sourceId==='829-direct-20261224');return [r.length,r.filter(u=>d.matches.has(u.id)).length,r.filter(u=>u.statistics.registered_voters===0).length]}),[151,151,78]);
 assert.deepEqual(await p.evaluate(()=>{const d=HistoryVillages.getData(),r=d.units.filter(u=>u.sourceId==='20261225-kaohsiung-plains-112-exact');return [r.length,r.filter(u=>d.matches.has(u.id)).length,r.reduce((n,u)=>n+u.statistics.valid_votes,0),d.combined.size,r.filter(u=>u.townOfficial==='新興區'&&['南港里','興昌里'].includes(u.nameOfficial)).length]}),[112,112,906,34,2]);
 const id='2026-11-28:council:64000:12:左營區:廍後里';
 const proof=await p.evaluate(i=>{const d=HistoryVillages.getData(),x=d.units.find(u=>u.id===i);return [d.d.ballot,d.units.length,d.features.size,x.votes,x.statistics]},id);
 assert.deepEqual(proof,['plains',781,781,[['council:64000:12:001',0],['council:64000:12:002',0],['council:64000:12:003',3]],{registered_voters:4,ballots_cast:3,valid_votes:3,invalid_votes:0}]);
 await p.selectOption('#villageTownFilter','source:2026-mayor:64000:左營區');
 const shape=p.locator('#villageMap path[data-unit="'+id+'"]');await shape.waitFor();
 await shape.focus();await p.keyboard.press('Enter');
 assert.match(await p.locator('#villageWorkspace').innerText(),/2026-11-26.*非投票日法定边界/);
 const painted=await p.locator('#villageMap path[data-unit]').evaluateAll(n=>n.map(x=>x.dataset.unit));
 const joint=await p.evaluate(()=>HistoryVillages.getData().units.filter(x=>x.unitType==='combined'&&x.townOfficial==='左營區').map(x=>x.id));
 assert.ok(joint.every(k=>painted.includes(k)));
 await p.selectOption('#villageFilter',id);
 assert.match(await p.locator('#villageResultsSection').textContent(),/廍后里|廍後里/);
});

test('Tainan mountain draws 427 reviewed village references and leaves Madou station 0423 archive-only',{timeout:90000},async t=>{
 const p=await page(t,route('council',2026,'台南市','mountain'));
 const note=p.locator('#villageTainanMountain798Scope');await note.waitFor({state:'attached'});
 const scope=await note.textContent();
 assert.match(scope,/473.*115.*12 张原印有效票.*0423.*不将 3 张有效票分给中兴里或兴农里/);
 assert.match(scope,/427.*参考着色.*非投票日法定边界.*46 组合报整组着色、不拆票/);
 const info=await p.evaluate(()=>{const d=HistoryVillages.getData();return [d.d.ballot,d.units.length,d.features.size,d.units.some(u=>u.stationIds.includes('0423'))]});
 assert.deepEqual(info,['mountain',473,473,false]);await p.locator('#villageResultsSection tbody tr').first().waitFor();
 const one=await p.evaluate(()=>{const d=HistoryVillages.getData();return d.units.find(x=>x.unitType==='village'&&d.features.has(x.id));});
 await p.selectOption('#villageTownFilter',one.townCode);const shape=p.locator('#villageMap path[data-unit="'+one.id+'"]');await shape.waitFor();
 await shape.focus();await p.keyboard.press('Enter');assert.match(await p.locator('#villageWorkspace').innerText(),/2026-11-26.*非投票日法定边界/);

});

test('Taipei 2026 Indigenous village maps keep both ballots and do not color combined groups',{timeout:90000},async t=>{
 const p=await page(t,route('council',2026,'台北市','plains'));
 for(const [ballot,total,shapes,combined] of [['plains',448,440,8],['mountain',445,434,11]]){
  if(ballot==='mountain')await p.selectOption('#villageBallot',ballot);
  await p.waitForFunction(b=>HistoryVillages.getData()?.d?.ballot===b,ballot);
  const scope=p.locator('#villageTaipei786ReferenceScope');await scope.waitFor({state:'attached'});
  assert.match(await scope.textContent(),/2026-11-26.*非投票日法定边界.*整组着色.*不拆分票数/);
  const info=await p.evaluate(()=>{const z=HistoryVillages.getData();return [z.units.length,z.matches.size,z.units.filter(x=>x.unitType==='combined').length,z.units.filter(x=>x.unitType==='combined'&&z.matches.has(x.id)).length,z.combined.size]});
  assert.deepEqual(info,[total,shapes,combined,0,combined]);
  await p.locator('#villageMap path[data-unit]').first().waitFor();
 }
});

test('Taoyuan 2026 Indigenous village tables keep the original Ta-yuan joint result and both ballots isolated',{timeout:90000},async t=>{
 const p=await page(t,route('council',2026,'桃园市','plains'));
 for(const [ballot,total,combined,shapes] of [['plains',527,0,527],['mountain',516,1,515]]){
  if(ballot==='mountain')await p.selectOption('#villageBallot',ballot);
  await p.waitForFunction(b=>HistoryVillages.getData()?.d?.ballot===b,ballot);
  const scope=p.locator('#villageTaoyuan790Scope');await scope.waitFor({state:'attached'});
  assert.match(await scope.textContent(),/2026-11-26.*非投票日法定边界；合报整组显示，不拆票/);
  await p.locator('#villageResultsSection tbody tr').first().waitFor();
  const actual=await p.evaluate(()=>{const x=HistoryVillages.getData(),u=x.units.find(q=>q.unitType==='combined');return [x.units.length,x.matches.size,x.units.filter(y=>y.unitType==='combined').length,u?.statistics.valid_votes??null,u?.stationIds??null]});
  assert.deepEqual(actual,[total,shapes,combined,combined?10:null,combined?['0673']:null]);
  const codeProof='sources/history-expansion/research/2026-taoyuan-indigenous-ris-cec-official-code-1042/evidence.json';
  const codeRows=await p.evaluate(()=>{const d=HistoryVillages.getData(),rows=d.units.filter(u=>u.sourceCodeStatus==='official_ris_election_period_corroborated');return [rows.length,rows.filter(u=>u.unitType==='village'&&/^68000[0-9]{6}$/.test(u.sourceCode)&&u.sourceCodeEvidence?.proofFile==='sources/history-expansion/research/2026-taoyuan-indigenous-ris-cec-official-code-1042/evidence.json').length,d.units.filter(u=>u.unitType==='combined'&&u.sourceCode===null).length]});assert.deepEqual(codeRows,[shapes,shapes,combined]);
  const sample=await p.evaluate(()=>{const d=HistoryVillages.getData(),u=d.units.find(u=>u.unitType==='village'&&d.matches.has(u.id)&&u.sourceCodeStatus==='official_ris_election_period_corroborated');return {id:u.id,town:u.townCode,code:u.sourceCode}});assert.match(sample.code,/^68000[0-9]{6}$/);
  await p.selectOption('#villageTownFilter',sample.town);const shape=p.locator('#villageMap path[data-unit="'+sample.id+'"][tabindex="0"]');await shape.waitFor();await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.equal(await p.locator('#historyDialogMessage a[href="'+codeProof+'"]').count(),1);assert.match(await p.locator('#historyDialogMessage').innerText(),new RegExp('同期户政官方村里代码[^\\n]*'+sample.code));await p.locator('#closeHistoryResult').click();await p.locator('#historyResultDialog[open]').waitFor({state:'hidden'});await p.locator('#villageDetail table').first().waitFor();assert.match(await p.locator('#villageDetail').innerText(),new RegExp('同期户政官方村里代码[^\\n]*'+sample.code));assert.equal(await p.locator('#villageDetail a[href="'+codeProof+'"]').count(),1);await p.selectOption('#villageTownFilter','');await p.waitForFunction(n=>document.querySelectorAll('#villageMap path[data-unit]').length===n,total);
  if(ballot==='mountain'){const x=await p.evaluate(()=>{const d=HistoryVillages.getData(),u=d.units.filter(x=>x.sourceId==='20261225-taoyuan-mountain-137-exact');return [u.length,u.filter(x=>d.matches.has(x.id)).length,u.reduce((n,x)=>n+x.statistics.valid_votes,0),d.combined.size]});assert.deepEqual(x,[137,137,2875,1]);}
  if(ballot==='plains'){const x=await p.evaluate(()=>{const d=HistoryVillages.getData(),u=d.units.filter(x=>x.sourceId==='20261225-taoyuan-bade-plains-exact');return [u.length,u.filter(x=>d.matches.has(x.id)).length,u.reduce((n,x)=>n+x.statistics.valid_votes,0),d.units.some(x=>x.townOfficial==='八德區'&&x.nameOfficial==='大信里')]});assert.deepEqual(x,[47,47,1631,false]);const y=await p.evaluate(()=>{const d=HistoryVillages.getData(),u=d.units.filter(x=>x.sourceId==='20261225-taoyuan-pingzhen-plains-exact');return [u.length,u.filter(x=>d.matches.has(x.id)).length,u.reduce((n,x)=>n+x.statistics.valid_votes,0),d.units.some(x=>x.townOfficial==='平鎮區'&&x.nameOfficial==='東社里')]});assert.deepEqual(y,[43,43,1346,false]);}
 }
});

test('Hsinchu County 2026 maps show only amendment-qualified partial scopes',{timeout:120000},async t=>{
 const p=await page(t,route('council',2026,'新竹县','plains'));
 const C=require('../history-village-core.js'),registry=require('../assets/village-geography.json');
 for(const [b,n,groups,total,newN,newGroups,newTotal] of [['plains',168,6,1208,168,9,1241],['mountain',176,5,9309,179,7,9380]]){
  const live=require('../assets/village-elections/2026-council-'+b+'/10004.json');
  const prior=b==='plains'?require('../scripts/council-reporting-hsinchu-776-three-whole-groups.cjs').prior776(live):require('../scripts/council-reporting-hsinchu-777-five-scope.cjs').prior777(live);
  const plan=C.shardGeometrySelection(registry,prior),features=plan.files.flatMap(x=>require('../'+x)).filter(x=>x.county===prior.county);
  const former=C.shardReferenceMatches(prior,features),formerGroups=C.shardCombinedReferences(prior,features);
  assert.deepEqual([prior.units.length,former.size,formerGroups.size,prior.units.reduce((v,u)=>v+u.statistics.valid_votes,0)],[n+groups,n,groups,total]);
  const oldIds=prior.units.map(u=>u.id),oldSingles=[...former.keys()],oldWhole=[...formerGroups.keys()],newIds=live.units.filter(u=>!oldIds.includes(u.id)).map(u=>u.id);
  assert.equal(newIds.length,b==='plains'?3:5);
  await p.selectOption('#villageBallot',b);
  await p.waitForFunction(([b,n,g])=>HistoryVillages.getData()?.d?.ballot===b&&HistoryVillages.getData().matches.size===n&&HistoryVillages.getData().combined.size===g,[b,newN,newGroups]);
  const scope=p.locator('#villageHsinchu811Scope');await scope.waitFor({state:'attached'});
  assert.match(await scope.textContent(),/168个单村及9个合报.*179个单村及7个合报.*不是全乡或全选区合计/);
  assert.match(await scope.textContent(),/2026-11-26.*非投票日法定边界/);
  const x=await p.evaluate(({oldIds,oldSingles,oldWhole,newIds})=>{const d=HistoryVillages.getData(),old=new Set(oldIds),newSet=new Set(newIds),oldUnits=d.units.filter(u=>old.has(u.id)),newUnits=d.units.filter(u=>newSet.has(u.id));const current=[d.d.ballot,d.units.length,d.matches.size,d.combined.size,d.units.reduce((n,u)=>n+u.statistics.valid_votes,0),[...d.combined.values()].map(f=>f.memberIds.length).sort((a,b)=>a-b)];return {current,prior:[oldUnits.length,oldSingles.filter(id=>d.matches.has(id)).length,oldWhole.filter(id=>d.combined.has(id)).length,oldUnits.reduce((v,u)=>v+u.statistics.valid_votes,0)],oldGroups:oldWhole.map(id=>d.combined.get(id)?.memberIds.length).sort((a,b)=>a-b),newRows:newUnits.map(u=>[u.id,d.matches.has(u.id),d.combined.has(u.id),u.statistics.valid_votes])}},{oldIds,oldSingles,oldWhole,newIds});
  assert.deepEqual(x.prior,[n+groups,n,groups,total]);assert.deepEqual(x.oldGroups,b==='plains'?[2,2,2,2,2,3]:[2,2,2,2,2]);
  assert.deepEqual(x.current,[b,newN+newGroups,newN,newGroups,newTotal,b==='plains'?[2,2,2,2,2,2,2,2,3]:[2,2,2,2,2,2,2]]);
  assert.deepEqual(x.newRows,live.units.filter(u=>newIds.includes(u.id)).map(u=>[u.id,u.unitType==='village',u.unitType==='combined',u.statistics.valid_votes]));
  await p.locator('#villageMap path[data-unit]').first().waitFor();
 }
});

async function assertOriginalPartialAndNewReferences(p,county,ballot,oldCounts,newCounts){
 const C=require('../history-village-core.js'),H=require('../scripts/council-reporting-changhua-yilan-20270101-whole-groups.cjs'),fs=require('node:fs');
 const read=f=>JSON.parse(fs.readFileSync(f)),path='assets/village-elections/2026-council-'+ballot+'/'+county+'.json',raw=read(path),pre16=county==='10007'?C.changhua2026XiabuPrior(C.changhua2026EightPrior(C.changhua2026SixWholePrior(raw))):raw,old=county==='10010'?C.chiayi2026SixtyFourPrior(C.chiayi2026OfficialCodesPrior(raw)||raw):H.check(read,pre16,read('assets/history-2026.json')).base;
 assert.ok(old,'exact original raw inverse');
 const g=read(county==='10010'?'assets/map-villages-current-2.json':'assets/village-history/2026-11-26-council-canonical/'+county+'.json').filter(f=>f.county===raw.county);
 const priorSingles=C.shardReferenceMatches(old,g),priorGroups=C.shardCombinedReferences(old,g),currentSingles=C.shardReferenceMatches(raw,g),currentGroups=C.shardCombinedReferences(raw,g);
 const counts=(rows,matches,combined)=>[rows.length,matches.size,combined.size,rows.reduce((n,u)=>n+u.statistics.valid_votes,0)];
 assert.deepEqual(counts(old.units,priorSingles,priorGroups),oldCounts);assert.deepEqual(counts(raw.units,currentSingles,currentGroups),newCounts);
 for(const [id,f] of priorSingles)assert.deepEqual(currentSingles.get(id),f);
 for(const [id,f] of priorGroups)assert.deepEqual(currentGroups.get(id),f);
 if(county==='10007'){
  assert.ok(pre16&&C.changhua2026OfficialCodesPrior(pre16),'exact sixteen-scope inverse before old #783 proof');
  const prior16Singles=C.shardReferenceMatches(pre16,g),prior16Groups=C.shardCombinedReferences(pre16,g);
  assert.deepEqual(counts(pre16.units,prior16Singles,prior16Groups),ballot==='plains'?[439,408,31,1088]:[460,425,35,1382]);
  for(const [id,f] of prior16Singles)assert.deepEqual(currentSingles.get(id),f);
  for(const [id,f] of prior16Groups)assert.deepEqual(currentGroups.get(id),f);
 }
 await p.waitForFunction(n=>document.querySelectorAll('#villageMap path[data-unit]').length===n,newCounts[1]+newCounts[2]);
 const observed=await p.evaluate(()=>{const d=HistoryVillages.getData();return {raw:d.shards[0],single:[...d.matches],combined:[...d.combined],pathIds:[...document.querySelectorAll('#villageMap path[data-unit]')].map(x=>x.dataset.unit)}});
 assert.deepEqual(observed.raw,raw);assert.deepEqual(new Map(observed.single),currentSingles);assert.deepEqual(new Map(observed.combined),currentGroups);
 assert.deepEqual([...observed.pathIds].sort(),[...currentSingles.keys(),...currentGroups.keys()].sort());
 const oldIds=new Set(old.units.map(u=>u.id)),fresh=raw.units.filter(u=>!oldIds.has(u.id));assert.equal(fresh.length,newCounts[0]-oldCounts[0]);
 for(const u of fresh){assert.ok(observed.pathIds.includes(u.id));if(u.unitType==='combined')assert.deepEqual(currentGroups.get(u.id).wholeGroupOnly,true);}
}
test('Chiayi County 2026 mountain map retains the original 42 and adds 64 exact single villages',{timeout:90000},async t=>{
 const p=await page(t,route('council',2026,'嘉义县','mountain'));
 const scope=p.locator('#villageChiayi772Scope');await scope.waitFor({state:'attached'});assert.match(await scope.textContent(),/106个已核实.*不是全乡或全选区合计.*2026-11-26.*非投票日法定边界/);
 const x=await p.evaluate(()=>{const g=HistoryVillages.getData();return [g.d.ballot,g.units.length,g.matches.size,g.units.reduce((n,u)=>n+u.statistics.valid_votes,0)]});
 assert.deepEqual(x,['mountain',106,106,1916]);
 await assertOriginalPartialAndNewReferences(p,'10010','mountain',[42,42,0,227],[106,106,0,1916]);
 await p.locator('#villageMap path[data-unit]').first().waitFor();
 const first=await p.evaluate(()=>HistoryVillages.getData().units.find(u=>HistoryVillages.getData().matches.has(u.id)));
 await p.selectOption('#villageTownFilter',first.townCode);
 await p.locator('#villageMap path[data-unit="'+first.id+'"]').waitFor();
 const C=require('../history-village-core.js'),file='assets/village-elections/2026-council-mountain/10010.json',proof='sources/history-expansion/research/2026-chiayi-mountain-ris-cec-code-zero9/evidence.json',raw=require('../'+file),prior=C.chiayi2026NineZeroOfficialCodesPrior(raw);assert.ok(prior);const ids=raw.units.filter((u,i)=>u.sourceCode!==prior.units[i].sourceCode);assert.equal(ids.length,9);assert.ok(ids.every(u=>Object.values(u.statistics).every(n=>n===0)&&u.votes.every(v=>v[1]===0)));
 assert.ok(await p.evaluate(file=>performance.getEntriesByType('resource').some(e=>e.name.includes(file+'?v=')&&e.name.endsWith('20270102-cy2026-mountain-zero9-ris-code-v1')),file));
 assert.deepEqual(await p.evaluate(ids=>HistoryVillages.getData().units.filter(u=>ids.includes(u.id)).map(u=>[u.id,u.sourceCode,u.sourceCodeEvidence.proofFile]),ids.map(u=>u.id)),ids.map(u=>[u.id,u.sourceCode,proof]));
 const u=ids[0];await p.selectOption('#villageTownFilter',u.townCode);const shape=p.locator('#villageMap path[data-unit="'+u.id+'"][tabindex="0"]');await shape.waitFor();await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.match(await p.locator('#historyDialogMessage').innerText(),new RegExp('同期户政官方村里代码[^\\n]*'+u.sourceCode));assert.equal(await p.locator('#historyDialogMessage a[href="'+proof+'"]').count(),1);await p.locator('#closeHistoryResult').click();await p.locator('#historyResultDialog[open]').waitFor({state:'hidden'});
 const held=raw.units.filter(u=>u.unitType==='village'&&u.sourceCode===null);assert.equal(held.length,1);assert.equal(held[0].nameOfficial,'中山村');await p.selectOption('#villageTownFilter',held[0].townCode);const holdShape=p.locator('#villageMap path[data-unit="'+held[0].id+'"][tabindex="0"]');await holdShape.waitFor();await holdShape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.equal(await p.locator('#historyDialogMessage a[href="'+proof+'"]').count(),0);await p.locator('#closeHistoryResult').click();
});

test('Hsinchu City and Nantou newly verified explicit zero villages are not missing or falsely colored',{timeout:120000},async t=>{
 for(const [county,ballot,units,matches,source,count] of [['新竹市','plains',116,112,'826-direct-zero-20261223',8],['新竹市','mountain',118,114,'826-direct-zero-20261223',6],['南投县','plains',186,104,'824-direct-zero-20261223',9],['南投县','mountain',222,132,'824-direct-zero-20261223',2]]){
  const p=await page(t,route('council',2026,county,ballot));
  await p.waitForFunction(([b,n])=>HistoryVillages.getData()?.d?.ballot===b&&HistoryVillages.getData().units.length===n,[ballot,units]);
  const x=await p.evaluate(id=>{const d=HistoryVillages.getData(),a=d.units.filter(u=>u.sourceId===id);return [d.matches.size,a.length,a.filter(u=>d.features.has(u.id)).length,a.every(u=>Object.values(u.statistics).every(v=>v===0)&&u.votes.every(v=>v[1]===0))]},source);
  assert.deepEqual(x,[matches,count,count,true]);
 }
});

test('Keelung mountain and plains show only the validated partial village maps',{timeout:90000},async t=>{
 const p=await page(t,route('council',2026,'基隆市','plains'));
 for(const [ballot,count,valid,singles,whole] of [['plains',76,1593,73,3],['mountain',64,106,59,5]]){
   if(ballot==='mountain')await p.selectOption('#villageBallot',ballot);
   await p.waitForFunction(b=>HistoryVillages.getData()?.d?.ballot===b,ballot);
   const note=p.locator('#villageKeelung762Scope');await note.waitFor({state:'attached'});
   assert.match(await note.textContent(),/平地73个单村里及3组合报、山地59个单村里及5组合报.*不代表全市或选区总票.*2026-11-26.*非投票日法定边界/);
   assert.deepEqual(await p.evaluate(()=>{const d=HistoryVillages.getData();return [d.units.length,d.matches.size,d.combined.size,d.units.reduce((n,u)=>n+u.statistics.valid_votes,0)]}),[count,singles,whole,valid]);
   await p.locator('#villageMap path[data-unit]').first().waitFor();
 }
});

test('Taichung verified indigenous whole groups render without allocating vote totals',{timeout:90000},async t=>{
 const p=await page(t,route('council',2026,'台中市','plains'));
 for(const [ballot,count,singles,whole,town] of [['plains',594,567,27,'中区'],['mountain',606,593,13,'大安区']]){
  if(ballot==='mountain')await p.selectOption('#villageBallot',ballot);
  await p.waitForFunction(b=>HistoryVillages.getData()?.d?.ballot===b,ballot);
  const note=p.locator('#villageTaichung796Scope');await note.waitFor({state:'attached'});
  assert.match(await note.textContent(),/平地567个单村里及27组合报，山地593个单村里及13组合报.*2026-11-26.*非投票日法定边界/);
  assert.deepEqual(await p.evaluate(()=>{const d=HistoryVillages.getData();return [d.units.length,d.matches.size,d.combined.size]}),[count,singles,whole]);
  const townKey=await p.evaluate(n=>HistoryVillages.getData().units.find(u=>u.town===n&&u.unitType==='combined').townCode,town);
  await p.selectOption('#villageTownFilter',townKey);
  const group=p.locator('#villageMap path[data-combined-members]').first();await group.waitFor();await group.focus();await p.keyboard.press('Enter');
  await p.locator('#historyResultDialog').waitFor();assert.match(await p.locator('#historyResultDialog').innerText(),/整组显示|合并统计/);
  await p.locator('#closeHistoryResult').click();
 }
});

test('Hsinchu City verified indigenous whole groups render without allocating vote totals',{timeout:90000},async t=>{
 const p=await page(t,route('council',2026,'新竹市','plains'));
 for(const [ballot,count,singles,whole,town] of [['plains',116,112,4,'东区'],['mountain',118,114,4,'北区']]){
  if(ballot==='mountain')await p.selectOption('#villageBallot',ballot);
  await p.waitForFunction(b=>HistoryVillages.getData()?.d?.ballot===b,ballot);
  const note=p.locator('#villageHsinchuCity761Scope');await note.waitFor({state:'attached'});
  assert.match(await note.textContent(),/平地112个单村里及4组合报，山地114个单村里及4组合报.*2026-11-26.*非投票日法定边界/);
  assert.deepEqual(await p.evaluate(()=>{const d=HistoryVillages.getData();return [d.units.length,d.matches.size,d.combined.size]}),[count,singles,whole]);
  const townKey=await p.evaluate(n=>HistoryVillages.getData().units.find(u=>u.town===n&&u.unitType==='combined').townCode,town);
  await p.selectOption('#villageTownFilter',townKey);
  const group=p.locator('#villageMap path[data-combined-members]').first();await group.waitFor();await group.focus();await p.keyboard.press('Enter');
  await p.locator('#historyResultDialog').waitFor();assert.match(await p.locator('#historyResultDialog').innerText(),/整组显示|合并统计/);
  await p.locator('#closeHistoryResult').click();
 }
});

test('New Taipei verified partial indigenous whole groups render without allocating the held scope',{timeout:120000},async t=>{
 const p=await page(t,route('council',2026,'新北市','plains'));
 for(const [ballot,count,singles,whole,town,id] of [['plains',1050,975,21,'石门区','乾華里、茂林里、草里里'],['mountain',1071,940,39,'淡水区','義山里、忠山里']]){
  if(ballot==='mountain')await p.selectOption('#villageBallot',ballot);
  await p.waitForFunction(b=>HistoryVillages.getData()?.d?.ballot===b,ballot);
  const note=p.locator('#villageNewTaipeiWholeGroupScope');await note.waitFor({state:'attached'});
  assert.match(await note.textContent(),/平地975个单村里及21组合报，山地940个单村里及39组合报.*12组合报范围待核.*2026-11-26.*非投票日法定边界/);
  assert.deepEqual(await p.evaluate(()=>{const d=HistoryVillages.getData();return [d.units.length,d.matches.size,d.combined.size]}),[count,singles,whole]);
  const townKey=await p.evaluate(n=>HistoryVillages.getData().units.find(u=>u.town===n&&u.unitType==='combined').townCode,town);
  await p.selectOption('#villageTownFilter',townKey);
  const group=p.locator('#villageMap path[data-combined-members][data-unit*="'+id+'"]');await group.waitFor();await group.focus();await p.keyboard.press('Enter');
  await p.locator('#historyResultDialog').waitFor();assert.match(await p.locator('#historyResultDialog').innerText(),/整组显示|合并统计/);
  await p.locator('#closeHistoryResult').click();
 }
});

test('Nantou verified indigenous whole groups use intact printed station totals without duplicate maps',{timeout:120000},async t=>{
 const p=await page(t,route('council',2026,'南投县','plains'));
 for(const [ballot,count,singles,whole,id] of [['plains',186,104,27,'康壽里、三民里'],['mountain',222,132,12,'三民里、仁和里']]){
  if(ballot==='mountain')await p.selectOption('#villageBallot',ballot);
  await p.waitForFunction(b=>HistoryVillages.getData()?.d?.ballot===b,ballot);
  const note=p.locator('#villageNantouWholeGroupScope');await note.waitFor({state:'attached'});
  assert.match(await note.textContent(),/平地104个单村里及27组合报，山地132个单村里及12组合报.*10组合报范围.*2026-11-26.*非投票日法定边界/);
  assert.deepEqual(await p.evaluate(()=>{const d=HistoryVillages.getData();return [d.units.length,d.matches.size,d.combined.size]}),[count,singles,whole]);
  const townKey=await p.evaluate(()=>HistoryVillages.getData().units.find(u=>u.town==='南投市'&&u.unitType==='combined').townCode);
  await p.selectOption('#villageTownFilter',townKey);
  const group=p.locator('#villageMap path[data-combined-members][data-unit*="'+id+'"]');await group.waitFor();await group.focus();await p.keyboard.press('Enter');
  await p.locator('#historyResultDialog').waitFor();assert.match(await p.locator('#historyResultDialog').innerText(),/整组显示|合并统计/);
  await p.locator('#closeHistoryResult').click();
 }
});

test('Hualien mountain two original reporting groups color without allocating the four member villages',{timeout:90000},async t=>{
 const p=await page(t,route('council',2026,'花莲县','mountain'));
 await p.waitForFunction(()=>HistoryVillages.getData()?.d?.ballot==='mountain');
 const note=p.locator('#villageHualien808Scope');await note.waitFor({state:'attached'});
 assert.match(await note.textContent(),/174个单村里及2组合报.*2026-11-26.*非投票日法定边界/);
 assert.deepEqual(await p.evaluate(()=>{const d=HistoryVillages.getData();return [d.units.length,d.matches.size,d.combined.size]}),[176,174,2]);
 for(const [town,id,v] of [['凤林镇','長橋里、森榮里',40],['富里乡','東里村、萬寧村',8]]){
  const code=await p.evaluate(n=>HistoryVillages.getData().units.find(u=>u.town===n&&u.unitType==='combined').townCode,town);
  await p.selectOption('#villageTownFilter',code);const path=p.locator('#villageMap path[data-unit*="'+id+'"]');await path.waitFor();await path.focus();await p.keyboard.press('Enter');
  await p.locator('#historyResultDialog').waitFor();assert.match(await p.locator('#historyResultDialog').innerText(),/整组显示|合并统计/);assert.equal(await p.evaluate(n=>HistoryVillages.getData().units.find(u=>u.nameOfficial===n).statistics.valid_votes,id),v);await p.locator('#closeHistoryResult').click();
 }
});

test('Changhua verified plains and mountain villages appear on the reference map and in results',{timeout:120000},async t=>{
 const p=await page(t,route('council',2026,'彰化县','plains')),town='10007020';
 const assertLugang=async (ballot,expectedCount)=>{
   // The user-selected town survives the ballot change. Its actual raw scope
   // must include every original unit, even the newly proven official-code group.
   const expected=await p.evaluate(()=>HistoryVillages.getData().shards[0].units.filter(u=>u.townOfficial==='鹿港鎮').map(u=>u.id).sort());
   assert.equal(expected.length,expectedCount);
   await p.waitForFunction(({ballot,town,expected})=>HistoryVillages.getData()?.d?.ballot===ballot&&document.querySelector('#villageTownFilter')?.value===town&&JSON.stringify([...document.querySelectorAll('#villageMap path[data-unit]')].map(x=>x.dataset.unit).sort())===JSON.stringify(expected),{ballot,town,expected});
   const actual=await p.evaluate(()=>{const d=HistoryVillages.getData();return {ids:[...document.querySelectorAll('#villageMap path[data-unit]')].map(x=>x.dataset.unit).sort(),optionLabels:[...document.querySelector('#villageTownFilter').options].filter(o=>o.value).map(o=>o.textContent),expectedLabels:[...new Set(d.shards[0].units.map(u=>u.town))].sort()}});
   assert.deepEqual(actual.ids,expected);
   assert.deepEqual(actual.optionLabels.slice().sort(),actual.expectedLabels,'one selector option for every actual original town');
 };
 for(const [ballot,count,valid,singles,whole,old] of [['plains',448,1138,411,37,[434,408,26,1055]],['mountain',467,1400,430,37,[450,425,25,1290]]]){
   if(ballot==='mountain')await p.selectOption('#villageBallot',ballot);
   await p.waitForFunction(b=>HistoryVillages.getData()?.d?.ballot===b,ballot);
   const note=p.locator('#villageChanghua783Scope');await note.waitFor({state:'attached'});
   assert.match(await note.textContent(),new RegExp((ballot==='plains'?'平地411个单村里及37组合报':'山地430个单村里及37组合报')+'.*不代表全县或选区总票.*2026-11-26.*非投票日法定边界.*合报整组显示，不拆票'));
   if(ballot==='mountain'){
    await assertLugang('mountain',25);
    const group=p.locator('#villageMap path[data-unit*="順興里、埔崙里"][data-combined-members="2"]');
    await group.waitFor();await group.focus();await p.keyboard.press('Enter');
    if(await p.locator('#historyResultDialog').evaluate(d=>d.open))await p.locator('#closeHistoryResult').click();
    const source=p.locator('#villageDetail a[href="https://vote.cec.gov.tw/home/assets/all.zip"]');
    await source.waitFor();assert.match(await source.textContent(),/第10选举区 · 第274、275、276、277行/);
    // Explicitly leave the township before asserting every county map path.
    await p.selectOption('#villageTownFilter','');
   }
   await assertOriginalPartialAndNewReferences(p,'10007',ballot,old,[count,singles,whole,valid]);
   assert.deepEqual(await p.evaluate(()=>{const d=HistoryVillages.getData();return [d.units.length,d.matches.size,d.combined.size,d.units.reduce((a,u)=>a+u.statistics.valid_votes,0)]}),[count,singles,whole,valid]);
   await p.selectOption('#villageTownFilter',town);
   await assertLugang(ballot,ballot==='plains'?26:25);
   const first=p.locator('#villageMap path[data-unit][tabindex="0"]').first();await first.waitFor();await first.focus();await p.keyboard.press('Enter');
   if(await p.locator('#historyResultDialog').evaluate(d=>d.open))await p.locator('#closeHistoryResult').click();
   await p.locator('#villageDetail table').first().waitFor();
 }
 const assertAllLugang=async(pg=p)=>{
   await pg.waitForFunction(()=>HistoryVillages.getData()?.d?.ballot==='all'&&document.querySelectorAll('[data-village-ballot-map]').length===3);
   const expected=await pg.evaluate(()=>Object.fromEntries(HistoryVillages.getData().panels.map(({ballot,data})=>[ballot,data.shards[0].units.filter(u=>u.townOfficial==='鹿港鎮').map(u=>u.id).sort()])));
   assert.deepEqual(Object.fromEntries(Object.entries(expected).map(([b,ids])=>[b,ids.length])),{regional:31,plains:26,mountain:25});
   await pg.waitForFunction(({town,expected})=>document.querySelector('#villageTownFilter')?.value===town&&Object.entries(expected).every(([ballot,ids])=>JSON.stringify([...document.querySelectorAll('[data-village-ballot-map="'+ballot+'"] path[data-unit]')].map(x=>x.dataset.unit).sort())===JSON.stringify(ids)),{town,expected});
   assert.deepEqual(await pg.evaluate(()=>Object.fromEntries([...document.querySelectorAll('[data-village-ballot-map]')].map(g=>[g.dataset.villageBallotMap,[...g.querySelectorAll('path[data-unit]')].map(x=>x.dataset.unit).sort()]))),expected);
 };
 await p.selectOption('#villageBallot','all');await assertAllLugang();
 // Both historical route keys are valid aliases to the same official town scope.
 for(const alias of ['source:2026-council:10007:鹿港鎮','source:2026-mayor:10007:鹿港鎮']){
  const q=await page(t,route('council',2026,'彰化县','all')+'&villageTown='+encodeURIComponent(alias));await assertAllLugang(q);
 }
});


test('Changhua sixteen newly verified original scopes use exact source links, unsplit maps and eight official display-only parent aliases',{timeout:180000},async t=>{
 const C=require('../history-village-core.js'),fs=require('node:fs'),read=f=>JSON.parse(fs.readFileSync(f)),files=['20270102-changhua-xiabu-two-ballots','20270102-changhua-871-eight-original-scopes','20270102-changhua-783-six-whole-original-scopes'].map(x=>read('reports/research-handoffs/'+x+'/proof.json')),code='10007010',zip='https://vote.cec.gov.tw/home/assets/all.zip';
 const data={};
 for(const b of ['plains','mountain']){
  const raw=read('assets/village-elections/2026-council-'+b+'/10007.json'),prior=C.changhua2026XiabuPrior(C.changhua2026EightPrior(C.changhua2026SixWholePrior(raw))),newRows=[files[0].shards[b].unit,...files[1].scope[b].rows.map(r=>r.unit),...files[2].scope[b].rows.map(r=>r.unit)];
  assert.deepEqual(raw.units.slice(0,prior.units.length),prior.units);assert.deepEqual(raw.units.slice(prior.units.length),newRows);
  assert.equal(newRows.length,b==='plains'?9:7);
  const members=Object.fromEntries([...files[1].scope[b].rows,...files[2].scope[b].rows].filter(r=>r.unit.unitType==='combined').map(r=>[r.unit.id,r.geometryMembers.map(m=>m.id)]));
  data[b]={raw,newRows,members};
 }
 const p=await page(t,route('council',2026,'彰化县','plains'));
 for(const [b,n,singles,groups,valid,aliases] of [['plains',448,411,37,1138,5],['mountain',467,430,37,1400,3]]){
  const {raw,newRows,members}=data[b],ids=newRows.map(u=>u.id);
  if(b==='mountain')await p.selectOption('#villageBallot',b);
  await p.waitForFunction(({b,n})=>HistoryVillages.getData()?.d?.ballot===b&&document.querySelectorAll('#villageMap path[data-unit]').length===n,{b,n});
  const observed=await p.evaluate(({ids})=>{const d=HistoryVillages.getData(),set=new Set(ids);return {raw:d.shards[0],fresh:d.units.filter(u=>set.has(u.id)),counts:[d.units.length,d.matches.size,d.combined.size,d.units.reduce((n,u)=>n+u.statistics.valid_votes,0)],paths:[...document.querySelectorAll('#villageMap path[data-unit]')].filter(e=>set.has(e.dataset.unit)).map(e=>({id:e.dataset.unit,label:e.getAttribute('aria-label'),fill:e.getAttribute('fill'),locationOnly:e.dataset.locationOnly==='true',members:e.dataset.combinedMembers??null})),whole:[...d.combined].filter(([id])=>set.has(id)),singleFeatureIds:[...d.matches.values()].map(f=>f.id)}},{ids});
  assert.deepEqual(observed.raw,raw);assert.deepEqual(observed.counts,[n,singles,groups,valid]);assert.equal(observed.fresh.length,newRows.length);assert.equal(observed.paths.length,newRows.length);
  const mapped=new Map(observed.fresh.map(u=>[u.id,u])),paths=new Map(observed.paths.map(x=>[x.id,x])),whole=new Map(observed.whole);
  assert.equal(newRows.filter(u=>u.townOfficial==='彰化市').length,aliases);
  for(const u of newRows){
   const v=mapped.get(u.id),e=paths.get(u.id);assert.ok(v&&e);assert.deepEqual(v,u.townOfficial==='彰化市'?{...u,townCode:code}:u);assert.equal(u.townCode,'source:2026-council:10007:'+u.townOfficial,'raw code must stay internal source key');
   assert.notEqual(e.locationOnly,true);assert.ok(e.fill&&e.fill!=='none');assert.ok(e.label?.includes(u.name),'actual map accessible label preserves complete original display name');
   if(u.unitType==='combined'){
    assert.equal(u.sourceCode,null);assert.equal(e.members,'2');assert.deepEqual(whole.get(u.id)?.memberIds,members[u.id]);assert.equal(whole.get(u.id)?.wholeGroupOnly,true);
    assert.ok(members[u.id].every(id=>!observed.singleFeatureIds.includes(id)),'whole members never separately coloured as candidate totals');
   }else{assert.equal(e.members,null);assert.ok(u.sourceCode&&u.sourceCodeEvidence);}
  }
  const townIds=raw.units.filter(u=>u.townOfficial==='彰化市').map(u=>u.id).sort();
  assert.equal(townIds.length,b==='plains'?59:64);
  await p.selectOption('#villageTownFilter',code);
  await p.waitForFunction(({code,townIds})=>document.querySelector('#villageTownFilter').value===code&&JSON.stringify([...document.querySelectorAll('#villageMap path[data-unit]')].map(x=>x.dataset.unit).sort())===JSON.stringify(townIds),{code,townIds});
  assert.deepEqual(await p.locator('#villageTownFilter option').evaluateAll(o=>o.filter(x=>x.textContent==='彰化市').map(x=>x.value)),[code],'no duplicated official/synthetic town choices');
  const samples=b==='plains'?['下廍里','寶廍里、古夷里']:['下廍里','寶廍里','和平里、三信里'];
  for(const name of samples){
   const u=newRows.find(x=>x.nameOfficial===name);assert.ok(u);const viewCode=u.townOfficial==='彰化市'?code:u.townCode;
   if(await p.locator('#villageTownFilter').evaluate(e=>e.value)!==viewCode)await p.selectOption('#villageTownFilter',viewCode);
   const shape=p.locator('#villageMap path[data-unit="'+u.id+'"][tabindex="0"]');await shape.waitFor();await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();
   assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));
   const msg=await p.locator('#historyDialogMessage').innerText();assert.match(msg,/参考|边界/);assert.equal(await p.locator('#historyDialogMessage a[href="'+zip+'"]').count(),1,'popup keeps original CEC ZIP source link');
   if(u.unitType==='combined')assert.match(await p.locator('#historyResultDialog').innerText(),/整组显示|合并统计|不拆票/);
   const votes=await p.locator('#historyDialogRows tr').evaluateAll(rs=>rs.map(r=>[Number(r.cells[0].textContent.trim()),Number(r.cells[5].textContent.replace(/,/g,'').trim())]).sort((a,b)=>a[0]-b[0]));
   assert.deepEqual(votes,u.votes.map(([id,v])=>[Number(raw.candidates.find(c=>c.id===id).number),v]).sort((a,b)=>a[0]-b[0]));
   await p.locator('#closeHistoryResult').click();await p.locator('#historyResultDialog[open]').waitFor({state:'hidden'});
   const detail=p.locator('#villageDetail');assert.ok((await detail.locator('h3').innerText()).includes(u.name));
   assert.deepEqual(await detail.locator('table').nth(1).locator('tbody tr td').evaluateAll(cs=>cs.map(c=>Number(c.textContent.replace(/,/g,'').trim()))),['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>u.statistics[k]));
   const link=detail.locator('a[href="'+zip+'"]');await link.waitFor();assert.match(await link.innerText(),/中选会原表（ZIP）/);
   if(u.unitType==='village'){const codeLink=detail.locator('a[href="'+u.sourceCodeEvidence.proofFile+'"]');await codeLink.waitFor();assert.match(await detail.innerText(),new RegExp(u.sourceCode));}
   else{assert.equal(await detail.getByText('官方编码核验证据', {exact:false}).count(),0);assert.match(await detail.innerText(),/合并统计|整组显示|不拆票/);}
  }
  await p.selectOption('#villageTownFilter','');
  await p.waitForFunction(n=>document.querySelectorAll('#villageMap path[data-unit]').length===n,n);
 }
 const assertAllCity=async pg=>{
  await pg.waitForFunction(()=>HistoryVillages.getData()?.d?.ballot==='all'&&document.querySelectorAll('[data-village-ballot-map]').length===3);
  const expected=await pg.evaluate(()=>Object.fromEntries(HistoryVillages.getData().panels.map(({ballot,data})=>[ballot,data.shards[0].units.filter(u=>u.townOfficial==='彰化市').map(u=>u.id).sort()])));
  assert.deepEqual(Object.fromEntries(Object.entries(expected).map(([b,ids])=>[b,ids.length])),{regional:73,plains:59,mountain:64});
  await pg.waitForFunction(({code,expected})=>document.querySelector('#villageTownFilter')?.value===code&&Object.entries(expected).every(([b,ids])=>JSON.stringify([...document.querySelectorAll('[data-village-ballot-map="'+b+'"] path[data-unit]')].map(e=>e.dataset.unit).sort())===JSON.stringify(ids)),{code,expected});
  assert.deepEqual(await pg.locator('#villageTownFilter option').evaluateAll(o=>o.filter(x=>x.textContent==='彰化市').map(x=>x.value)),[code]);
 };
 await p.selectOption('#villageTownFilter',code);await p.selectOption('#villageBallot','all');await assertAllCity(p);
 for(const alias of ['source:2026-council:10007:彰化市','source:2026-mayor:10007:彰化市']){
  const q=await page(t,route('council',2026,'彰化县','all')+'&villageTown='+encodeURIComponent(alias));await assertAllCity(q);
 }
});

test('Scoped recount comparison shows announced county totals, does not leak into villages', {timeout:90000}, async t=>{
 const page=await browser.newPage({viewport:{width:1440,height:930}});t.after(()=>page.close());
 await page.route('https://static.cloudflareinsights.com/**',r=>r.fulfill({body:''}));
 await page.goto(base+'#/history/mayor/2026/'+encodeURIComponent('花莲县')+'?level=county');
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2026);
 const open=async id=>page.evaluate(id=>{
  const data=History2022View.snapshot(), c=data.contests.find(x=>x.contest_id===id);
  History2022View.openContest(id,HistoryCore.contestSummary(c,data.candidacies.filter(x=>x.contest_id===id)));
 },id);
 await open('mayor:10015');
 const recount=page.locator('#historyRecountDialog');
 await recount.waitFor();assert.equal(await recount.locator('tbody tr').count(),4);
 const winner=recount.locator('tbody tr').filter({hasText:'游淑贞'});assert.match(await winner.innerText(),/63,013\s+62,786/);
 assert.match(await recount.innerText(),/初次开票\s+重计后票数/);
 const primary=page.locator('#historyDialogRows');
 const primaryHualien=primary.locator('tr').filter({hasText:'游淑贞'});
 assert.match(await primaryHualien.innerText(),/62,786/);
 assert.doesNotMatch(await primaryHualien.innerText(),/63,013/);
 assert.match(await page.locator('#historyDialogMessage').innerText(),/主表采用[^。]*重行审定票数/);
 await page.locator('#closeHistoryResult').click();
 await open('mayor:10007');assert.equal(await recount.count(),0);
 await page.locator('#closeHistoryResult').click();
 await open('mayor:10009');await recount.waitFor();assert.match(await recount.innerText(),/178,338/);
 assert.match(await primary.locator('tr').filter({hasText:'刘建国'}).innerText(),/178,338/);
 assert.doesNotMatch(await primary.locator('tr').filter({hasText:'刘建国'}).innerText(),/178,357/);
 await page.evaluate(()=>History2022View.openByElectionResult({title:'原始村里表',message:'村里结果，初次开票',rows:[]}));
 assert.equal(await recount.count(),0);
 await page.locator('#closeHistoryResult').click();
 await page.evaluate(()=>HistoryWorkspace.openContestOverview('mayor:10015'));
 const overview=page.locator('#historyRecountOverview');await overview.waitFor();
 assert.match(await overview.innerText(),/62,786/);
 await page.goto(base+'#/history/council/2026/'+encodeURIComponent('台中市')+'?level=district');
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.contests?.some(c=>c.contest_id==='council:66000:04'));
 await open('council:66000:04');await recount.waitFor();
 assert.equal(await recount.locator('tbody tr').count(),9);
 assert.match(await recount.innerText(),/24,644/);
 assert.match(await primary.locator('tr').filter({hasText:'谢志忠'}).innerText(),/24,644/);
});

test('Tainan plains retains combined tables and colors only the documented single-village references',{timeout:90000},async t=>{
 const p=await page(t,route('council',2026,'台南市','plains'));
 const scope=p.locator('#villageTainan798PlainsRefScope');await scope.waitFor({state:'attached'});
 assert.match(await scope.textContent(),/421.*2026-11-26.*非投票日法定边界.*47组合报/);
 assert.deepEqual(await p.evaluate(()=>{const x=HistoryVillages.getData();return [x.units.length,x.matches.size,x.units.filter(u=>u.unitType==='combined'&&x.matches.has(u.id)).length]}),[468,421,0]);
 const town=await p.evaluate(()=>{const x=HistoryVillages.getData();return x.units.find(u=>x.matches.has(u.id)).townCode});
 await p.selectOption('#villageTownFilter',town);
 const first=p.locator('#villageMap path[data-unit][tabindex="0"]').first();await first.waitFor();await first.focus();await p.keyboard.press('Enter');
 if(await p.locator('#historyResultDialog').evaluate(d=>d.open))await p.locator('#closeHistoryResult').click();
 await p.locator('#villageDetail table').first().waitFor();
});

test('Jianshi judicial comparison is scoped to the 1998 township total', {timeout:90000}, async t=>{
 const p=await browser.newPage({viewport:{width:1280,height:900}});t.after(()=>p.close());
 await p.route('https://static.cloudflareinsights.com/**',r=>r.fulfill({body:''}));
 await p.goto(base+'#/history/township/1998/'+encodeURIComponent('新竹县')+'?level=town');
 const id='1998-township:新竹县:regional:尖石乡';
 await p.waitForFunction(i=>window.History2022View?.snapshot()?.contests?.some(x=>x.contest_id===i),id);
 const show=i=>p.evaluate(i=>{
  const s=History2022View.snapshot(),c=s.contests.find(x=>x.contest_id===i);
  History2022View.openContest(i,HistoryCore.contestSummary(c,s.candidacies.filter(x=>x.contest_id===i)));
 },i);
 await show(id);
 const box=p.locator('#historyJianshiDialog');await box.waitFor();
 assert.match(await box.innerText(),/江瑞乾\s+1,423\s+1,422/);
 assert.match(await box.innerText(),/重行公告未核，不标记当选/);
 assert.match(await box.innerText(),/有效票 3,781.*无效票 98/);
 assert.match(await p.locator('#historyDialogMessage').innerText(),/有效票 待核.*主表采用司法终审/);
 const current=p.locator('#historyDialogRows tr');
 assert.match(await current.filter({hasText:'曾效忠'}).innerText(),/1,422.*原当选无效/s);
 assert.match(await current.filter({hasText:'江瑞乾'}).innerText(),/1,423.*待核/s);
 assert.match(await current.filter({hasText:'谢应隆'}).innerText(),/—.*待核/s);
 assert.equal(await current.locator('img[alt="当选"]').count(),0);
 await p.locator('#closeHistoryResult').click();
 await p.evaluate(()=>History2022View.openByElectionResult({title:'其他场次',message:'其他场次',rows:[]}));
 assert.equal(await box.count(),0);
 await p.locator('#closeHistoryResult').click();
 await p.evaluate(i=>HistoryWorkspace.openContestOverview(i),id);
 const overview=p.locator('#historyJianshiOverview');await overview.waitFor();
 assert.match(await overview.innerText(),/1,423/);
});

test('Dated village layers stay tied to election, county and displayed result on mobile and desktop',{timeout:120000},async t=>{
 for(const [office,year,county,date,width] of [['mayor',2014,'花莲县','2014-07',390],['president',2016,'台南市','2015-10',1440],['president',2020,'云林县','2019-11-21',390],['township',2022,'南投县','2022-11-18',1440]]){
  const p=await page(t,route(office,year,county),{width,height:930});
  const shape=p.locator('#villageMap path[data-unit]').first();await shape.waitFor();
  assert.ok((await p.locator('#villageBoundaryVersion').textContent()).includes(date));
  const id=await shape.getAttribute('data-unit');
  const u=await p.evaluate(id=>{const a=HistoryVillages.getData();return [a.units.find(x=>x.id===id).name,a.matches.get(id)?.name,a.geometryByCounty.values().next().value.status]},id);
  assert.equal(u[2],'historical_reference');assert.ok(u[1]);await shape.focus();await p.keyboard.press('Enter');
  const selected=p.locator('#villageMap path[data-unit="'+id+'"]');await selected.focus();await p.keyboard.press("Enter");await p.locator("#historyResultDialog[open]").waitFor({timeout:6000});assert.ok((await p.locator("#historyDialogTitle").innerText()).includes(u[0]));assert.ok(await p.locator("#historyDialogRows tr").count()>0);
  await p.screenshot({path:'artifacts/village-browser/dated-'+year+'.png'});await p.close()
 }
});
test('Offshore historical references preserve the merged Lienchiang units and Kinmen map',{timeout:90000},async t=>{
 for(const [year,county,ballot,n,combined] of [[2016,'连江县','regional',8,7],[2020,'连江县','party',9,8],[2016,'金门县','party',37,0],[2020,'澎湖县','mountain',96,0]]){
  const p=await page(t,route('legislative',year,county,ballot),{width:390,height:844});
  const paths=p.locator('#villageMap path[data-unit]');await paths.first().waitFor();
  assert.equal(await paths.count(),n);assert.equal(await p.locator('#villageMap path[data-combined-members]').count(),combined);
  assert.match(await p.locator('#villageBoundaryVersion').textContent(),year===2016?/2015-10/:/2019-11-21/);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  if(combined)assert.match(await p.locator('#villageMap path[data-combined-members]').first().getAttribute('aria-label'),/不拆票/);
  await p.locator('#villageMap').screenshot({path:'artifacts/village-browser/offshore-'+year+'-'+ballot+'.png'});await p.close()
 }
});
test('Majia historical dispute retains returns without coloring either disputed polygon',async t=>{
 for(const year of [2016,2020]){
  const p=await page(t,route('president',year,'屏东县'));
  await p.locator('#villageMap path[data-unit]').first().waitFor();
  assert.equal(await p.locator('#villageMap path[data-unit][aria-label*="排湾村"],#villageMap path[data-unit][aria-label*="三和村"]').count(),0);
  const evidence=p.locator('.village-source-info').getByText(/玛家乡三和村、排湾村的历史图形位置有疑义/);await evidence.waitFor({state:'attached',timeout:5000});assert.equal(await evidence.isVisible(),false);await p.close()
 }
});

async function assertEastCoastFreshColors(p,county,ballot){
 const receipt=JSON.parse(await readFile('reports/research-handoffs/20261222-yilan-taitung-polygon-replay.json','utf8'));
 const actual=await p.locator('#villageMap path[data-unit]').evaluateAll(xs=>Object.fromEntries(xs.map(path=>[path.dataset.unit,[path.getAttribute('fill'),path.getAttribute('d')]])));
 const additional=county==='10014'?JSON.parse(await readFile('reports/research-handoffs/20261222-taitung-pair-map/scope-receipt.json','utf8')).ballots[ballot].map(r=>r.unitId):[];
 for(const id of [...receipt.scopes[county+'-'+ballot].newUnitIds,...additional]){
  assert.ok(actual[id]&&actual[id][0]&&actual[id][0]!=='none'&&actual[id][1]?.startsWith('M'),id);
 }
}
test('Taitung 2026 Indigenous council village results color screened reference polygons only',{timeout:70000},async t=>{
 await Promise.all(['plains','mountain'].map(async(ballot,i)=>{
  const p=await page(t,route('council',2026,'台东县',ballot),i?{width:412,height:915}:{width:1440,height:950});
  const found=p.locator('#villageResultsSection tbody tr');
  await found.first().waitFor(); assert.ok(await found.count()>0);
  assert.equal(await p.locator('#villageBallot').inputValue(),ballot);
  await p.waitForFunction(()=>document.querySelectorAll('#villageMap path[data-unit]').length===139);
  const paths=await p.locator('#villageMap path[data-unit]').evaluateAll(xs=>xs.map(x=>x.dataset.unit));
  assert.equal(paths.filter(x=>/美農村|北源村/.test(x)).length,2);
  await assertEastCoastFreshColors(p,'10014',ballot);
  assert.match(await p.locator('#villageMap').getAttribute('aria-label'),/参考地图/);
 }));
});

test('Yilan 2026 Indigenous partial original returns use only screened dated reference',{timeout:70000},async t=>{
 await Promise.all(['plains','mountain'].map(async(ballot,i)=>{
  const p=await page(t,route('council',2026,'宜兰县',ballot),i?{width:412,height:915}:{width:1440,height:950});
  await p.locator('#villageResultsSection tbody tr').first().waitFor();
  assert.equal(await p.locator('#villageBallot').inputValue(),ballot);
  const singles=i?199:218,groups=i?13:4;
  await p.waitForFunction(([n,g])=>HistoryVillages.getData()?.matches.size===n&&HistoryVillages.getData()?.combined.size===g&&document.querySelectorAll('#villageMap path[data-unit]').length===n+g,[singles,groups]);
  assert.equal(await p.locator('#villageMap path[data-combined-members="2"]').count(),groups);
  const paths=await p.locator('#villageMap path[data-unit]').evaluateAll(xs=>xs.map(x=>x.dataset.unit));
  assert.ok(!paths.some(x=>/文化里|梅洲里|北成里/.test(x)));
  await assertEastCoastFreshColors(p,'10002',ballot);
  const ext=JSON.parse(await readFile('reports/research-handoffs/20261223-yilan-807-extension/proof.json','utf8')).candidate.filter(x=>x.ballot===ballot);
  assert.equal(ext.length,i?15:29);for(const x of ext)assert.ok(paths.includes(x.id),x.id);
  const data=JSON.parse(await readFile(`assets/village-elections/2026-council-${ballot}/10002.json`,'utf8'));
  const fresh=data.units.filter(x=>x.sourceId===`20261225-yilan-${ballot}-807-exact`);
  assert.equal(fresh.length,i?75:66); for(const x of fresh) assert.ok(paths.includes(x.id),x.id);
  assert.equal(await p.evaluate(()=>HistoryVillages.getData().units.reduce((n,u)=>n+u.statistics.valid_votes,0)),i?8237:1182);
  if(i)await assertOriginalPartialAndNewReferences(p,'10002',ballot,[209,199,10,8224],[212,199,13,8237]);
  assert.match(await p.locator('#villageYilan807Scope').textContent(),new RegExp((i?'山地199个单村及13个合报':'平地218个单村及4个合报')+'.*并非县或选区总票.*不是投票日法定边界.*整组着色、不拆票'));
  assert.match(await p.locator('#villageMap').getAttribute('aria-label'),/参考地图/);
 }));
});

test('Fuli election local browser shows all 13 historical reference villages and exact village detail', {timeout:65000}, async t=>{
 const p=await browser.newPage({viewport:{width:1440,height:930}});
 t.after(()=>p.close());
 await p.route('https://static.cloudflareinsights.com/**',r=>r.fulfill({body:''}));
 const errs=[];p.on('pageerror',x=>errs.push(x.message));
 const id='by:township:2023-06-18:花蓮县:富里鄉';
 await p.goto(base+'#/history/township/2023/'+encodeURIComponent('花莲县')+'?nature=by-election&byContest='+encodeURIComponent(id),{waitUntil:'domcontentloaded'});
 const scope=p.locator('#byElectionPrintedVillageReturns');
 const sum=scope.locator('summary');await sum.waitFor();assert.match(await sum.innerText(),/查看村里地图、得票与统计/);
 await sum.click();const marks=scope.locator('svg[data-by-village-reference] [data-reference-village]');
 await marks.first().waitFor();assert.equal(await marks.count(),13);
 assert.match(await scope.locator('.by-village-reference').innerText(),/非投票日法定界线/);
 const row=scope.locator('[aria-label="村里得票与投票统计"] table tbody tr');assert.equal(await row.count(),13);
 await marks.first().focus();await p.keyboard.press('End');
 let detail=scope.locator('[data-by-village-detail]');
 assert.match(await detail.innerText(),/学田村.*江东成 157 票.*有效票 253/);
 await marks.first().focus();await p.keyboard.press('Home');
 assert.match(await detail.innerText(),/吴江村.*刘文祥 83 票.*有效票 178/);
 await p.setViewportSize({width:390,height:844});
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
 assert.equal(await marks.count(),13);
 assert.deepEqual(errs,[]);
});

test('Reprojected historical geometry uses the same village code and renders its existing votes',{timeout:75000},async t=>{
 const p=await page(t,route('legislative',2020,'宜兰县','party'),{width:390,height:844});
 const unit=await p.evaluate(()=>Array.from(HistoryVillages.getData().matches).find(([i,g])=>g.id==='10002020022')?.[0]);
 assert.ok(unit);
 await p.selectOption('#villageTownFilter','10002020');
 const match=p.locator('#villageMap path[data-unit="'+unit+'"]');
 await match.waitFor();
 assert.match(await p.locator('#villageBoundaryVersion').textContent(),/2019-11-21/);
 assert.match(await match.getAttribute('d'),/\d+\.\d{4,5}/);
 assert.notEqual(await match.getAttribute('fill'),'#f3f5f1');
 await match.focus();await p.keyboard.press('Enter');
 assert.match(await p.locator('#villageDetail').textContent(),/信义里/);
});

test('Official precision repair works on the 2024 result map and current canvas',{timeout:75000},async t=>{
 const p=await page(t,route('president',2024,'台北市'),{width:1280,height:900});
 await p.selectOption('#villageTownFilter','63000120');
 const unit=await p.evaluate(()=>Array.from(HistoryVillages.getData().matches).find(([i,g])=>g.id==='63000120038')?.[0]);
 assert.ok(unit);
 const history=p.locator('#villageMap path[data-unit="'+unit+'"]');await history.waitFor();
 assert.match(await history.getAttribute('d'),/\d+\.\d{4,5}/);
 await history.focus();await p.keyboard.press('Enter');assert.match(await p.locator('#villageDetail').textContent(),/关渡里/);
 await p.goto(base+'#/free/county');await p.locator('#villageLevel').click();
 await p.locator('#county').selectOption('台北市');
 const canvas=p.locator('#regions path[data-region="63000120038"]');await canvas.waitFor();
 assert.match(await canvas.getAttribute('d'),/\d+\.\d{4,5}/);
});
test('Village 2018 island mayor results show verified tables with only corroborated shapes',{timeout:90000},async t=>{
 const p=await page(t,route('mayor',2018,'澎湖县'));
 for(const [county,code,count,votes] of [['澎湖县','10016',96,672],['金门县','09020',37,222]]){
  if(county==='金门县')await p.selectOption('#historyCounty',county);
  await p.waitForFunction((code)=>HistoryVillages.getData()?.shards[0]?.countyCode===code,code);
  assert.deepEqual(await p.evaluate(()=>{const d=HistoryVillages.getData();return [d.units.length,d.units.reduce((n,u)=>n+u.votes.length,0),d.matches.size,d.geometryByCounty.get(d.shards[0].countyCode).status]}),[count,votes,code==='09020'?37:93,'historical_reference']);
  await p.click('#villageView-results');
  assert.ok(await p.locator('#villageResultsSection table tbody tr').count()>0);
  assert.equal(await p.locator('#villageMap path[data-unit]').count(),code==='09020'?37:93);
  if(code==='10016'){
   const expected=['10016040001','10016040002','10016040005','10016040006','10016040007','10016040008','10016040009','10016040010','10016040011'];
   const actual=await p.evaluate(()=>{const d=HistoryVillages.getData(),m=d.matches;return [...m].filter(([u,f])=>f.townId==='10016040').map(([u,f])=>[f.id,f.exactElectionDayBoundary]).sort((a,b)=>a[0].localeCompare(b[0]));});
   assert.deepEqual(actual,expected.map(id=>[id,false]));
   for(const id of expected){const source='2018-mayor:'+id.slice(0,8)+'0'+id.slice(-3);assert.equal(await p.locator('#villageMap path[data-unit="'+source+'"]').count(),1);}
   for(const id of ['10016040003','10016040004','10016050009']){const source='2018-mayor:'+id.slice(0,8)+'0'+id.slice(-3);assert.equal(await p.locator('#villageMap path[data-unit="'+source+'"]').count(),0);}
  }
 }
});
test('Village 2018 Lienchiang mayor shows one village and eight joint returns without splitting',{timeout:90000},async t=>{
 const p=await page(t,route('mayor',2018,'连江县'));
 await p.waitForFunction(()=>HistoryVillages.getData()?.shards[0]?.countyCode==='09007');
 assert.deepEqual(await p.evaluate(()=>{
  const d=HistoryVillages.getData();
  return [d.units.length,d.units.filter(u=>u.unitType==='village').length,d.units.filter(u=>u.unitType==='combined').length,d.matches.size,d.combined.size,new Set([...d.combined.values()].flatMap(f=>f.memberIds).concat([...d.matches.values()].map(f=>f.id))).size,d.geometryByCounty.get('09007').status];
 }),[9,1,8,1,8,22,'historical_reference']);
 await p.click('#villageView-results');
 assert.ok(await p.locator('#villageResultsSection table tbody tr').count()>0);
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),9);

});
test('Village 2018 Hsinchu county mayor shows direct returns without certifying a later boundary',{timeout:90000},async t=>{
 const p=await page(t,route('mayor',2018,'新竹县'));
 await p.waitForFunction(()=>HistoryVillages.getData()?.shards[0]?.countyCode==='10004');
 assert.deepEqual(await p.evaluate(()=>{
  const d=HistoryVillages.getData();
  return [d.units.length,d.units.reduce((n,u)=>n+u.votes.length,0),d.matches.size,d.geometryByCounty.get('10004').status];
 }),[192,768,192,'historical_reference']);
 await p.click('#villageView-results');
 assert.ok(await p.locator('#villageResultsSection table tbody tr').count()>0);
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),192);
});
test('Village 2018 Yilan county mayor displays original returns and the corroborated dated reference, not a legal boundary',{timeout:90000},async t=>{
 const p=await page(t,route('mayor',2018,'宜兰县'));
 await p.waitForFunction(()=>HistoryVillages.getData()?.shards[0]?.countyCode==='10002');
 assert.deepEqual(await p.evaluate(()=>{
  const d=HistoryVillages.getData();
  const g=d.geometryByCounty.get('10002');
  return [d.units.length,d.units.reduce((n,u)=>n+u.votes.length,0),d.matches.size,g.status,g.date,g.exactElectionDayBoundary];
 }),[233,1165,233,'historical_reference','2018-11-30',false]);
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),233);
 await p.click('#villageView-results');
 assert.ok(await p.locator('#villageResultsSection table tbody tr').count()>0);
});
test('Village 2018 Pingtung county mayor displays original returns without substituting an older map',{timeout:90000},async t=>{
 const p=await page(t,route('mayor',2018,'屏东县'));
 await p.waitForFunction(()=>HistoryVillages.getData()?.shards[0]?.countyCode==='10013');
 assert.deepEqual(await p.evaluate(()=>{
  const d=HistoryVillages.getData();
  return [d.units.length,d.units.reduce((n,u)=>n+u.votes.length,0),d.matches.size,d.geometryByCounty.get('10013').status];
 }),[463,1389,461,'historical_reference']);
 await p.click('#villageView-results');
 assert.ok(await p.locator('#villageResultsSection table tbody tr').count()>0);
 assert.match(await p.locator('#villageResultsSection .village-result-list .village-actions').innerText(),/463 个统计单元 · 1,?389 条记录/);
 assert.equal(await p.locator('#villageNextPage').isEnabled(),true);
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),461);
});
test('Village 2018 New Taipei mayor displays original returns without substituting an older map',{timeout:90000},async t=>{
 const p=await page(t,route('mayor',2018,'新北市'));
 await p.waitForFunction(()=>HistoryVillages.getData()?.shards[0]?.countyCode==='65000');
 assert.deepEqual(await p.evaluate(()=>{
  const d=HistoryVillages.getData();
  return [d.units.length,d.units.reduce((n,u)=>n+u.votes.length,0),d.matches.size,d.geometryByCounty.get('65000').status];
 }),[1032,2064,1030,'historical_reference']);
 assert.deepEqual(await p.evaluate(()=>[...HistoryVillages.getData().matches.values()].filter(f=>['65000080016','65000110013','65000280001'].includes(f.id)).map(f=>f.id).sort()),['65000080016','65000110013','65000280001']);
 await p.click('#villageView-results');
 assert.ok(await p.locator('#villageResultsSection table tbody tr').count()>0);
 assert.match(await p.locator('#villageResultsSection .village-result-list .village-actions').innerText(),/1,?032 个统计单元 · 2,?064 条记录/);
 assert.equal(await p.locator('#villageNextPage').isEnabled(),true);
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),1030);
});

for(const [county,code,units,votes] of [['台北市','63000',456,2280],['花莲县','10015',176,528]]){
 test('Village 2018 '+(code==='63000'?'Taipei recount mayor':'Hualien county mayor')+' uses original sourced village results',{timeout:90000},async t=>{
  const p=await page(t,route('mayor',2018,county));
  await p.waitForFunction(c=>HistoryVillages.getData()?.shards[0]?.countyCode===c,code);
  const got=await p.evaluate(c=>{const d=HistoryVillages.getData();return [d.units.length,d.units.reduce((n,x)=>n+x.votes.length,0),d.matches.size,d.geometryByCounty.get(c).status]},code);
  assert.deepEqual(got,[units,votes,code==='63000'?454:176,'historical_reference']);
  await p.click('#villageView-results');
  assert.ok(await p.locator('#villageResultsSection tbody tr').count()>0);
  assert.equal(await p.locator('#villageCertifiedRecount').count(),code==='63000'?1:0);
  if(code==='63000')assert.match(await p.locator('#villageCertifiedRecount').textContent(),/验票后结果/);
  assert.equal(await p.locator('#villageMap path[data-unit]').count(),code==='63000'?454:176);
 });
}
test('Village 2022 township restored glyph labels color all 13 exact dated villages',{timeout:120000},async t=>{
 const cases=JSON.parse(await readFile('sources/villages/2022-township-glyph-map-acceptance.json','utf8')).claims;
 for(const [code,county] of [['10007','彰化县'],['10008','南投县'],['10009','云林县'],['10013','屏东县']]){
  const p=await page(t,route('township',2022,county));
  await p.waitForFunction(c=>HistoryVillages.getData()?.shards[0]?.countyCode===c,code);
  for(const x of cases.filter(k=>k.countyCode===code)){
   await p.selectOption('#villageTownFilter',x.townCode);
   const path=p.locator('#villageMap path[data-unit="'+x.unitId+'"]');await path.waitFor();
   const attr=await path.evaluate(el=>[el.getAttribute('fill'),el.getAttribute('aria-label')]);
   assert.ok(attr[0]&&attr[0]!=='none'&&attr[0]!=='transparent'&&attr[1].includes(x.displayLabel),JSON.stringify(attr));
   const state=await p.evaluate(id=>{const d=HistoryVillages.getData();return [d.matches.get(id)?.id,d.geometryByCounty.values().next().value?.date,d.units.find(u=>u.id===id)?.statistics.valid_votes]},x.unitId);
   assert.equal(state[0],x.geometryId);assert.equal(state[1],'2022-11-18');assert.ok(state[2]>0);
  }
 }
});
test('Village scope distinguishes complete county coverage from remaining row and boundary checks',{timeout:50000},async t=>{
 const p=await page(t,route('legislative',2020,'宜兰县','party')), scope=p.locator('#villagePartialCoverage');
 await scope.waitFor({state:"attached"});const msg=await scope.textContent();
 assert.match(msg,/22\/22 县市/);assert.doesNotMatch(msg,/其余县市待核|其他县市待核/);
 assert.match(msg,/合报|历史边界/);
 assert.equal(await p.locator('#historyCounty option').first().innerText(),'所有县市');
});
test('Village scope in combined mode reports coverage for each ballot independently',{timeout:50000},async t=>{
 const p=await page(t,route('legislative',2016,'连江县','all'),{width:390,height:844});
 const party=p.locator('.village-ballot-panel[data-village-ballot="party"]');
 const plains=p.locator('.village-ballot-panel[data-village-ballot="plains"]');
 await party.waitFor();await plains.waitFor();
 const coverage=ballot=>p.locator('.village-source-info [data-village-ballot-coverage="'+ballot+'"]');
 const msg=await coverage('party').textContent();
 assert.match(msg,/22\/22 县市/);assert.doesNotMatch(msg,/其余县市待核|其他县市待核/);
 assert.match(await coverage('plains').textContent(),/22\/22 县市.*部分合报、历史边界或个别字段仍待核/);assert.doesNotMatch(await coverage('plains').textContent(),/其余县市待核|其他县市待核/);
 const mountain=p.locator('.village-ballot-panel[data-village-ballot="mountain"]');await mountain.waitFor();
 assert.match(await coverage('mountain').textContent(),/22\/22 县市.*部分合报、历史边界或个别字段仍待核/);assert.doesNotMatch(await coverage('mountain').textContent(),/其余县市待核|其他县市待核/);
 for(const ballot of ['party','plains','mountain'])assert.equal(await coverage(ballot).isVisible(),false);
});

// Keep previous strict matches and unverified display-only shapes separate when a scoped early glyph source adds true matches.
async function assertEarlyCentralGlyphBrowser(p,shard,scope,pinned,oldCount,oldExtra){
 assert.equal(scope.oldSingles,oldCount);assert.equal(scope.oldGroups,0);assert.deepEqual(scope.rows.map(z=>[z.unit.id,z.geoId]),pinned);
 assert.equal(Object.keys(shard.historicalReferenceScope.unitCodes).length,oldCount);assert.deepEqual(Object.entries(shard.earlierCentralGlyphReference.unitCodes).sort(),pinned.slice().sort());
 const result=await p.evaluate(async({co,scope,pinned})=>{
  const d=HistoryVillages.getData(),C=HistoryVillageCore,s=d.shards.find(s=>s.countyCode===co),registry=await fetch('assets/village-geography.json').then(r=>r.json()),old={...s,earlierCentralGlyphReference:undefined},oldPlan=C.shardGeometrySelection(registry,old),f=C.usableVillageFeatures(old,(await Promise.all(oldPlan.files.map(x=>fetch(x).then(r=>{if(!r.ok)throw Error(x);return r.json()})))).flat()).filter(x=>x.county===s.county),m=C.shardReferenceMatches(old,f),g=C.shardCombinedReferences(old,f),display=C.displayLocations(old,oldPlan,f,m,g,registry),newIds=new Set(pinned.map(x=>x[0])),eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
  return {old:[m.size,display.size,g.size],current:[d.matches.size,d.displayOnly.size,d.combined.size],oldMatchesSame:eq([...m],[...d.matches].filter(([id])=>!newIds.has(id))),oldDisplaySame:eq([...display],[...d.displayOnly]),oldGroupsSame:eq([...g],[...d.combined]),oldPlanSame:eq(oldPlan,scope.oldPlan),planFiles:d.geometryByCounty.get(co).files,exact:d.geometryByCounty.get(co).exactElectionDayBoundary,oldNewExcluded:pinned.every(([id])=>!m.has(id)&&!display.has(id)&&!g.has(id)),allDisplayDisjoint:[...d.displayOnly.keys()].every(id=>!d.matches.has(id)&&!d.combined.has(id)),rows:scope.rows.map(z=>{const u=s.units.find(x=>x.id===z.unit.id),match=d.matches.get(u.id);return [eq(u,z.unit),match.id,match.nameOfficial,match.townId,match.sourceReportingKey,match.exactElectionDayBoundary,!d.displayOnly.has(u.id),!d.combined.has(u.id)]}),dom:[...document.querySelectorAll('#villageMap path[data-unit]')].map(el=>[el.dataset.unit,el.dataset.locationOnly==='true'])};
 },{co:shard.countyCode,scope,pinned});
 assert.deepEqual(result.old,[oldCount,oldExtra,0]);assert.deepEqual(result.current,[oldCount+pinned.length,oldExtra,0]);assert.ok(result.oldMatchesSame&&result.oldDisplaySame&&result.oldGroupsSame&&result.oldPlanSame&&result.oldNewExcluded&&result.allDisplayDisjoint);assert.equal(result.exact,false);assert.deepEqual(result.planFiles,[...scope.oldPlan.files,...(scope.extraFile?[scope.extraFile]:[])]);
 assert.deepEqual(result.rows,scope.rows.map(z=>[true,z.geoId,z.unit.nameOfficial,z.unit.townCode.replace(/^source:/,''),z.unit.originalReportingKey,false,true,true]));assert.equal(result.dom.length,oldCount+oldExtra+pinned.length);assert.equal(result.dom.filter(x=>x[1]).length,oldExtra);assert.equal(new Set(result.dom.map(x=>x[0])).size,result.dom.length);for(const [id] of pinned)assert.deepEqual(result.dom.find(x=>x[0]===id),[id,false]);
 for(const z of scope.rows){const u=z.unit;await p.selectOption('#villageTownFilter',u.townCode);const shape=p.locator('#villageMap path[data-unit="'+u.id+'"][tabindex="0"]');await shape.waitFor();assert.notEqual(await shape.getAttribute('data-location-only'),'true');const fill=await shape.getAttribute('fill');assert.ok(fill&&fill!=='none'&&fill!=='transparent');await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor({timeout:6000});assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));const got=await p.locator('#historyDialogRows tr').evaluateAll(rows=>rows.map(r=>Number(r.cells[5].textContent.replace(/,/g,'').trim())).sort((a,b)=>a-b));assert.deepEqual(got,u.votes.map(x=>x[1]).sort((a,b)=>a-b));assert.equal(got.reduce((a,b)=>a+b,0),u.statistics.valid_votes);await p.locator('#closeHistoryResult').click();}
}
for(const co of ['09020','10001','10005','10008','10009','10010','10015'])test('2002 regional council '+co+' new whole-village reference actually colors and opens original results',{timeout:90000},async t=>{
 const proof=JSON.parse(await readFile('reports/research-handoffs/20261223-2002-council-same-day-map-candidate.json','utf8')),shard=JSON.parse(await readFile('assets/village-elections/2002-council-regional/'+co+'.json','utf8')),sample=proof.counties[co].towns[0].rows[0],u=shard.units.find(x=>x.id===sample[0]),originalCount=Object.keys(shard.historicalReferenceScope.unitCodes).length;
 const additions=co==='10009'?{'01:009:05:017:0307':'10009180016','01:009:05:017:0308':'10009180021'}:{};
 if(co==='10009'){
  assert.equal(originalCount,180);
  assert.deepEqual(shard.earlierCentralGlyphReference.unitCodes,additions);
  assert.equal(shard.earlierCentralGlyphReference.exactElectionDayBoundary,false);
  for(const id of Object.keys(additions))assert.ok(!Object.hasOwn(shard.historicalReferenceScope.unitCodes,id));
 }
 const mapped=originalCount+Object.keys(additions).length;
 const p=await page(t,route('council',2002,shard.county,'regional'),co==='10009'?{width:430,height:850}:undefined);
 const extra=({"09020":0,10001:303,10005:99,10008:56,10009:175,10010:105,10015:46})[co];
 await p.waitForFunction(({co,mapped,extra})=>{const d=window.HistoryVillages?.getData();return d?.shards?.some(s=>s.countyCode===co&&s.year===2002)&&d.matches.size===mapped&&d.displayOnly.size===extra&&document.querySelectorAll('#villageMap path[data-unit]').length===mapped+extra&&document.querySelectorAll('#villageMap path[data-location-only=true]').length===extra},{co,mapped,extra});
 if(co==='10009')assert.deepEqual(await p.evaluate(ids=>ids.map(id=>HistoryVillages.getData().matches.get(id)?.id),Object.keys(additions)),Object.values(additions));
  if(co==='10009'){const glyph=JSON.parse(await readFile('reports/research-handoffs/20261227-2001-2002-central-glyph-reference/proof.json','utf8')).shards['10009:2002-council-regional'];assert.equal(originalCount,180);assert.equal(extra,175);await assertEarlyCentralGlyphBrowser(p,shard,glyph,[['01:009:05:017:0307','10009180016'],['01:009:05:017:0308','10009180021']],180,175);}
 assert.ok(await p.evaluate(()=>[...HistoryVillages.getData().displayOnly.keys()].every(id=>!HistoryVillages.getData().matches.has(id)&&!HistoryVillages.getData().combined.has(id))));
 const d=await p.evaluate(({co,id})=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get(co);return [d.matches.get(id)?.id,g.status,g.exactElectionDayBoundary]}, {co,id:u.id});assert.deepEqual(d,[sample[2],'historical_reference',false]);
 await p.selectOption('#villageTownFilter',u.townCode);const target=p.locator('#villageMap path[data-unit="'+u.id+'"]');await target.waitFor();await target.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));
 // Candidate popup contains vote rows, not the regional statistics overview.
 const rendered=await p.locator('#historyDialogRows tr').evaluateAll(rows=>rows.map(r=>Number(r.cells[5].textContent.replace(/,/g,'').trim())).sort((a,b)=>a-b));
 const original=u.votes.map(x=>x[1]).sort((a,b)=>a-b);assert.deepEqual(rendered,original);assert.equal(rendered.reduce((a,b)=>a+b,0),u.statistics.valid_votes);
});
async function verifyCurrentTaipei125(p,s,office){
 if(office==='township'){assert.equal(s.taipeiCounty2004to2005FiveTowns125Reference,undefined);return {prior:s,ids:[]};}
 const C=require('../history-village-core.js'),marker=s.taipeiCounty2004to2005FiveTowns125Reference,R=require('./helpers/taipei-five500-proof.cjs').verifyAndPriorTaipeiFive500(s,C),prior=R.shard,P=JSON.parse(await readFile(marker.proofFile,'utf8')),q=P.ballots[office==='national-assembly'?'assembly':office],rows=Object.entries(q.unitCodes),ids=rows.map(x=>x[0]);
 assert.equal(ids.length,125);assert.equal(new Set(ids).size,125);assert.deepEqual(marker.unitCodes,q.unitCodes);assert.deepEqual([q.oldRuntime.matched,q.oldRuntime.locations,q.newRuntime.matched,q.newRuntime.locations],office==='national-assembly'?[817,35,942,35]:[864,1,989,1]);
 const geometry=(await Promise.all(q.geometryFiles.map(async f=>JSON.parse(await readFile(f,'utf8'))))).flat();
 await p.waitForFunction(({office,m,l})=>{const d=HistoryVillages.getData();return d?.shards?.some(s=>s.countyCode==='10001'&&s.year===2005&&s.office===office)&&d.matches.size===m&&d.displayOnly.size===l&&document.querySelectorAll('#villageMap path[data-unit]').length===m+l},{office,m:q.newRuntime.matched,l:q.newRuntime.locations});
 const actual=await p.evaluate(({prior,oldGeo,geometry,rows})=>{const d=HistoryVillages.getData(),C=HistoryVillageCore,plan=C.shardGeometrySelection(d.registry,prior),b=C.shardReferenceMatches(prior,oldGeo),g=C.shardCombinedReferences(prior,oldGeo),l=C.displayLocations(prior,plan,oldGeo,b,g,d.registry),ids=new Set(rows.map(x=>x[0])),eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y),dom=[...document.querySelectorAll('#villageMap path[data-unit]')];
  return {before:[b.size,g.size,l.size],after:[d.matches.size,d.combined.size,d.displayOnly.size],oldMatches:eq([...b],[...d.matches].filter(([id])=>!ids.has(id))),oldGroups:eq([...g],[...d.combined]),oldLocations:eq([...l],[...d.displayOnly]),allDOM:dom.length,uniqueDOM:new Set(dom.map(x=>x.dataset.unit)).size,rows:rows.map(([id,code])=>{const u=d.shards.find(x=>x.countyCode==='10001'&&x.year===2005&&x.office===prior.office)?.units.find(x=>x.id===id),old=prior.units.find(x=>x.id===id),m=d.matches.get(id),f=geometry.find(x=>x.id===code),paths=dom.filter(x=>x.dataset.unit===id),el=paths[0];return [id,m?.id,m?.exactElectionDayBoundary,eq(u,old),!b.has(id)&&!g.has(id)&&!l.has(id),m?.d===f?.d,paths.length,el?.getAttribute('d')===f?.d,el?.dataset.locationOnly!=='true',!!el?.getAttribute('fill')&&!['none','transparent'].includes(el.getAttribute('fill')),!d.displayOnly.has(id)&&!d.combined.has(id)]})};
 },{prior,oldGeo:R.features,geometry,rows});
 assert.deepEqual(actual.before,[q.oldRuntime.matched,q.oldRuntime.groups,q.oldRuntime.locations]);assert.deepEqual(actual.after,[q.newRuntime.matched,q.newRuntime.groups,q.newRuntime.locations]);assert.ok(actual.oldMatches&&actual.oldGroups&&actual.oldLocations);assert.equal(actual.allDOM,q.newRuntime.matched+q.newRuntime.locations);assert.equal(actual.uniqueDOM,actual.allDOM);assert.deepEqual(actual.rows,rows.map(([id,code])=>[id,code,false,true,true,true,1,true,true,true,true]));return {prior,ids};
}
async function exact2005LocatorTransfer(s,office){
 const pins={council:['banqiao2005DisplayReference','2005-banqiao-council125','c3e8927b10094332c5e8a2eab3e239bf1e7f9f96d25856ae17ecb43885803176','27a6676fa6c18af631a223b1cc270c9a023f933c45ce5a70d53bd226580e2876','10001010',125,709,156],mayor:['ruifang2005DisplayReference','2005-ruifang-mayor30','5fac5a5ae2997ddfadd037e0fa4e4ac0695f781168e98f78a5d86a9bea18fe56','aca26859d6d4c816d0aee6de5900564e42429075e1996dcdd55cd52183e1e622','10001120',30,709,156],township:['sanchong2005DisplayReference','2005-sanchong-township118','3146752a38e23391e95eb727681b6868191d13e68e4d94b05cf7bd8efc1f84d3','981068339d1078c1dd3e87ebccff5fa8bc42c300ebb9d5df1ff62b89bd272b21','10001020',118,393,466],'national-assembly':['zhonghe2005DisplayReference','2005-zhonghe-assembly89','05ecca46ebcdaf48b93b4647057314bb8670215a32f06c21f40d184cf374647c','f2e3f8a0ae7d15e73a39379970ed874f07db8b36243918d50661f208a06c19c2','10001030',89,485,367]};
 const sequence=[pins[office]];
 if(office==='mayor')sequence.push(['banqiaoMayor2005DisplayReference','2005-banqiao-mayor125','0ed689d32c904214b1185882bd2a2f3dc38093dccb53ce4d7a660b43cc6064d6','aca26859d6d4c816d0aee6de5900564e42429075e1996dcdd55cd52183e1e622','10001010',125,709,156]);
 if(office==='council')sequence.push(['ruifangCouncil2005DisplayReference','2005-ruifang-council30','f21357c9f063c6de2a725a4daeb4d5d4bf501f6f8192a4163c1017d496d49cd4','1c160e2f76db88cc8d7fc788966b09d702a76fca3fcc411091f27810956e0ee5','10001120',30,834,31]);
 if(office==='national-assembly')sequence.push(['sanchongAssembly2005DisplayReference','2005-sanchong-assembly118','8f645e3b735b59624df56463ae00c33204d526d4f298b78d826f99c4a46b182b','b9fd4425921085928ef268314270af6657f337c1149319aa447c71a9d073c855','10001020',118,574,278]);
 if(office==='township')sequence.push(['banqiaoTownship2005DisplayReference','2005-banqiao-township125','bb852981fa7994252cb5094b4b5640ba201a5943c61aa7503d3b277f666d28b1','d1490ba70260575e6ff20ff1be58076c844e860b813bfb7de6b1583efd54cd54','10001010',125,511,348]);
 if(office==='national-assembly')sequence.push(['banqiaoAssembly2005DisplayReference','2005-banqiao-assembly125','a073a5f27e3823183ae7760cfe31895dc326875999cbac6e30aeb2d7a0e0d85a','39fd5f58f6de8d4cb7a67466e9b665d4ee174a3b4523c3a2bab92383314244f1','10001010',125,692,160]);
 if(office==='township')sequence.push(['zhongheTownship2005DisplayReference','2005-zhonghe-township89','e050e8fa39b5a7d1cd7ea9d100771494aa6c5ab482f562d860f7d1a07fe37f27','4f73dbb09717745d0a350de0d7815568c44d02ba4ce080181e68e7eaf9aaf980','10001030',89,636,223]);
 if(office==='township')sequence.push(['yongheTownship2005DisplayReference','2005-yonghe-township61','5082f96f2b0be57a7bdbda2e0c4dc95f7a9cab641d52e3e46ffb86b83ad4a097','0b7f5408e13dc21cda0c50bf26125959d8c08b33abefa5fc0b74e7a960f5ae1e','10001040',61,725,134]);
 if(office==='township')sequence.push(['shulinTownship2005DisplayReference','2005-shulin-township41','aeb1820e881f9035994d7b936a870fb5b3cd05ce774496e71d122e688fbb0cec','6a0fe2ab751ccf2d0776382b8defc4959eab025715d07e665fddf2d8458992bb','10001070',41,786,73]);
 if(office==='township')sequence.push(['ruifangTownship2005DisplayReference','2005-ruifang-township30','7d730e21e219c7a5fd837381784cce326dc39d1cec60ddbbf843f305b321e0b7','93b1581cc3021b61fc8280459418e30d0e25e0cecba530e7b42b023e76e4e8bb','10001120',30,827,32]);
 if(office==='township')sequence.push(['zhongheTopologyTownship2005DisplayReference','2005-zhonghe-township2-topology','36ad7f25b483cb6d8304395bb745c96b43a96a405adb3c79e7d31dc434b6e7ee','2dac9d72e96a5ec071701a669977e6e596beaf541b5b249044d34679f8e78cb3','10001030',2,857,2]);
 const sha=text=>createHash('sha256').update(text).digest('hex'),proofs=[];let current=s;
 for(const [key,name,digest,priorDigest,town,n,m,l] of [...sequence].reverse()){
  const path='reports/research-handoffs/'+(['banqiaoAssembly2005DisplayReference','zhongheTownship2005DisplayReference','yongheTownship2005DisplayReference','shulinTownship2005DisplayReference','ruifangTownship2005DisplayReference','zhongheTopologyTownship2005DisplayReference'].includes(key)?'20261230-':'20261229-')+name+'/proof.json',raw=await readFile(path,'utf8');assert.equal(sha(raw),digest);
  const proof=JSON.parse(raw),prior={...current},marker=prior[key];delete prior[key];const bare={...prior};if(key==='banqiaoMayor2005DisplayReference'){assert.ok(bare.ruifang2005DisplayReference);delete bare.ruifang2005DisplayReference;}
  assert.equal(sha(JSON.stringify(bare)+'\n'),priorDigest);assert.equal(marker.proofFile,path);assert.equal(marker.proofSHA256,digest);assert.deepEqual(marker.unitCodes,proof.unitCodes);
  assert.deepEqual([proof.year,proof.office,proof.ballot,proof.countyCode,proof.townCode,proof.exactElectionDayBoundary],[2005,office,office==='national-assembly'?'party':'regional','10001',town,false]);assert.deepEqual(proof.oldRuntime,{matched:m,groups:0,locations:l});assert.deepEqual(proof.expectedRuntime,{matched:m+n,groups:0,locations:l-n});assert.equal(proof.rows.length,n);assert.equal(new Set(proof.rows.map(r=>r.id)).size,n);assert.equal(Object.keys(proof.unitCodes).length,n);
  for(const r of proof.rows){const source=current.units.find(a=>a.id===r.id);assert.ok(source);assert.equal(source.townCode,town);assert.equal(source.nameOfficial,r.name);assert.equal(source.sourceCode,null);assert.equal(source.boundaryStatus,'missing');assert.equal(marker.unitCodes[r.id],r.mapId);assert.deepEqual(source.votes,r.votes);assert.deepEqual(source.statistics,r.statistics)}
  proofs.unshift(proof);current=prior;
 }
 const rows=proofs.flatMap(p=>p.rows),held=proofs.flatMap(p=>p.held.map(h=>({...h,townCode:p.townCode})));assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);assert.equal(new Set(rows.map(r=>r.mapId)).size,rows.length);if(office==='mayor'||office==='council')assert.equal(rows.length,155);if(office==='national-assembly')assert.equal(rows.length,332);if(office==='township')assert.equal(rows.length,466);
 return {proof:{rows,held,townCode:proofs[0].townCode},keys:sequence.map(q=>q[0]),prior:current};
}
async function assertWestNorth2005TaipeiBrowser(p,s){
 const proof=JSON.parse(await readFile('reports/research-handoffs/20261228-2004-2005-west-north-glyph12/proof.json','utf8')).shards['10001:2005-township-regional'],pinned=[["01:001:00:001:0026","10001010021"],["01:001:00:020:0843","10001280008"],["01:001:00:021:0872","10001120028"],["01:001:00:021:0873","10001120027"]];
 assert.deepEqual(proof.rows.map(z=>[z.unit.id,z.geoId]),pinned);assert.deepEqual(Object.entries(s.westNorth2004HistoricalReference.unitCodes),pinned);assert.deepEqual([proof.oldCounts.m,proof.oldCounts.g,proof.oldCounts.l],[389,0,466]);
 const pfXizhi="reports/research-handoffs/20261230-2005-xizhi-township43/proof.json",rawXizhi=await readFile(pfXizhi,'utf8'),xizhi=JSON.parse(rawXizhi),priorXizhi={...s};delete priorXizhi.xizhiTownship2005DisplayReference;
 const digestX=z=>createHash('sha256').update(z).digest('hex');assert.equal(digestX(rawXizhi),"2580e9c76d0000ab58236093bd89482ff243ebf1472c3f72188b1b7afccad7a5");assert.equal(digestX(JSON.stringify(priorXizhi)+'\n'),"9c4b085c43782bfff67745f1b5132184a44151bb89b740d9fa4b21ab0fa7dd34");assert.deepEqual(s.xizhiTownship2005DisplayReference.unitCodes,xizhi.unitCodes);assert.equal(xizhi.rows.length,43);
 const xizhiRows=xizhi.rows.map(r=>[r.id,r.mapId]),oldXizhi=(await Promise.all(xizhi.geometry.geometryFiles.slice(0,-1).map(async(file,i)=>{const raw=await readFile(file,'utf8');assert.equal(digestX(raw),xizhi.geometry.geometrySHA256s[i]);return JSON.parse(raw)}))).flat();
 const xizhiImmediate=await p.evaluate(({priorXizhi,oldXizhi,xizhiRows})=>{const d=HistoryVillages.getData(),C=HistoryVillageCore,plan=C.shardGeometrySelection(d.registry,priorXizhi),m=C.shardReferenceMatches(priorXizhi,oldXizhi),g=C.shardCombinedReferences(priorXizhi,oldXizhi),l=C.displayLocations(priorXizhi,plan,oldXizhi,m,g,d.registry);return {prior:[m.size,g.size,l.size],fullyUnmapped:xizhiRows.every(([id])=>!m.has(id)&&!g.has(id)&&!l.has(id)),current:xizhiRows.every(([id,map])=>d.matches.get(id)?.id===map&&d.matches.get(id)?.exactElectionDayBoundary===false&&!d.displayOnly.has(id)&&!d.combined.has(id))};},{priorXizhi,oldXizhi,xizhiRows});assert.deepEqual(xizhiImmediate,{prior:[947,0,0],fullyUnmapped:true,current:true});
 const pfWugu="reports/research-handoffs/20261230-2005-wugu-township17/proof.json",rawWugu=await readFile(pfWugu,'utf8'),wugu=JSON.parse(rawWugu),priorWugu={...priorXizhi};delete priorWugu.wuguTownship2005DisplayReference;
 const digestW=z=>createHash('sha256').update(z).digest('hex');assert.equal(digestW(rawWugu),"502d8c28e41d8e0ccebd15b18e9e9b6a17b0a27db9478e64a79da4fcd9766096");assert.equal(digestW(JSON.stringify(priorWugu)+'\n'),"be71fc12b96405fae2210dfd90a0d630e6206a4c9ede021a57ca60c4ee0fa5d8");assert.deepEqual(s.wuguTownship2005DisplayReference.unitCodes,wugu.unitCodes);assert.equal(wugu.rows.length,17);
 const wuguRows=wugu.rows.map(r=>[r.id,r.mapId]),oldWugu=(await Promise.all(wugu.geometry.geometryFiles.map(async(file,i)=>{const raw=await readFile(file,'utf8');assert.equal(digestW(raw),wugu.geometry.geometrySHA256s[i]);return JSON.parse(raw)}))).flat();
 const wuguImmediate=await p.evaluate(({priorWugu,oldWugu,wuguRows})=>{const d=HistoryVillages.getData(),C=HistoryVillageCore,plan=C.shardGeometrySelection(d.registry,priorWugu),m=C.shardReferenceMatches(priorWugu,oldWugu),g=C.shardCombinedReferences(priorWugu,oldWugu),l=C.displayLocations(priorWugu,plan,oldWugu,m,g,d.registry);return {prior:[m.size,g.size,l.size],fullyUnmapped:wuguRows.every(([id])=>!m.has(id)&&!g.has(id)&&!l.has(id)),current:wuguRows.every(([id,map])=>d.matches.get(id)?.id===map&&d.matches.get(id)?.exactElectionDayBoundary===false&&!d.displayOnly.has(id)&&!d.combined.has(id))};},{priorWugu,oldWugu,wuguRows});assert.deepEqual(wuguImmediate,{prior:[930,0,0],fullyUnmapped:true,current:true});
 const pfTaishan="reports/research-handoffs/20261230-2005-taishan-township13/proof.json",rawTaishan=await readFile(pfTaishan,'utf8'),taishan=JSON.parse(rawTaishan),priorTaishan={...priorWugu};delete priorTaishan.taishanTownship2005DisplayReference;
 const digestTa=z=>createHash('sha256').update(z).digest('hex');assert.equal(digestTa(rawTaishan),"487e2d9e3fef1c2194a55632f477736af1ca7e8a35fe8b7f6422b0138d6f1baa");assert.equal(digestTa(JSON.stringify(priorTaishan)+'\n'),"3e7b69c795f2b7b172af658502bee299fdecf01e8258dc54ccded6b7463e17f9");assert.deepEqual(s.taishanTownship2005DisplayReference.unitCodes,taishan.unitCodes);assert.equal(taishan.rows.length,13);
 const taishanRows=taishan.rows.map(r=>[r.id,r.mapId]),oldTaishan=(await Promise.all(taishan.geometry.geometryFiles.map(async(file,i)=>{const raw=await readFile(file,'utf8');assert.equal(digestTa(raw),taishan.geometry.geometrySHA256s[i]);return JSON.parse(raw)}))).flat();
 const taishanImmediate=await p.evaluate(({priorTaishan,oldTaishan,taishanRows})=>{const d=HistoryVillages.getData(),C=HistoryVillageCore,plan=C.shardGeometrySelection(d.registry,priorTaishan),m=C.shardReferenceMatches(priorTaishan,oldTaishan),g=C.shardCombinedReferences(priorTaishan,oldTaishan),l=C.displayLocations(priorTaishan,plan,oldTaishan,m,g,d.registry);return {prior:[m.size,g.size,l.size],fullyUnmapped:taishanRows.every(([id])=>!m.has(id)&&!g.has(id)&&!l.has(id)),current:taishanRows.every(([id,map])=>d.matches.get(id)?.id===map&&d.matches.get(id)?.exactElectionDayBoundary===false&&!d.displayOnly.has(id)&&!d.combined.has(id))};},{priorTaishan,oldTaishan,taishanRows});assert.deepEqual(taishanImmediate,{prior:[917,0,0],fullyUnmapped:true,current:true});
 const pfTamsui="reports/research-handoffs/20261230-2005-tamsui-township28/proof.json",rawTamsui=await readFile(pfTamsui,'utf8'),tamsui=JSON.parse(rawTamsui),priorTamsui={...priorTaishan};delete priorTamsui.tamsuiTownship2005DisplayReference;
 const digestT=z=>createHash('sha256').update(z).digest('hex');assert.equal(digestT(rawTamsui),"fd8e86c5aa60401d8ff1d02920b9895b2768c06f87de8edffb019242ba49b846");assert.equal(digestT(JSON.stringify(priorTamsui)+'\n'),"f81d1e574c8fcc57770b0380f71321d8d69a808d7864522f08afa246002b3480");assert.deepEqual(s.tamsuiTownship2005DisplayReference.unitCodes,tamsui.unitCodes);assert.equal(tamsui.rows.length,28);
 const tamsuiRows=tamsui.rows.map(r=>[r.id,r.mapId]),oldTamsui=(await Promise.all(tamsui.geometry.geometryFiles.slice(0,3).map(async(file,i)=>{const raw=await readFile(file,'utf8');assert.equal(digestT(raw),tamsui.geometry.geometrySHA256s[i]);return JSON.parse(raw)}))).flat();
 const tamsuiImmediate=await p.evaluate(({priorTamsui,oldTamsui,tamsuiRows})=>{const d=HistoryVillages.getData(),C=HistoryVillageCore,plan=C.shardGeometrySelection(d.registry,priorTamsui),m=C.shardReferenceMatches(priorTamsui,oldTamsui),g=C.shardCombinedReferences(priorTamsui,oldTamsui),l=C.displayLocations(priorTamsui,plan,oldTamsui,m,g,d.registry);return {prior:[m.size,g.size,l.size],fullyUnmapped:tamsuiRows.every(([id])=>!m.has(id)&&!g.has(id)&&!l.has(id)),current:tamsuiRows.every(([id,map])=>d.matches.get(id)?.id===map&&d.matches.get(id)?.exactElectionDayBoundary===false&&!d.displayOnly.has(id)&&!d.combined.has(id))};},{priorTamsui,oldTamsui,tamsuiRows});assert.deepEqual(tamsuiImmediate,{prior:[889,0,0],fullyUnmapped:true,current:true});
 const pf="reports/research-handoffs/20261230-2005-sanxia-township24/proof.json",rawSanxia=await readFile(pf,'utf8'),sanxia=JSON.parse(rawSanxia),priorSanxia={...priorTamsui};delete priorSanxia.sanxiaTownship2005DisplayReference;
 const digest=z=>createHash('sha256').update(z).digest('hex');assert.equal(digest(rawSanxia),"dc46a80cd19fc539b1651ee5231f73da2e2344ac84f3d29a41b9f9db11a55eb5");assert.equal(digest(JSON.stringify(priorSanxia)+'\n'),"14d9b7de46320927db1b33ce0cf166a87ba55575d26a6f828a5ea262916e2909");assert.deepEqual(s.sanxiaTownship2005DisplayReference.unitCodes,sanxia.unitCodes);assert.equal(sanxia.rows.length,24);
 const sanxiaRows=sanxia.rows.map(r=>[r.id,r.mapId]),oldSanxia=(await Promise.all(sanxia.geometry.geometryFiles.slice(0,2).map(async(file,i)=>{const raw=await readFile(file,'utf8');assert.equal(digest(raw),sanxia.geometry.geometrySHA256s[i]);return JSON.parse(raw)}))).flat();
 const sanxiaImmediate=await p.evaluate(({priorSanxia,oldSanxia,sanxiaRows})=>{const d=HistoryVillages.getData(),C=HistoryVillageCore,plan=C.shardGeometrySelection(d.registry,priorSanxia),m=C.shardReferenceMatches(priorSanxia,oldSanxia),g=C.shardCombinedReferences(priorSanxia,oldSanxia),l=C.displayLocations(priorSanxia,plan,oldSanxia,m,g,d.registry);return {prior:[m.size,g.size,l.size],fullyUnmapped:sanxiaRows.every(([id])=>!m.has(id)&&!g.has(id)&&!l.has(id)),current:sanxiaRows.every(([id,map])=>d.matches.get(id)?.id===map&&d.matches.get(id)?.exactElectionDayBoundary===false&&!d.displayOnly.has(id)&&!d.combined.has(id))};},{priorSanxia,oldSanxia,sanxiaRows});assert.deepEqual(sanxiaImmediate,{prior:[865,0,0],fullyUnmapped:true,current:true});
 const pinglinPath='reports/research-handoffs/20261230-2005-pinglin-township6/proof.json',pinglinRaw=await readFile(pinglinPath,'utf8'),pinglin=JSON.parse(pinglinRaw),marker=s.pinglinTownship2005DisplayReference,preNew={...priorSanxia};delete preNew.pinglinTownship2005DisplayReference;
 const sha=v=>createHash('sha256').update(v).digest('hex');assert.equal(sha(pinglinRaw),'c99c858f8f146ebcd5f97136777fc61ca8805cae1be7ca4380f8eec8d88d254a');assert.equal(sha(JSON.stringify(preNew)+'\n'),'f7e95586256f9c01a4ed8b9fe4fe8071ff25f3c46858e9e763282afd60a3b8ef');assert.equal(marker.proofSHA256,sha(pinglinRaw));assert.deepEqual(marker.unitCodes,pinglin.unitCodes);assert.equal(pinglin.summary.priorFullyUnmappedNotLocator,true);assert.deepEqual(pinglin.oldRuntime,{matched:859,groups:0,locations:0});assert.deepEqual(pinglin.expectedRuntime,{matched:865,groups:0,locations:0});assert.equal(pinglin.rows.length,6);
 const newRows=pinglin.rows.map(r=>[r.id,r.mapId]),newExactRows=[...pinned,...newRows,...sanxiaRows,...tamsuiRows,...taishanRows,...wuguRows,...xizhiRows],currentGeo=(await Promise.all(pinglin.geometry.geometryFiles.map(async (file,i)=>{const raw=await readFile(file,'utf8');assert.equal(sha(raw),pinglin.geometry.geometrySHA256s[i]);return JSON.parse(raw)}))).flat();for(const r of pinglin.rows){const u=s.units.find(x=>x.id===r.id);assert.equal(u.townCode,'10001200');assert.equal(u.nameOfficial,r.name);assert.equal(u.sourceCode,null);assert.equal(u.boundaryStatus,'missing');assert.deepEqual(u.votes,r.votes);assert.deepEqual(u.statistics,r.statistics);}
 const immediate=await p.evaluate(({preNew,currentGeo,newRows})=>{const d=HistoryVillages.getData(),C=HistoryVillageCore,plan=C.shardGeometrySelection(d.registry,preNew),m=C.shardReferenceMatches(preNew,currentGeo),g=C.shardCombinedReferences(preNew,currentGeo),l=C.displayLocations(preNew,plan,currentGeo,m,g,d.registry);return {prior:[m.size,g.size,l.size],fullyUnmapped:newRows.every(([id])=>!m.has(id)&&!g.has(id)&&!l.has(id)),current:newRows.every(([id,map])=>d.matches.get(id)?.id===map&&d.matches.get(id)?.exactElectionDayBoundary===false&&!d.displayOnly.has(id)&&!d.combined.has(id))};},{preNew,currentGeo,newRows});assert.deepEqual(immediate,{prior:[859,0,0],fullyUnmapped:true,current:true});
 const transfer=await exact2005LocatorTransfer(preNew,'township'),transferRows=transfer.proof.rows.map(r=>[r.id,r.mapId]);
 const oldGeo=JSON.parse(await readFile(proof.oldPlan.files[0],'utf8'));const result=await p.evaluate(({s,oldGeo,pinned,transferRows,keys})=>{const d=HistoryVillages.getData(),C=HistoryVillageCore,prior={...s};for(const key of keys)delete prior[key];delete prior.westNorth2004HistoricalReference;const plan=C.shardGeometrySelection(d.registry,prior),f=C.usableVillageFeatures(prior,oldGeo),m=C.shardReferenceMatches(prior,f),g=C.shardCombinedReferences(prior,f),l=C.displayLocations(prior,plan,f,m,g,d.registry),ids=new Set(pinned.map(x=>x[0])),transferred=new Set(transferRows.map(x=>x[0])),eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);return {old:[m.size,g.size,l.size],current:[d.matches.size,d.combined.size,d.displayOnly.size],oldExact:eq([...m],[...d.matches].filter(([id])=>!ids.has(id)&&!transferred.has(id))),groupsExact:eq([...g],[...d.combined]),locationExact:eq([...l].filter(([id])=>!transferred.has(id)),[...d.displayOnly]),transferExact:transferRows.every(([id,geo])=>!m.has(id)&&l.get(id)?.id===geo&&d.matches.get(id)?.id===geo&&d.matches.get(id)?.exactElectionDayBoundary===false&&!d.displayOnly.has(id)&&!d.combined.has(id)),newExact:[...d.matches].filter(([id])=>!m.has(id)&&!transferred.has(id)).map(([id,f])=>[id,f.id]),noOverlap:pinned.every(([id])=>!m.has(id)&&!g.has(id)&&!l.has(id)&&!d.combined.has(id)&&!d.displayOnly.has(id)&&d.matches.get(id)?.exactElectionDayBoundary===false),dom:[...document.querySelectorAll('#villageMap path[data-unit]')].map(el=>[el.dataset.unit,el.dataset.locationOnly==='true'])};},{s,oldGeo,pinned:newExactRows,transferRows,keys:[...transfer.keys,'pinglinTownship2005DisplayReference','sanxiaTownship2005DisplayReference','tamsuiTownship2005DisplayReference','taishanTownship2005DisplayReference','wuguTownship2005DisplayReference','xizhiTownship2005DisplayReference']});
 assert.deepEqual(result.old,[389,0,466]);assert.deepEqual(result.current,[990,0,0]);assert.ok(result.oldExact&&result.groupsExact&&result.locationExact&&result.noOverlap&&result.transferExact);assert.deepEqual(result.newExact,newExactRows);assert.equal(result.dom.length,990);assert.equal(new Set(result.dom.map(x=>x[0])).size,990);assert.equal(result.dom.filter(x=>x[1]).length,0);for(const [id]of [...newExactRows,...transferRows])assert.deepEqual(result.dom.find(x=>x[0]===id),[id,false]);for(const z of proof.rows){const u=s.units.find(x=>x.id===z.unit.id);assert.deepEqual(u,z.unit);const actual=await p.evaluate(id=>{const d=HistoryVillages.getData(),u=d.units.find(x=>x.id===id);return [u.votes,u.statistics]},u.id);assert.deepEqual(actual,[u.votes,u.statistics]);}
}
async function assertWestNorth2005MayorTaipeiBrowser(p,s,laterIds){
 const proof=JSON.parse(await readFile('reports/research-handoffs/20261228-2004-2005-regional-mayor-glyph8/proof.json','utf8')).shards['10001:2005-mayor-regional'],pinned=[["10:001:00:120:0872","10001120028"],["10:001:00:120:0873","10001120027"],["10:001:00:280:0843","10001280008"]];
 assert.deepEqual(proof.rows.map(z=>[z.unit.id,z.geoId]),pinned);assert.deepEqual(Object.entries(s.westNorthLegislativeMayorReference.unitCodes),pinned);assert.deepEqual([proof.oldCounts.m,proof.oldCounts.g,proof.oldCounts.l],[706,0,156]);
 const transfer=await exact2005LocatorTransfer(s,'mayor'),transferRows=transfer.proof.rows.map(r=>[r.id,r.mapId]);
 const oldGeo=JSON.parse(await readFile(proof.oldPlan.files[0],'utf8'));const result=await p.evaluate(({s,oldGeo,pinned,transferRows,keys,laterIds})=>{const current=HistoryVillages.getData(),idsLater=new Set(laterIds),d={...current,matches:new Map([...current.matches].filter(([id])=>!idsLater.has(id)))},C=HistoryVillageCore,prior={...s};for(const key of keys)delete prior[key];delete prior.westNorthLegislativeMayorReference;const plan=C.shardGeometrySelection(d.registry,prior),f=C.usableVillageFeatures(prior,oldGeo),m=C.shardReferenceMatches(prior,f),g=C.shardCombinedReferences(prior,f),l=C.displayLocations(prior,plan,f,m,g,d.registry),ids=new Set(pinned.map(x=>x[0])),transferred=new Set(transferRows.map(x=>x[0])),eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);return {old:[m.size,g.size,l.size],current:[d.matches.size,d.combined.size,d.displayOnly.size],oldExact:eq([...m],[...d.matches].filter(([id])=>!ids.has(id)&&!transferred.has(id))),groupsExact:eq([...g],[...d.combined]),locationExact:eq([...l].filter(([id])=>!transferred.has(id)),[...d.displayOnly]),transferExact:transferRows.every(([id,geo])=>!m.has(id)&&l.get(id)?.id===geo&&d.matches.get(id)?.id===geo&&d.matches.get(id)?.exactElectionDayBoundary===false&&!d.displayOnly.has(id)&&!d.combined.has(id)),newExact:[...d.matches].filter(([id])=>!m.has(id)&&!transferred.has(id)).map(([id,f])=>[id,f.id]),noOverlap:pinned.every(([id])=>!m.has(id)&&!g.has(id)&&!l.has(id)&&!d.combined.has(id)&&!d.displayOnly.has(id)&&d.matches.get(id)?.exactElectionDayBoundary===false),dom:[...document.querySelectorAll('#villageMap path[data-unit]')].filter(el=>!idsLater.has(el.dataset.unit)).map(el=>[el.dataset.unit,el.dataset.locationOnly==='true'])};},{s,oldGeo,pinned,transferRows,keys:transfer.keys,laterIds});
 assert.deepEqual(result.old,[706,0,156]);assert.deepEqual(result.current,[864,0,1]);assert.ok(result.oldExact&&result.groupsExact&&result.locationExact&&result.noOverlap&&result.transferExact);assert.deepEqual(result.newExact,pinned);assert.equal(result.dom.length,865);assert.equal(new Set(result.dom.map(x=>x[0])).size,865);assert.equal(result.dom.filter(x=>x[1]).length,1);for(const [id]of [...pinned,...transferRows])assert.deepEqual(result.dom.find(x=>x[0]===id),[id,false]);for(const z of proof.rows){const u=s.units.find(x=>x.id===z.unit.id);assert.deepEqual(u,z.unit);const actual=await p.evaluate(id=>{const d=HistoryVillages.getData(),u=d.units.find(x=>x.id===id);return [u.votes,u.statistics]},u.id);assert.deepEqual(actual,[u.votes,u.statistics]);}
}
async function assertWestNorth2005AssemblyTaipeiBrowser(p,s,laterIds){
 const proof=JSON.parse(await readFile('reports/research-handoffs/20261228-2005-assembly-party-glyph5/proof.json','utf8')).shards['10001:2005-national-assembly-party'],pinned=[["03:001:00:014:0833","10001120028"],["03:001:00:014:0834","10001120027"],["03:001:00:028:1007","10001280008"]];
 assert.deepEqual(proof.rows.map(z=>[z.unit.id,z.geoId]),pinned);assert.deepEqual(Object.entries(s.westNorthNationalAssemblyReference.unitCodes),pinned);assert.deepEqual([proof.oldCounts.m,proof.oldCounts.g,proof.oldCounts.l],[482,0,367]);
 const transfer=await exact2005LocatorTransfer(s,'national-assembly'),transferRows=transfer.proof.rows.map(r=>[r.id,r.mapId]);
 const oldGeo=JSON.parse(await readFile(proof.oldPlan.files[0],'utf8'));const result=await p.evaluate(({s,oldGeo,pinned,transferRows,keys,laterIds})=>{const current=HistoryVillages.getData(),idsLater=new Set(laterIds),d={...current,matches:new Map([...current.matches].filter(([id])=>!idsLater.has(id)))},C=HistoryVillageCore,prior={...s};for(const key of keys)delete prior[key];delete prior.westNorthNationalAssemblyReference;const plan=C.shardGeometrySelection(d.registry,prior),f=C.usableVillageFeatures(prior,oldGeo),m=C.shardReferenceMatches(prior,f),g=C.shardCombinedReferences(prior,f),l=C.displayLocations(prior,plan,f,m,g,d.registry),ids=new Set(pinned.map(x=>x[0])),transferred=new Set(transferRows.map(x=>x[0])),eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);return {old:[m.size,g.size,l.size],current:[d.matches.size,d.combined.size,d.displayOnly.size],oldExact:eq([...m],[...d.matches].filter(([id])=>!ids.has(id)&&!transferred.has(id))),groupsExact:eq([...g],[...d.combined]),locationExact:eq([...l].filter(([id])=>!transferred.has(id)),[...d.displayOnly]),transferExact:transferRows.every(([id,geo])=>!m.has(id)&&l.get(id)?.id===geo&&d.matches.get(id)?.id===geo&&d.matches.get(id)?.exactElectionDayBoundary===false&&!d.displayOnly.has(id)&&!d.combined.has(id)),newExact:[...d.matches].filter(([id])=>!m.has(id)&&!transferred.has(id)).map(([id,f])=>[id,f.id]),noOverlap:pinned.every(([id])=>!m.has(id)&&!g.has(id)&&!l.has(id)&&!d.combined.has(id)&&!d.displayOnly.has(id)&&d.matches.get(id)?.exactElectionDayBoundary===false),dom:[...document.querySelectorAll('#villageMap path[data-unit]')].filter(el=>!idsLater.has(el.dataset.unit)).map(el=>[el.dataset.unit,el.dataset.locationOnly==='true'])};},{s,oldGeo,pinned,transferRows,keys:transfer.keys,laterIds});
 assert.deepEqual(result.old,[482,0,367]);assert.deepEqual(result.current,[817,0,35]);assert.ok(result.oldExact&&result.groupsExact&&result.locationExact&&result.noOverlap&&result.transferExact);assert.deepEqual(result.newExact,pinned);assert.equal(result.dom.length,852);assert.equal(new Set(result.dom.map(x=>x[0])).size,852);assert.equal(result.dom.filter(x=>x[1]).length,35);for(const [id]of [...pinned,...transferRows])assert.deepEqual(result.dom.find(x=>x[0]===id),[id,false]);for(const z of proof.rows){const u=s.units.find(x=>x.id===z.unit.id);assert.deepEqual(u,z.unit);const actual=await p.evaluate(id=>{const d=HistoryVillages.getData(),u=d.units.find(x=>x.id===id);return [u.votes,u.statistics]},u.id);assert.deepEqual(actual,[u.votes,u.statistics]);}
}
test('2005 Jinshan township all 15 newly mapped villages and original vote popup',{timeout:90000},async t=>{
 const proof=JSON.parse(await readFile('reports/research-handoffs/20261223-2005-jinshan-same-day-town-map.json','utf8')),s=JSON.parse(await readFile('assets/village-elections/2005-township-regional/10001.json','utf8')),p=await page(t,route('township',2005,s.county));
 await p.waitForFunction(()=>{const d=window.HistoryVillages?.getData();return d?.shards?.some(s=>s.countyCode==='10001'&&s.year===2005)&&d.matches.size===990&&d.displayOnly.size===0&&document.querySelectorAll('#villageMap path[data-unit]').length===990&&document.querySelectorAll('#villageMap path[data-location-only=true]').length===0});
 await assertWestNorth2005TaipeiBrowser(p,s);await p.selectOption('#villageTownFilter',proof.townCode);await p.waitForFunction(()=>document.querySelectorAll('#villageMap path[data-unit]').length===15);const u=s.units.find(x=>x.id===proof.rows[0].townshipId),target=p.locator('#villageMap path[data-unit="'+u.id+'"]');await target.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();const detail=(await p.locator('#historyResultDialog').innerText()).replace(/,/g,'');assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));for(const v of u.votes)assert.ok(detail.includes(String(v[1])),detail);
});

test('2016 newly verified indigenous direct returns show scoped historic reference colors',{timeout:90000},async t=>{
 for(const [county,ballot,count] of [['新竹县','plains',184],['高雄市','mountain',332]]){
  const p=await page(t,route('legislative',2016,county,ballot),{width:390,height:844});
  await p.locator('#villageMap path[data-unit]').first().waitFor();
  assert.equal(await p.evaluate(()=>HistoryVillages.getData().matches.size),count);
  assert.match(await p.locator('#villageBoundaryVersion').textContent(),/2015-10/);
  const sample=await p.evaluate(()=>{const a=HistoryVillages.getData();return a.units.find(u=>u.statistics.valid_votes>0&&a.matches.has(u.id))});
  await p.selectOption('#villageTownFilter',sample.townCode);
  const shape=p.locator('#villageMap path[data-unit="'+sample.id+'"][tabindex="0"]');await shape.waitFor();await shape.focus();await p.keyboard.press('Enter');
  await p.locator('#historyResultDialog[open]').waitFor({timeout:6000});assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(sample.name));assert.ok(await p.locator('#historyDialogRows tr').count()>0);await p.close();
 }
});

test('2016 Indigenous offshore returns render only explicit whole groups and seven single Penghu villages',{timeout:120000},async t=>{
 const proof=JSON.parse(await readFile('reports/research-handoffs/20261225-penghu2016-indigenous-whole-groups/proof.json','utf8'));
 for(const [county,ballot,n,combined] of [['金门县','plains',6,6],['澎湖县','plains',15,8],['澎湖县','mountain',15,8]]){
  const p=await page(t,route('legislative',2016,county,ballot),{width:390,height:844});
  const paths=p.locator('#villageMap path[data-unit]');await paths.first().waitFor();
  assert.equal(await paths.count(),n);assert.equal(await p.locator('#villageMap path[data-combined-members]').count(),combined);
  assert.match(await p.locator('#villageBoundaryVersion').textContent(),/2015-10/);
  assert.match(await p.locator('#villageMap path[data-combined-members]').first().getAttribute('aria-label'),/不拆票/);
  if(county==='澎湖县'){
   assert.equal(await p.evaluate(()=>HistoryVillages.getData().matches.size),7);
   for(const row of proof.cases[ballot+'-10016']){
    const group=p.locator('#villageMap path[data-unit="'+row.id+'"][data-combined-members]');assert.equal(await group.count(),1);assert.match(await group.getAttribute('aria-label'),/不拆票/);
   }
  }
  await p.close();
 }
 const ta=JSON.parse(await readFile('reports/research-handoffs/20261225-indigenous2016-chiayi-hsinchu-tainan-groups/proof.json','utf8'));
 for(const ballot of ['plains','mountain']){
  const p=await page(t,route('legislative',2016,'台南市',ballot),{width:390,height:844});
  await p.waitForFunction(()=>HistoryVillages.getData()?.combined?.size===5);
  assert.equal(await p.evaluate(()=>HistoryVillages.getData().matches.size),ta.views['67000'].oldSingles);
  assert.match(await p.locator('#villageBoundaryVersion').textContent(),/2015-10/);
  for(const row of ta.cases[ballot+'-67000']){
   const path=p.locator('#villageMap path[data-unit="'+row.id+'"][data-combined-members]');assert.equal(await path.count(),1);assert.match(await path.getAttribute('aria-label'),/不拆票/);
  }
  await p.close();
 }
});

test('1997 and 2001 mayor partial verified village scopes color only supported complete town rosters',{timeout:90000},async t=>{
 for(const [year,county,count] of [[1997,'金门县',30],[2001,'彰化县',205]]){
  const p=await page(t,route('mayor',year,county),{width:390,height:844});
  const paths=p.locator('#villageMap path[data-unit]');await paths.first().waitFor();
  assert.equal(await p.evaluate(()=>HistoryVillages.getData().matches.size),count);
  assert.match(await p.locator('#villageBoundaryVersion').textContent(),/2011-01/);
  if(year===2001){const shard=JSON.parse(await readFile('assets/village-elections/2001-mayor-regional/10007.json','utf8')),glyph=JSON.parse(await readFile('reports/research-handoffs/20261227-2001-2002-central-glyph-reference/proof.json','utf8')).shards['10007:2001-mayor-regional'];await assertEarlyCentralGlyphBrowser(p,shard,glyph,[['nccu:2001:10007:source:10007150:3760b781ae434c95','10007150013'],['nccu:2001:10007:source:10007150:65d1ad28bab0c72b','10007150020'],['nccu:2001:10007:source:10007150:b1cf954b9cab94dc','10007150014'],['nccu:2001:10007:source:10007150:22e3c45418985d5f','10007150012']],201,0);}
  const sample=await p.evaluate(()=>{const a=HistoryVillages.getData();return a.units.find(u=>u.statistics.valid_votes>0&&a.matches.has(u.id))});await p.selectOption('#villageTownFilter',sample.townCode);const shape=p.locator('#villageMap path[data-unit="'+sample.id+'"][tabindex="0"]');await shape.waitFor();await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor({timeout:6000});assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(sample.name));await p.close();
 }
});


test('Taichung 2005 display-only locations never count as verified historical matches',{timeout:90000},async t=>{
 const p=await page(t,route('mayor',2005,'台中市'));
 await p.waitForFunction(()=>{const d=window.HistoryVillages?.getData();return d?.shards?.some(s=>s.countyCode==='10019'&&s.year===2005)&&d.matches.size===185&&d.displayOnly.size===24&&document.querySelectorAll('#villageMap path[data-unit]').length===209&&document.querySelectorAll('#villageMap path[data-location-only=true]').length===24});
 const u=await p.evaluate(()=>{const d=HistoryVillages.getData();return d.units.find(x=>x.town==='西区'&&x.name==='三民里'&&d.displayOnly.has(x.id)&&!d.matches.has(x.id))});assert.ok(u);
 await p.selectOption('#villageTownFilter',u.townCode);const el=p.locator('#villageMap path[data-unit="'+u.id+'"][data-location-only=true]');await el.waitFor();assert.match(await el.getAttribute('aria-label'),/当届边界未核实/);await el.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));
});

test('2005 four office newly displayable reference maps render original vote popups',{timeout:180000},async t=>{
 const proof=JSON.parse(await readFile('reports/research-handoffs/20261224-2005-four-offices-roster-maps/proof.json','utf8'));
 for(const [office,year,ballot] of [['mayor',2006,'regional'],['council',2006,'regional'],['township',2005,'regional'],['national-assembly',2005,'party']]){
  const file=Object.keys(proof.files).find(p=>p.includes('2005-'+office+'-')&&p.endsWith('/10001.json')),x=proof.files[file],d=JSON.parse(await readFile(file,'utf8')),u=d.units.find(u=>x.newlyDisplayableIds.includes(u.id)&&u.statistics.valid_votes>0);assert.ok(u);
  const target='#/history/'+office+'/'+year+'/'+encodeURIComponent(d.county)+'?level=village&villageBallot='+ballot,p=await page(t,target);
  const gained=office==='township'?4:office==='mayor'||office==='national-assembly'||office==='council'?3:0;if(office==='township')assert.deepEqual(x.afterRuntime,{strict:389,displayOnly:466,total:855});if(office==='mayor')assert.deepEqual(x.afterRuntime,{strict:706,displayOnly:156,total:862});if(office==='national-assembly')assert.deepEqual(x.afterRuntime,{strict:482,displayOnly:367,total:849});
  let transferred=0,banqiao=null;const freshRows=[],freshHeld=[],later=await verifyCurrentTaipei125(p,d,office),locatorShard={...later.prior};
  if(office==='council')assert.deepEqual(x.afterRuntime,{strict:706,displayOnly:156,total:862});
  // New historical references were fully unmapped, not old locator transfers.
  if(office==='township'){
   const freshSpecs=[["pinglinTownship2005DisplayReference","2005-pinglin-township6","c99c858f8f146ebcd5f97136777fc61ca8805cae1be7ca4380f8eec8d88d254a","10001200",6,1],["sanxiaTownship2005DisplayReference","2005-sanxia-township24","dc46a80cd19fc539b1651ee5231f73da2e2344ac84f3d29a41b9f9db11a55eb5","10001090",24,2],["tamsuiTownship2005DisplayReference","2005-tamsui-township28","fd8e86c5aa60401d8ff1d02920b9895b2768c06f87de8edffb019242ba49b846","10001100",28,5],["taishanTownship2005DisplayReference","2005-taishan-township13","487e2d9e3fef1c2194a55632f477736af1ca7e8a35fe8b7f6422b0138d6f1baa","10001160",13,2],["wuguTownship2005DisplayReference","2005-wugu-township17","502d8c28e41d8e0ccebd15b18e9e9b6a17b0a27db9478e64a79da4fcd9766096","10001150",17,2],["xizhiTownship2005DisplayReference","2005-xizhi-township43","2580e9c76d0000ab58236093bd89482ff243ebf1472c3f72188b1b7afccad7a5","10001110",43,3]];
   for(const [key,name,digest,town,n,heldCount] of freshSpecs){
    const path='reports/research-handoffs/20261230-'+name+'/proof.json',raw=await readFile(path,'utf8'),fresh=JSON.parse(raw),marker=locatorShard[key];
    assert.equal(createHash('sha256').update(raw).digest('hex'),digest);assert.equal(marker.proofFile,path);assert.equal(marker.proofSHA256,digest);assert.equal(marker.exactElectionDayBoundary,false);assert.deepEqual(marker.unitCodes,fresh.unitCodes);
    assert.deepEqual([fresh.year,fresh.office,fresh.ballot,fresh.countyCode,fresh.townCode,fresh.exactElectionDayBoundary],[2005,'township','regional','10001',town,false]);assert.equal(fresh.summary.priorFullyUnmappedNotLocator,true);
    assert.equal(fresh.rows.length,n);assert.equal(Object.keys(fresh.unitCodes).length,n);assert.equal(fresh.held.length,heldCount);
    for(const r of fresh.rows){const u=d.units.find(z=>z.id===r.id);assert.ok(u);assert.equal(u.townCode,town);assert.equal(u.nameOfficial,r.name);assert.equal(u.sourceCode,null);assert.equal(u.boundaryStatus,'missing');assert.equal(fresh.unitCodes[r.id],r.mapId);assert.deepEqual(u.votes,r.votes);assert.deepEqual(u.statistics,r.statistics);}
    for(const h of fresh.held){const u=d.units.find(z=>z.id===h.id);assert.ok(u);assert.equal(u.townCode,town);assert.equal(u.nameOfficial,h.name);assert.ok(!Object.hasOwn(fresh.unitCodes,h.id));}
    freshRows.push(...fresh.rows);freshHeld.push(...fresh.held);delete locatorShard[key];
   }
   assert.equal(freshRows.length,131);assert.equal(new Set(freshRows.map(r=>r.id)).size,131);assert.equal(new Set(freshRows.map(r=>r.mapId)).size,131);assert.equal(freshHeld.length,15);assert.equal(new Set(freshHeld.map(h=>h.id)).size,15);
  }
  const freshCount=freshRows.length;
  if(['mayor','council','township','national-assembly'].includes(office)){banqiao=(await exact2005LocatorTransfer(locatorShard,office)).proof;transferred=banqiao.rows.length;}
  if(office==='township')assert.equal(transferred,466);
  await p.waitForFunction(n=>HistoryVillages.getData()?.matches?.size===n&&HistoryVillages.getData()?.shards?.some(s=>s.countyCode==='10001'&&s.year===2005),x.afterRuntime.strict+gained+transferred+freshCount+later.ids.length);
  const actual=await p.evaluate(ids=>{const d=HistoryVillages.getData(),later=new Set(ids);return [[...d.matches].filter(([id])=>!later.has(id)).length,d.displayOnly.size,[...document.querySelectorAll('#villageMap path[data-unit]')].filter(el=>!later.has(el.dataset.unit)).length]},later.ids);
  assert.deepEqual(actual,[x.afterRuntime.strict+gained+transferred+freshCount,x.afterRuntime.displayOnly-transferred,x.afterRuntime.total+gained+freshCount]);assert.equal(await p.locator('#villageMap path[data-location-only=true]').count(),x.afterRuntime.displayOnly-transferred);
  if(banqiao){
   const actualRows=await p.evaluate(rows=>{const d=HistoryVillages.getData(),paths=new Map;for(const el of document.querySelectorAll('#villageMap path[data-unit]')){const id=el.dataset.unit;if(!paths.has(id))paths.set(id,[]);paths.get(id).push(el)}return rows.map(r=>{const m=d.matches.get(r.id),el=paths.get(r.id)?.[0];return [r.id,m?.id,m?.nameOfficial,m?.sourceReportingKey,m?.exactElectionDayBoundary,m?.geoOriginalId,!d.displayOnly.has(r.id),!d.combined.has(r.id),paths.get(r.id)?.length??0,el?.dataset.locationOnly!=='true',!!el?.getAttribute('fill')&&!['none','transparent'].includes(el.getAttribute('fill'))]})},[...banqiao.rows,...freshRows]);
   assert.deepEqual(actualRows,[...banqiao.rows,...freshRows].map(r=>[r.id,r.mapId,r.name,d.units.find(u=>u.id===r.id).originalReportingKey,false,r.geoOriginalId,true,true,1,true,true]));
   // The older Zhonghe89 proof explicitly held these two geometry-only cases.
   // The exact later topology proof resolves those original rows, not the remaining glyph aliases.
   const topologyResolved=[['01:001:00:002:0163','秀景里','10001030030','65000030030'],['01:001:00:002:0177','景南里','10001030040','65000030040']];
   if(office==='township'){
    const marker=d.zhongheTopologyTownship2005DisplayReference,proofPath='reports/research-handoffs/20261230-2005-zhonghe-township2-topology/proof.json',raw=await readFile(proofPath,'utf8'),topology=JSON.parse(raw),digest='36ad7f25b483cb6d8304395bb745c96b43a96a405adb3c79e7d31dc434b6e7ee';
    assert.equal(createHash('sha256').update(raw).digest('hex'),digest);assert.equal(marker.proofFile,proofPath);assert.equal(marker.proofSHA256,digest);assert.equal(marker.exactElectionDayBoundary,false);
    assert.deepEqual(topology.rows.map(r=>[r.id,r.name,r.mapId,r.geoOriginalId]),topologyResolved);assert.deepEqual(marker.unitCodes,Object.fromEntries(topologyResolved.map(([id,,mapId])=>[id,mapId])));
    assert.deepEqual(topology.held.map(h=>[h.id,h.name]),[['01:001:00:002:0140','瓦窯里'],['01:001:00:002:0197','灰窯里']]);
    assert.deepEqual(banqiao.held.filter(h=>topologyResolved.some(r=>r[0]===h.id)).map(h=>[h.id,h.name,h.townCode]),topologyResolved.map(([id,name])=>[id,name,'10001030']));
   }
   for(const h of banqiao.held){const rows=d.units.filter(u=>h.id?u.id===h.id:u.townCode===(h.townCode||banqiao.townCode)&&u.nameOfficial===h.name);assert.equal(rows.length,1);if(office==='township'&&h.id==='01:001:00:001:0026'&&h.name==='公館里'&&h.townCode==='10001010'){assert.ok(d.westNorth2004HistoricalReference.unitCodes[h.id]);assert.deepEqual(await p.evaluate(id=>{const m=HistoryVillages.getData().matches.get(id);return [m?.id,m?.nameOfficial,m?.exactElectionDayBoundary]},h.id),[d.westNorth2004HistoricalReference.unitCodes[h.id],h.name,false]);}else if(office==='township'&&h.townCode==='10001030'&&topologyResolved.some(r=>r[0]===h.id&&r[1]===h.name)){const [,name,mapId,geoOriginalId]=topologyResolved.find(r=>r[0]===h.id),source=rows[0];assert.equal(source.sourceCode,null);assert.equal(source.boundaryStatus,'missing');assert.deepEqual(actualRows.find(r=>r[0]===h.id),[h.id,mapId,name,source.originalReportingKey,false,geoOriginalId,true,true,1,true,true]);assert.deepEqual(await p.evaluate(id=>{const m=HistoryVillages.getData().matches.get(id);return [m?.id,m?.nameOfficial,m?.geoOriginalId,m?.exactElectionDayBoundary]},h.id),[mapId,name,geoOriginalId,false]);}else assert.equal(await p.evaluate(id=>HistoryVillages.getData().matches.has(id),rows[0].id),false);}
   if(office==='township'){const actualHeld=await p.evaluate(ids=>{const d=HistoryVillages.getData(),paths=new Set([...document.querySelectorAll('#villageMap path[data-unit]')].map(el=>el.dataset.unit));return ids.map(id=>[id,d.matches.has(id),d.displayOnly.has(id),d.combined.has(id),paths.has(id)])},freshHeld.map(h=>h.id));assert.deepEqual(actualHeld,freshHeld.map(h=>[h.id,false,false,false,false]));}
  }if(office==='township')await assertWestNorth2005TaipeiBrowser(p,d);if(office==='mayor')await assertWestNorth2005MayorTaipeiBrowser(p,later.prior,later.ids);if(office==='national-assembly')await assertWestNorth2005AssemblyTaipeiBrowser(p,later.prior,later.ids);
  await p.selectOption('#villageTownFilter',u.townCode);const shape=p.locator('#villageMap path[data-unit="'+u.id+'"]');await shape.waitFor();await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();
  assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));const detail=(await p.locator('#historyResultDialog').innerText()).replace(/,/g,'');for(const v of u.votes)assert.ok(detail.includes(String(v[1])));await p.close();
 }
});

test('Village 1992 Lienchiang countywide original district and month-precision map label do not expose NaN',{timeout:90000},async t=>{
 const p=await page(t,route('legislative',1992,'连江县'));
 await p.waitForFunction(()=>HistoryVillages.getData()?.shards?.[0]?.countyCode==='09007');
 assert.deepEqual(await p.evaluate(()=>{const d=HistoryVillages.getData();return [d.units.length,d.matches.size,d.combined.size]}),[13,5,2]);
 assert.equal(await p.locator('#villageDistrictFilter option[value=county]').textContent(),'全县选区');
 assert.doesNotMatch(await p.locator('#villageResultsSection').innerText(),/NaN选区/);
 assert.equal(await p.locator('#villageResultsSection .history-group-meta').filter({hasText:'全县选区'}).count(),13);
 assert.match(await p.locator('.village-boundary-badge').first().innerText(),/2011-01.*非投票日法定边界/);
 await p.selectOption('#villageDistrictFilter','county');
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),7);
});

async function assertMillenniumHistoricalGlyphBrowser(p,shard,scope,pinned,oldCount,oldExtra){
 assert.equal(scope.oldSingles,oldCount);assert.equal(scope.oldGroups,0);assert.deepEqual(scope.rows.map(z=>[z.unit.id,z.geoId]),pinned);
 assert.equal(Object.keys(shard.historicalReferenceScope.unitCodes).length,oldCount);assert.deepEqual(Object.entries(shard.millenniumHistoricalGlyphReference.unitCodes).sort(),pinned.slice().sort());
 const result=await p.evaluate(async({co,scope,pinned})=>{
  const d=HistoryVillages.getData(),C=HistoryVillageCore,s=d.shards.find(s=>s.countyCode===co),registry=await fetch('assets/village-geography.json').then(r=>r.json()),old={...s,millenniumHistoricalGlyphReference:undefined},oldPlan=C.shardGeometrySelection(registry,old),f=C.usableVillageFeatures(old,(await Promise.all(oldPlan.files.map(x=>fetch(x).then(r=>{if(!r.ok)throw Error(x);return r.json()})))).flat()).filter(x=>x.county===s.county),m=C.shardReferenceMatches(old,f),g=C.shardCombinedReferences(old,f),display=C.displayLocations(old,oldPlan,f,m,g,registry),newIds=new Set(pinned.map(x=>x[0])),eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
  return {old:[m.size,display.size,g.size],current:[d.matches.size,d.displayOnly.size,d.combined.size],oldMatchesSame:eq([...m],[...d.matches].filter(([id])=>!newIds.has(id))),oldDisplaySame:eq([...display],[...d.displayOnly]),oldGroupsSame:eq([...g],[...d.combined]),oldPlanSame:eq(oldPlan,scope.oldPlan),planFiles:d.geometryByCounty.get(co).files,exact:d.geometryByCounty.get(co).exactElectionDayBoundary,oldNewExcluded:pinned.every(([id])=>!m.has(id)&&!display.has(id)&&!g.has(id)),allDisplayDisjoint:[...d.displayOnly.keys()].every(id=>!d.matches.has(id)&&!d.combined.has(id)),rows:scope.rows.map(z=>{const u=s.units.find(x=>x.id===z.unit.id),match=d.matches.get(u.id);return [eq(u,z.unit),match.id,match.nameOfficial,match.townId,match.sourceReportingKey,match.exactElectionDayBoundary,!d.displayOnly.has(u.id),!d.combined.has(u.id)]}),dom:[...document.querySelectorAll('#villageMap path[data-unit]')].map(el=>[el.dataset.unit,el.dataset.locationOnly==='true'])};
 },{co:shard.countyCode,scope,pinned});
 assert.deepEqual(result.old,[oldCount,oldExtra,0]);assert.deepEqual(result.current,[oldCount+pinned.length,oldExtra,0]);assert.ok(result.oldMatchesSame&&result.oldDisplaySame&&result.oldGroupsSame&&result.oldPlanSame&&result.oldNewExcluded&&result.allDisplayDisjoint);assert.equal(result.exact,false);assert.deepEqual(result.planFiles,[...scope.oldPlan.files,...(scope.extraFile?[scope.extraFile]:[])]);
 assert.deepEqual(result.rows,scope.rows.map(z=>[true,z.geoId,z.unit.nameOfficial,z.unit.townCode.replace(/^source:/,''),z.unit.originalReportingKey,false,true,true]));assert.equal(result.dom.length,oldCount+oldExtra+pinned.length);assert.equal(result.dom.filter(x=>x[1]).length,oldExtra);assert.equal(new Set(result.dom.map(x=>x[0])).size,result.dom.length);for(const [id] of pinned)assert.deepEqual(result.dom.find(x=>x[0]===id),[id,false]);
 for(const z of scope.rows){const u=z.unit;await p.selectOption('#villageTownFilter',u.townCode);const shape=p.locator('#villageMap path[data-unit="'+u.id+'"][tabindex="0"]');await shape.waitFor();assert.notEqual(await shape.getAttribute('data-location-only'),'true');const fill=await shape.getAttribute('fill');assert.ok(fill&&fill!=='none'&&fill!=='transparent');await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor({timeout:6000});assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));const got=await p.locator('#historyDialogRows tr').evaluateAll(rows=>rows.map(r=>Number(r.cells[5].textContent.replace(/,/g,'').trim())).sort((a,b)=>a-b));assert.deepEqual(got,u.votes.map(x=>x[1]).sort((a,b)=>a-b));assert.equal(got.reduce((a,b)=>a+b,0),u.statistics.valid_votes);await p.locator('#closeHistoryResult').click();}
}
 test('1995 legislative and 2000 presidential new historical maps color only the six independently pinned villages, old display-only unaffected',{timeout:120000},async t=>{const proof=JSON.parse(await readFile('reports/research-handoffs/20261227-1995-2000-historical-glyph24/proof.json','utf8'));for(const x of [{"k":"10001:2000-president-regional","p":"assets/village-elections/2000-president-regional/10001.json","pins":[["10:001:00:010:0025","10001010021"],["10:001:00:120:0825","10001120027"],["10:001:00:120:0824","10001120028"],["10:001:00:280:0995","10001280008"]],"n":234,"d":573},{"k":"10009:1995-legislative-regional","p":"assets/village-elections/1995-legislative-regional/10009.json","pins":[["03:009:01:018:0334","10009180016"],["03:009:01:018:0335","10009180021"]],"n":191,"d":170}]){const s=JSON.parse(await readFile(x.p,'utf8')),q=proof.shards[x.k],p=await page(t,route(s.office,s.year,s.county,s.ballot),{width:430,height:850});await p.waitForFunction(({co,year,m,d})=>{const a=HistoryVillages.getData();return a?.shards?.[0]?.countyCode===co&&a.shards[0].year===year&&a.matches.size===m&&a.displayOnly.size===d&&document.querySelectorAll('#villageMap path[data-unit]').length===m+d},{co:s.countyCode,year:s.year,m:x.n+x.pins.length,d:x.d});await assertMillenniumHistoricalGlyphBrowser(p,s,q,x.pins,x.n,x.d);await p.close();}});

async function assertMC2005StableBrowser(p,shard,q){
 const entries=Object.entries(q.rows),pins=entries.map(([id,z])=>[id,z.mapId]);assert.equal(entries.length,shard.countyCode==='10005'?21:40);assert.deepEqual(Object.entries(shard.miaoliChanghua2005CouncilReference.unitCodes),pins);
 const expected=entries.map(([id,z])=>[id,z.mapId,z.unit.nameOfficial,z.unit.townCode,z.unit.originalReportingKey,false]);
 await p.waitForFunction(({co,m,d})=>{const a=HistoryVillages.getData();return a?.shards?.some(s=>s.countyCode===co&&s.year===2005)&&a.matches.size===m&&a.displayOnly.size===d&&document.querySelectorAll('#villageMap path[data-unit]').length===m+d},{co:shard.countyCode,m:q.newRuntimeExpected.matched,d:q.newRuntimeExpected.locations});
 const result=await p.evaluate(async({co,q,pins})=>{
  const d=HistoryVillages.getData(),C=HistoryVillageCore,s=d.shards.find(s=>s.countyCode===co),registry=await fetch('assets/village-geography.json').then(r=>r.json()),old={...s};delete old.miaoliChanghua2005CouncilReference;
  const oldPlan=C.shardGeometrySelection(registry,old),files=await Promise.all(oldPlan.files.map(x=>fetch(x).then(r=>{if(!r.ok)throw Error(x);return r.json()}))),f=C.usableVillageFeatures(old,files.flat()).filter(x=>x.county===s.county),m=C.shardReferenceMatches(old,f),g=C.shardCombinedReferences(old,f),display=C.displayLocations(old,oldPlan,f,m,g,registry),newIds=new Set(pins.map(x=>x[0])),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),plan=d.geometryByCounty.get(co),map=await fetch(q.newFile).then(r=>{if(!r.ok)throw Error(q.newFile);return r.json()});
  const dom=[...document.querySelectorAll('#villageMap path[data-unit]')].map(el=>[el.dataset.unit,el.dataset.locationOnly==='true']);
  return {old:[m.size,g.size,display.size],now:[d.matches.size,d.combined.size,d.displayOnly.size],oldMatches: eq([...m],[...d.matches].filter(([id])=>!newIds.has(id))),oldGroups:eq([...g],[...d.combined]),oldDisplay:eq([...display],[...d.displayOnly]),oldFiles:oldPlan.files,newFiles:plan.files,exact:plan.exactElectionDayBoundary,oldNewExcluded:pins.every(([id])=>!m.has(id)&&!g.has(id)&&!display.has(id)),rows:pins.map(([id,geo])=>{const u=s.units.find(x=>x.id===id),match=d.matches.get(id),z=q.rows[id],f=map.find(x=>x.id===geo),els=[...document.querySelectorAll('#villageMap path[data-unit]')].filter(el=>el.dataset.unit===id),el=els[0];return {data:[id,match?.id,match?.nameOfficial,match?.townId,match?.sourceReportingKey,match?.exactElectionDayBoundary],original:eq(u,z.unit),sourceGeometry:match?.d===f?.d,domCount:els.length,domGeometry:el?.getAttribute('d')===f?.d,label:el?.getAttribute('aria-label')?.includes(u.town+u.name),colored:!!el?.getAttribute('fill')&&!['none','transparent'].includes(el.getAttribute('fill')),strict:el?.dataset.locationOnly!=='true'&&!d.displayOnly.has(id)&&!d.combined.has(id)};}),dom};
 },{co:shard.countyCode,q,pins});
 assert.deepEqual(result.old,[q.oldRuntime.matched,q.oldRuntime.groups,q.oldRuntime.locations]);assert.deepEqual(result.now,[q.newRuntimeExpected.matched,q.newRuntimeExpected.groups,q.newRuntimeExpected.locations]);assert.ok(result.oldMatches&&result.oldGroups&&result.oldDisplay&&result.oldNewExcluded);assert.deepEqual(result.oldFiles,q.oldFiles);assert.deepEqual(result.newFiles,[...q.oldFiles,q.newFile]);assert.equal(result.exact,false);assert.deepEqual(result.rows.map(x=>x.data),expected);assert.ok(result.rows.every(x=>x.original&&x.sourceGeometry&&x.domCount===1&&x.domGeometry&&x.label&&x.colored&&x.strict));assert.equal(result.dom.length,q.newRuntimeExpected.matched+q.newRuntimeExpected.locations);assert.equal(new Set(result.dom.map(x=>x[0])).size,result.dom.length);assert.equal(result.dom.filter(x=>x[1]).length,q.oldRuntime.locations);
 assert.match(await p.locator('.village-boundary-badge').first().innerText(),/2011-01.*非投票日法定边界/);
 for(const [,z] of [entries[0],entries.at(-1)]){const u=z.unit;await p.selectOption('#villageTownFilter',u.townCode);const shape=p.locator('#villageMap path[data-unit="'+u.id+'"][tabindex="0"]');await shape.waitFor();assert.notEqual(await shape.getAttribute('data-location-only'),'true');await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor({timeout:6000});assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));const got=await p.locator('#historyDialogRows tr').evaluateAll(rows=>rows.map(r=>Number(r.cells[5].textContent.replace(/,/g,'').trim())).sort((a,b)=>a-b));assert.deepEqual(got,u.votes.map(x=>x[1]).sort((a,b)=>a-b));assert.equal(got.reduce((a,b)=>a+b,0),u.statistics.valid_votes);await p.locator('#closeHistoryResult').click();}
}
async function assertMailiaoCentralPriorBrowser(p,shard){
 const q=JSON.parse(await readFile('reports/research-handoffs/20270101-2005-yunlin-mailiao-council11/proof.json','utf8')),C=require('../history-village-core.js'),H=require('./helpers/mailiao-council11-proof.cjs');
 const old=H.verifyAndPriorMailiaoCouncil11(shard,C),marker=shard.yunlin2005MailiaoCouncil11Reference,pins=Object.entries(q.unitCodes);
 assert.equal(pins.length,11);assert.equal(shard.countyCode,'10009');assert.deepEqual(marker.unitCodes,q.unitCodes);assert.deepEqual(old.units,shard.units);assert.deepEqual(q.oldRuntime,{matched:280,locations:12,groups:0});assert.deepEqual(q.newRuntime,{matched:291,locations:1,groups:0});
 await p.waitForFunction(()=>{const d=HistoryVillages.getData();return d?.shards?.some(s=>s.countyCode==='10009'&&s.year===2005)&&d.matches.size===291&&d.displayOnly.size===1&&document.querySelectorAll('#villageMap path[data-unit]').length===292});
 const actual=await p.evaluate(async({pins,marker,rows,files})=>{
  const d=HistoryVillages.getData(),C=HistoryVillageCore,s=d.shards.find(s=>s.countyCode==='10009'&&s.year===2005),prior={...s};delete prior.yunlin2005MailiaoCouncil11Reference;
  const registry=await fetch('assets/village-geography.json').then(r=>r.json()),plan=C.shardGeometrySelection(registry,prior),geometry=(await Promise.all(files.map(x=>fetch(x).then(r=>{if(!r.ok)throw Error(x);return r.json()})))).flat(),bm=C.shardReferenceMatches(prior,geometry),bg=C.shardCombinedReferences(prior,geometry),bd=C.displayLocations(prior,plan,geometry,bm,bg,registry),ids=new Set(pins.map(x=>x[0])),eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
  const dom=[...document.querySelectorAll('#villageMap path[data-unit]')].map(x=>[x.dataset.unit,x.dataset.locationOnly==='true']);
  return {old:[bm.size,bd.size,bg.size],now:[d.matches.size,d.displayOnly.size,d.combined.size],marker: eq(s.yunlin2005MailiaoCouncil11Reference,marker),files:plan.files,legal:d.geometryByCounty.get('10009').exactElectionDayBoundary,oldMatches:eq([...bm],[...d.matches].filter(([id])=>!ids.has(id))),oldGroups:eq([...bg],[...d.combined]),remaining:eq([...bd].filter(([id])=>!ids.has(id)),[...d.displayOnly]),promoted:pins.map(([id,code])=>{const m=d.matches.get(id),u=s.units.find(x=>x.id===id),row=rows.find(x=>x.councilId===id),f=geometry.find(x=>x.id===code),els=[...document.querySelectorAll('#villageMap path[data-unit]')].filter(e=>e.dataset.unit===id),e=els[0];return [id,bd.has(id)&&!bm.has(id),m?.id,m?.nameOfficial===u?.nameOfficial&&u?.nameOfficial===row?.name,m?.townId===u?.townCode,m?.sourceReportingKey===u?.originalReportingKey,m?.exactElectionDayBoundary,m?.d===f?.d,els.length,e?.dataset.locationOnly==='true',e?.getAttribute('d')===f?.d,d.displayOnly.has(id)];}),dom};
 },{pins,marker,rows:q.rows,files:q.geometry.files});
 assert.deepEqual(actual.old,[280,12,0]);assert.deepEqual(actual.now,[291,1,0]);assert.ok(actual.marker&&actual.oldMatches&&actual.oldGroups&&actual.remaining);assert.deepEqual(actual.files,q.geometry.files);assert.equal(actual.legal,false);
 assert.deepEqual(actual.promoted,pins.map(([id,code])=>[id,true,code,true,true,true,false,true,1,false,true,false]));assert.equal(actual.dom.length,292);assert.equal(new Set(actual.dom.map(x=>x[0])).size,292);assert.equal(actual.dom.filter(x=>x[1]).length,1);
 return actual.old.slice(0,2);
}
test('2005 four new central council glyph references preserve vote popups and historical caveat',{timeout:180000},async t=>{const proof=JSON.parse(await readFile('reports/research-handoffs/20261228-2005-central-council-glyph4/proof.json','utf8')),mc=JSON.parse(await readFile('reports/research-handoffs/20261228-2005-miaoli-changhua-council-stable61/proof.json','utf8'));for(const r of Object.values(proof.shards)){const d=JSON.parse(await readFile(r.file,'utf8')),p=await page(t,'#/history/council/2006/'+encodeURIComponent(d.county)+'?level=village&villageBallot=regional');const q=d.countyCode==='10007'?mc.counties['10007']:null;if(q){assert.deepEqual([q.oldRuntime.matched,q.oldRuntime.locations],[r.oldCounts[0]+r.rows.length,r.oldCounts[2]]);await assertMC2005StableBrowser(p,d,q);}const actual=d.countyCode==='10009'?await assertMailiaoCentralPriorBrowser(p,d):await p.evaluate(ids=>{const d=HistoryVillages.getData(),additions=new Set(ids);return [[...d.matches.keys()].filter(id=>!additions.has(id)).length,d.displayOnly.size];},q?Object.keys(q.rows):[]);assert.deepEqual(actual,[r.oldCounts[0]+r.rows.length,r.oldCounts[2]]);assert.match(await p.locator('.village-boundary-badge').first().innerText(),/2011-01.*非投票日法定边界/);for(const z of r.rows){const u=z.unit;await p.selectOption('#villageTownFilter',u.townCode);const shape=p.locator('#villageMap path[data-unit="'+u.id+'"]');await shape.waitFor();assert.notEqual(await shape.getAttribute('data-location-only'),'true');await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));const got=await p.locator('#historyDialogRows tr').evaluateAll(rows=>rows.map(r=>Number(r.cells[5].textContent.replace(/,/g,'').trim())).sort((a,b)=>a-b));assert.deepEqual(got,u.votes.map(x=>x[1]).sort((a,b)=>a-b));assert.equal(got.reduce((a,b)=>a+b,0),u.statistics.valid_votes);await p.locator('#closeHistoryResult').click();}await p.close();}});
test('2005 Miaoli stable Zhunan historical references independently color 21 source-pinned villages',{timeout:90000},async t=>{const proof=JSON.parse(await readFile('reports/research-handoffs/20261228-2005-miaoli-changhua-council-stable61/proof.json','utf8')),q=proof.counties['10005'],s=JSON.parse(await readFile(q.shard,'utf8')),p=await page(t,'#/history/council/2006/'+encodeURIComponent(s.county)+'?level=village&villageBallot=regional');await assertMC2005StableBrowser(p,s,q);await p.close();});

async function assertHsinchu2005StableBrowser(p,shard,q){
 const entries=Object.entries(q.rows),pins=entries.map(([id,z])=>[id,z.mapId]);assert.equal(shard.countyCode,'10004');assert.equal(entries.length,22);assert.deepEqual(Object.entries(shard.hsinchu2005CouncilReference.unitCodes),pins);
 const expected=entries.map(([id,z])=>[id,z.mapId,z.unit.nameOfficial,z.unit.townCode,z.unit.originalReportingKey,false]);
 await p.waitForFunction(({co,m,d})=>{const a=HistoryVillages.getData();return a?.shards?.some(s=>s.countyCode===co&&s.year===2005)&&a.matches.size===m&&a.displayOnly.size===d&&document.querySelectorAll('#villageMap path[data-unit]').length===m+d},{co:shard.countyCode,m:q.newRuntimeExpected.matched,d:q.newRuntimeExpected.locations});
 const result=await p.evaluate(async({co,q,pins})=>{
  const d=HistoryVillages.getData(),C=HistoryVillageCore,s=d.shards.find(s=>s.countyCode===co),registry=await fetch('assets/village-geography.json').then(r=>r.json()),old={...s};delete old.hsinchu2005CouncilReference;
  const oldPlan=C.shardGeometrySelection(registry,old),files=await Promise.all(oldPlan.files.map(x=>fetch(x).then(r=>{if(!r.ok)throw Error(x);return r.json()}))),f=C.usableVillageFeatures(old,files.flat()).filter(x=>x.county===s.county),m=C.shardReferenceMatches(old,f),g=C.shardCombinedReferences(old,f),display=C.displayLocations(old,oldPlan,f,m,g,registry),newIds=new Set(pins.map(x=>x[0])),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),plan=d.geometryByCounty.get(co),map=await fetch(q.newFile).then(r=>{if(!r.ok)throw Error(q.newFile);return r.json()});
  const dom=[...document.querySelectorAll('#villageMap path[data-unit]')].map(el=>[el.dataset.unit,el.dataset.locationOnly==='true']);
  return {old:[m.size,g.size,display.size],now:[d.matches.size,d.combined.size,d.displayOnly.size],oldMatches: eq([...m],[...d.matches].filter(([id])=>!newIds.has(id))),oldGroups:eq([...g],[...d.combined]),oldDisplay:eq([...display],[...d.displayOnly]),oldFiles:oldPlan.files,newFiles:plan.files,exact:plan.exactElectionDayBoundary,oldNewExcluded:pins.every(([id])=>!m.has(id)&&!g.has(id)&&!display.has(id)),rows:pins.map(([id,geo])=>{const u=s.units.find(x=>x.id===id),match=d.matches.get(id),z=q.rows[id],f=map.find(x=>x.id===geo),els=[...document.querySelectorAll('#villageMap path[data-unit]')].filter(el=>el.dataset.unit===id),el=els[0];return {data:[id,match?.id,match?.nameOfficial,match?.townId,match?.sourceReportingKey,match?.exactElectionDayBoundary],original:eq(u,z.unit),sourceGeometry:match?.d===f?.d,domCount:els.length,domGeometry:el?.getAttribute('d')===f?.d,label:el?.getAttribute('aria-label')?.includes(u.town+u.name),colored:!!el?.getAttribute('fill')&&!['none','transparent'].includes(el.getAttribute('fill')),strict:el?.dataset.locationOnly!=='true'&&!d.displayOnly.has(id)&&!d.combined.has(id)};}),dom};
 },{co:shard.countyCode,q,pins});
 assert.deepEqual(result.old,[q.oldRuntime.matched,q.oldRuntime.groups,q.oldRuntime.locations]);assert.deepEqual(result.now,[q.newRuntimeExpected.matched,q.newRuntimeExpected.groups,q.newRuntimeExpected.locations]);assert.ok(result.oldMatches&&result.oldGroups&&result.oldDisplay&&result.oldNewExcluded);assert.deepEqual(result.oldFiles,q.oldFiles);assert.deepEqual(result.newFiles,[...q.oldFiles,q.newFile]);assert.equal(result.exact,false);assert.deepEqual(result.rows.map(x=>x.data),expected);assert.ok(result.rows.every(x=>x.original&&x.sourceGeometry&&x.domCount===1&&x.domGeometry&&x.label&&x.colored&&x.strict));assert.equal(result.dom.length,q.newRuntimeExpected.matched+q.newRuntimeExpected.locations);assert.equal(new Set(result.dom.map(x=>x[0])).size,result.dom.length);assert.equal(result.dom.filter(x=>x[1]).length,q.oldRuntime.locations);
 assert.match(await p.locator('.village-boundary-badge').first().innerText(),/2011-01.*非投票日法定边界/);
 for(const [,z] of [entries[0],entries.at(-1)]){const u=z.unit;await p.selectOption('#villageTownFilter',u.townCode);const shape=p.locator('#villageMap path[data-unit="'+u.id+'"][tabindex="0"]');await shape.waitFor();assert.notEqual(await shape.getAttribute('data-location-only'),'true');await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor({timeout:6000});assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));const got=await p.locator('#historyDialogRows tr').evaluateAll(rows=>rows.map(r=>Number(r.cells[5].textContent.replace(/,/g,'').trim())).sort((a,b)=>a-b));assert.deepEqual(got,u.votes.map(x=>x[1]).sort((a,b)=>a-b));assert.equal(got.reduce((a,b)=>a+b,0),u.statistics.valid_votes);await p.locator('#closeHistoryResult').click();}
}
test('2005 Hsinchu 22 historical references preserve all 150 prior matches and one display-only unit',{timeout:90000},async t=>{const proof=JSON.parse(await readFile('reports/research-handoffs/20261228-2005-hsinchu-council-stable22/proof.json','utf8')),q=proof.county,s=JSON.parse(await readFile(q.shard,'utf8'));assert.equal(proof.exactElectionDayBoundary,false);assert.deepEqual([q.oldMatched,q.newMatched,Object.keys(proof.laterNewVillages).length],[150,172,5]);const p=await page(t,'#/history/council/2006/'+encodeURIComponent(s.county)+'?level=village&villageBallot=regional');await assertHsinchu2005StableBrowser(p,s,{...q,oldRuntime:{matched:150,groups:0,locations:1},newRuntimeExpected:{matched:172,groups:0,locations:1}});await p.close();});

async function assertPTTD2005Browser(p,shard,q){
 const entries=Object.entries(q.rows),pins=entries.map(([id,z])=>[id,z.mapId]);assert.ok(['10013','10014'].includes(shard.countyCode));assert.equal(entries.length,shard.countyCode==='10013'?62:6);assert.deepEqual(Object.entries(shard.pttd2005DisplayReference.unitCodes),pins);
 const C=require('../history-village-core.js'),mid=require('./helpers/taitung-city-stable46-proof.cjs').verifyAndPriorTaitungCity46(shard,C),checked=require('./helpers/pttd2005-proof.cjs').exactPTTD2005(mid);
 assert.deepEqual(checked.q,q);const laterPins=Object.entries(shard.taitungCity2005Stable46Reference?.unitCodes||{}),laterIds=new Set(laterPins.map(([id])=>id));assert.equal(laterIds.size,shard.countyCode==='10014'?46:0);assert.ok(pins.every(([id])=>!laterIds.has(id)));
 const fullExpected={...q.newRuntimeExpected,matched:q.newRuntimeExpected.matched+laterIds.size};
 const expected=entries.map(([id,z])=>[id,z.mapId,z.unit.nameOfficial,z.unit.townCode,z.unit.originalReportingKey,false]);
 await p.waitForFunction(({co,m,d})=>{const a=HistoryVillages.getData();return a?.shards?.some(s=>s.countyCode===co&&s.year===2005)&&a.matches.size===m&&a.displayOnly.size===d&&document.querySelectorAll('#villageMap path[data-unit]').length===m+d},{co:shard.countyCode,m:fullExpected.matched,d:fullExpected.locations});
 const result=await p.evaluate(async({co,q,pins,mid,laterPins})=>{
  const d=HistoryVillages.getData(),C=HistoryVillageCore,s=d.shards.find(s=>s.countyCode===co),registry=await fetch('assets/village-geography.json').then(r=>r.json()),old={...mid};delete old.pttd2005DisplayReference;
  const oldPlan=C.shardGeometrySelection(registry,old),files=await Promise.all(oldPlan.files.map(x=>fetch(x).then(r=>{if(!r.ok)throw Error(x);return r.json()}))),f=C.usableVillageFeatures(old,files.flat()).filter(x=>x.county===s.county),m=C.shardReferenceMatches(old,f),g=C.shardCombinedReferences(old,f),display=C.displayLocations(old,oldPlan,f,m,g,registry),newIds=new Set([...pins,...laterPins].map(x=>x[0])),laterIds=new Set(laterPins.map(x=>x[0])),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),plan=d.geometryByCounty.get(co),map=f;
  const dom=[...document.querySelectorAll('#villageMap path[data-unit]')].map(el=>[el.dataset.unit,el.dataset.locationOnly==='true']);
  return {old:[m.size,g.size,display.size],now:[[...d.matches].filter(([id])=>!laterIds.has(id)).length,d.combined.size,d.displayOnly.size],full:[d.matches.size,d.combined.size,d.displayOnly.size],later:laterPins.map(([id,code])=>{const u=s.units.find(x=>x.id===id),z=mid.units.find(x=>x.id===id),v=d.matches.get(id),g=map.find(x=>x.id===code),els=[...document.querySelectorAll('#villageMap path[data-unit]')].filter(el=>el.dataset.unit===id),el=els[0];return [id,v?.id,eq(u,z),v?.exactElectionDayBoundary,v?.d===g?.d,els.length,el?.getAttribute('d')===g?.d,!!el?.getAttribute('fill')&&!['none','transparent'].includes(el.getAttribute('fill')),el?.dataset.locationOnly!=='true'&&!d.displayOnly.has(id)&&!d.combined.has(id),!m.has(id)&&!display.has(id)]}),oldMatches: eq([...m],[...d.matches].filter(([id])=>!newIds.has(id))),oldGroups:eq([...g],[...d.combined]),oldDisplay:eq([...display].filter(([id])=>!newIds.has(id)),[...d.displayOnly]),oldFiles:oldPlan.files,newFiles:plan.files,exact:plan.exactElectionDayBoundary,oldNewExcluded:pins.every(([id,geo])=>!m.has(id)&&!g.has(id)&&display.get(id)?.id===geo),rows:pins.map(([id,geo])=>{const u=s.units.find(x=>x.id===id),match=d.matches.get(id),z=q.rows[id],f=map.find(x=>x.id===geo),els=[...document.querySelectorAll('#villageMap path[data-unit]')].filter(el=>el.dataset.unit===id),el=els[0];return {data:[id,match?.id,match?.nameOfficial,match?.townId,match?.sourceReportingKey,match?.exactElectionDayBoundary],original:eq(u,z.unit),sourceGeometry:match?.d===f?.d,domCount:els.length,domGeometry:el?.getAttribute('d')===f?.d,label:el?.getAttribute('aria-label')?.includes(u.town+u.name),colored:!!el?.getAttribute('fill')&&!['none','transparent'].includes(el.getAttribute('fill')),strict:el?.dataset.locationOnly!=='true'&&!d.displayOnly.has(id)&&!d.combined.has(id)};}),dom};
 },{co:shard.countyCode,q,pins,mid,laterPins});
 assert.deepEqual(result.old,[q.oldRuntime.matched,q.oldRuntime.groups,q.oldRuntime.locations]);assert.deepEqual(result.now,[q.newRuntimeExpected.matched,q.newRuntimeExpected.groups,q.newRuntimeExpected.locations]);assert.deepEqual(result.full,[fullExpected.matched,fullExpected.groups,fullExpected.locations]);assert.deepEqual(result.later,laterPins.map(([id,code])=>[id,code,true,false,true,1,true,true,true,true]));assert.ok(result.oldMatches&&result.oldGroups&&result.oldDisplay&&result.oldNewExcluded);assert.deepEqual(result.oldFiles,q.geometryFiles);assert.deepEqual(result.newFiles,q.geometryFiles);assert.equal(result.exact,false);assert.deepEqual(result.rows.map(x=>x.data),expected);assert.ok(result.rows.every(x=>x.original&&x.sourceGeometry&&x.domCount===1&&x.domGeometry&&x.label&&x.colored&&x.strict));assert.equal(result.dom.filter(([id])=>!laterIds.has(id)).length,q.newRuntimeExpected.matched+q.newRuntimeExpected.locations);assert.equal(result.dom.length,fullExpected.matched+fullExpected.locations);assert.equal(new Set(result.dom.map(x=>x[0])).size,result.dom.length);assert.equal(result.dom.filter(x=>x[1]).length,q.newRuntimeExpected.locations);
 assert.match(await p.locator('.village-boundary-badge').first().innerText(),/2011-01.*非投票日法定边界/);
 for(const [,z] of [entries[0],entries.at(-1)]){const u=z.unit;await p.selectOption('#villageTownFilter',u.townCode);const shape=p.locator('#villageMap path[data-unit="'+u.id+'"][tabindex="0"]');await shape.waitFor();assert.notEqual(await shape.getAttribute('data-location-only'),'true');await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor({timeout:6000});assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));const got=await p.locator('#historyDialogRows tr').evaluateAll(rows=>rows.map(r=>Number(r.cells[5].textContent.replace(/,/g,'').trim())).sort((a,b)=>a-b));assert.deepEqual(got,u.votes.map(x=>x[1]).sort((a,b)=>a-b));assert.equal(got.reduce((a,b)=>a+b,0),u.statistics.valid_votes);await p.locator('#closeHistoryResult').click();}
}

test('2005 Pingtung and Taitung 68 original display-only locations become exact historical references without new geometry',{timeout:120000},async t=>{const proof=JSON.parse(await readFile('reports/research-handoffs/20261229-2005-pingtung-taidong-display68/proof.json','utf8'));assert.equal(proof.exactElectionDayBoundary,false);for(const q of Object.values(proof.counties)){const s=JSON.parse(await readFile(q.shard,'utf8')),p=await page(t,'#/history/council/2006/'+encodeURIComponent(s.county)+'?level=village&villageBallot=regional');await assertPTTD2005Browser(p,s,q);await p.close();}});
test('2005 Hsinchu township 18 stable historical references preserve six locator units and four split parents',{timeout:120000},async t=>{
 const proof=JSON.parse(await readFile('reports/research-handoffs/20261230-2005-hsinchu-township18/proof.json','utf8')),s=JSON.parse(await readFile(proof.sourceFile,'utf8')),old={...s};delete old.hsinchu2005Township18Reference;
 const sha=b=>createHash('sha256').update(b).digest('hex');assert.equal(sha(JSON.stringify(old)+'\n'),proof.oldShardSHA256);assert.equal(proof.exactElectionDayBoundary,false);
 const oldRaw=await readFile(proof.geometry.geometryFiles[0],'utf8'),oldFeatures=JSON.parse(oldRaw);assert.equal(sha(oldRaw),proof.geometry.geometrySHA256s[0]);
 const p=await page(t,route('township',2005,s.county));await p.waitForFunction(()=>{const d=window.HistoryVillages?.getData();return d?.shards?.some(x=>x.countyCode==='10004'&&x.year===2005)&&d.matches.size===168&&d.displayOnly.size===6&&document.querySelectorAll('#villageMap path[data-unit]').length===174});
 const observed=await p.evaluate(({old,oldFeatures,rows,held})=>{const d=HistoryVillages.getData(),C=HistoryVillageCore,plan=C.shardGeometrySelection(d.registry,old),m=C.shardReferenceMatches(old,oldFeatures),g=C.shardCombinedReferences(old,oldFeatures),l=C.displayLocations(old,plan,oldFeatures,m,g,d.registry),dom=new Map([...document.querySelectorAll('#villageMap path[data-unit]')].map(e=>[e.dataset.unit,e]));return {prior:[m.size,g.size,l.size],current:[d.matches.size,d.combined.size,d.displayOnly.size,dom.size],oldExact:JSON.stringify([...m])===JSON.stringify([...d.matches].slice(0,m.size)),locatorsExact:JSON.stringify([...l])===JSON.stringify([...d.displayOnly]),rows:rows.map(r=>{const x=d.matches.get(r.id),el=dom.get(r.id);return [x?.id,x?.nameOfficial,x?.sourceReportingKey,x?.exactElectionDayBoundary,!!el,el?.dataset.locationOnly!=='true',!!el?.getAttribute('fill')&&!['none','transparent'].includes(el.getAttribute('fill'))]}),held:held.map(r=>[d.matches.has(r.id),d.displayOnly.has(r.id),d.combined.has(r.id),dom.has(r.id)]),request:performance.getEntriesByType('resource').map(x=>x.name).filter(x=>x.includes('/assets/village-elections/2005-township-regional/10004.json?')).map(x=>new URL(x).pathname+new URL(x).search)};},{old,oldFeatures,rows:proof.rows,held:proof.held});
 assert.deepEqual(observed.prior,[150,0,6]);assert.deepEqual(observed.current,[168,0,6,174]);assert.ok(observed.oldExact&&observed.locatorsExact);assert.deepEqual(observed.rows,proof.rows.map(r=>[r.mapId,r.name,s.units.find(u=>u.id===r.id).originalReportingKey,false,true,true,true]));assert.deepEqual(observed.held,proof.held.map(()=>[false,false,false,false]));assert.ok(observed.request.every(x=>x.endsWith('?v=20261230-hsinchu2005-township18-v1'))&&observed.request.length);
 for(const town of ['10004060','10004100']){const row=proof.rows.find(r=>r.townCode===town),u=s.units.find(x=>x.id===row.id);await p.selectOption('#villageTownFilter',town);const shape=p.locator('#villageMap path[data-unit="'+row.id+'"]');await shape.waitFor();await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));const detail=(await p.locator('#historyResultDialog').innerText()).replace(/,/g,'');for(const v of u.votes)assert.ok(detail.includes(String(v[1])));await p.keyboard.press('Escape');await p.locator('#historyResultDialog[open]').waitFor({state:'hidden'});}
 await p.close();
});
test('2005 Taoyuan township 63 stable historical references preserve all 69 locator units',{timeout:120000},async t=>{
 const proof=JSON.parse(await readFile('reports/research-handoffs/20261230-2005-taoyuan-township63/proof.json','utf8')),s=JSON.parse(await readFile(proof.sourceFile,'utf8')),newProof=JSON.parse(await readFile('reports/research-handoffs/20261230-2005-taoyuan-township64/proof.json','utf8')),newOuter=JSON.parse(await readFile('reports/research-handoffs/20261230-2005-taoyuan-township135/proof.json','utf8')),before135={...s};delete before135.taoyuan2005Township135Reference;assert.equal(createHash('sha256').update(JSON.stringify(before135)+'\n').digest('hex'),newOuter.oldShardSHA256);const prior={...before135};delete prior.taoyuan2005Township64Reference;assert.equal(createHash('sha256').update(JSON.stringify(prior)+'\n').digest('hex'),newProof.oldShardSHA256);const old={...prior};delete old.taoyuan2005Township63Reference;
 const sha=b=>createHash('sha256').update(b).digest('hex');assert.equal(sha(JSON.stringify(old)+'\n'),proof.oldShardSHA256);assert.equal(proof.exactElectionDayBoundary,false);
 const oldRaw=await readFile(proof.geometry.geometryFiles[0],'utf8'),oldFeatures=JSON.parse(oldRaw);assert.equal(sha(oldRaw),proof.geometry.geometrySHA256s[0]);
 const p=await page(t,route('township',2005,s.county));await p.waitForFunction(()=>{const d=window.HistoryVillages?.getData();return d?.shards?.some(x=>x.countyCode==='10003'&&x.year===2005)&&d.matches.size===335&&d.displayOnly.size===69&&document.querySelectorAll('#villageMap path[data-unit]').length===404});
 const observed=await p.evaluate(({old,oldFeatures,rows,held})=>{const d=HistoryVillages.getData(),C=HistoryVillageCore,plan=C.shardGeometrySelection(d.registry,old),m=C.shardReferenceMatches(old,oldFeatures),g=C.shardCombinedReferences(old,oldFeatures),l=C.displayLocations(old,plan,oldFeatures,m,g,d.registry),dom=new Map([...document.querySelectorAll('#villageMap path[data-unit]')].map(e=>[e.dataset.unit,e]));return {prior:[m.size,g.size,l.size],current:[d.matches.size,d.combined.size,d.displayOnly.size,dom.size],oldExact:JSON.stringify([...m])===JSON.stringify([...d.matches].slice(0,m.size)),locatorsExact:JSON.stringify([...l])===JSON.stringify([...d.displayOnly]),rows:rows.map(r=>{const x=d.matches.get(r.id),el=dom.get(r.id);return [x?.id,x?.nameOfficial,x?.sourceReportingKey,x?.exactElectionDayBoundary,!!el,el?.dataset.locationOnly!=='true',!!el?.getAttribute('fill')&&!['none','transparent'].includes(el.getAttribute('fill'))]}),held:held.map(r=>[d.matches.has(r.id),d.displayOnly.has(r.id),d.combined.has(r.id),dom.has(r.id)]),request:performance.getEntriesByType('resource').map(x=>x.name).filter(x=>x.includes('/assets/village-elections/2005-township-regional/10003.json?')).map(x=>new URL(x).pathname+new URL(x).search)};},{old,oldFeatures,rows:proof.rows,held:proof.held});
 assert.deepEqual(observed.prior,[73,0,69]);assert.deepEqual(observed.current,[335,0,69,404]);assert.ok(observed.oldExact&&observed.locatorsExact);assert.deepEqual(observed.rows,proof.rows.map(r=>[r.mapId,r.name,s.units.find(u=>u.id===r.id).originalReportingKey,false,true,true,true]));assert.deepEqual(observed.held,proof.held.map(()=>[false,false,false,false]));assert.ok(observed.request.every(x=>x.endsWith('?v=20261230-taoyuan2005-township135-v1'))&&observed.request.length);
 for(const town of ['10003070','10003120','10003130']){const row=proof.rows.find(r=>r.townCode===town),u=s.units.find(x=>x.id===row.id);await p.selectOption('#villageTownFilter',town);const shape=p.locator('#villageMap path[data-unit="'+row.id+'"]');await shape.waitFor();await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));const detail=(await p.locator('#historyResultDialog').innerText()).replace(/,/g,'');for(const v of u.votes)assert.ok(detail.includes(String(v[1])));await p.keyboard.press('Escape');await p.locator('#historyResultDialog[open]').waitFor({state:'hidden'});}
 await p.close();
});
test('2005 Taoyuan township 64 stable historical references preserve all 69 locator units',{timeout:120000},async t=>{
 const proof=JSON.parse(await readFile('reports/research-handoffs/20261230-2005-taoyuan-township64/proof.json','utf8')),s=JSON.parse(await readFile(proof.sourceFile,'utf8')),newOuter=JSON.parse(await readFile('reports/research-handoffs/20261230-2005-taoyuan-township135/proof.json','utf8')),before135={...s};delete before135.taoyuan2005Township135Reference;assert.equal(createHash('sha256').update(JSON.stringify(before135)+'\n').digest('hex'),newOuter.oldShardSHA256);const old={...before135};delete old.taoyuan2005Township64Reference;
 const sha=b=>createHash('sha256').update(b).digest('hex');assert.equal(sha(JSON.stringify(old)+'\n'),proof.oldShardSHA256);assert.equal(proof.exactElectionDayBoundary,false);
 const oldFeatures=[];for(const [i,file] of proof.geometry.geometryFiles.slice(0,2).entries()){const raw=await readFile(file,'utf8');assert.equal(sha(raw),proof.geometry.geometrySHA256s[i]);oldFeatures.push(...JSON.parse(raw));}
 const p=await page(t,route('township',2005,s.county));await p.waitForFunction(()=>{const d=window.HistoryVillages?.getData();return d?.shards?.some(x=>x.countyCode==='10003'&&x.year===2005)&&d.matches.size===335&&d.displayOnly.size===69&&document.querySelectorAll('#villageMap path[data-unit]').length===404});
 const observed=await p.evaluate(({old,oldFeatures,rows,held})=>{const d=HistoryVillages.getData(),C=HistoryVillageCore,plan=C.shardGeometrySelection(d.registry,old),m=C.shardReferenceMatches(old,oldFeatures),g=C.shardCombinedReferences(old,oldFeatures),l=C.displayLocations(old,plan,oldFeatures,m,g,d.registry),dom=new Map([...document.querySelectorAll('#villageMap path[data-unit]')].map(e=>[e.dataset.unit,e]));return {prior:[m.size,g.size,l.size],current:[d.matches.size,d.combined.size,d.displayOnly.size,dom.size],oldExact:JSON.stringify([...m])===JSON.stringify([...d.matches].slice(0,m.size)),locatorsExact:JSON.stringify([...l])===JSON.stringify([...d.displayOnly]),rows:rows.map(r=>{const x=d.matches.get(r.id),el=dom.get(r.id);return [x?.id,x?.nameOfficial,x?.sourceReportingKey,x?.exactElectionDayBoundary,!!el,el?.dataset.locationOnly!=='true',!!el?.getAttribute('fill')&&!['none','transparent'].includes(el.getAttribute('fill'))]}),held:held.map(r=>[d.matches.has(r.id),d.displayOnly.has(r.id),d.combined.has(r.id),dom.has(r.id)]),request:performance.getEntriesByType('resource').map(x=>x.name).filter(x=>x.includes('/assets/village-elections/2005-township-regional/10003.json?')).map(x=>new URL(x).pathname+new URL(x).search)};},{old,oldFeatures,rows:proof.rows,held:proof.held});
 assert.deepEqual(observed.prior,[136,0,69]);assert.deepEqual(observed.current,[335,0,69,404]);assert.ok(observed.oldExact&&observed.locatorsExact);assert.deepEqual(observed.rows,proof.rows.map(r=>[r.mapId,r.name,s.units.find(u=>u.id===r.id).originalReportingKey,false,true,true,true]));assert.deepEqual(observed.held,proof.held.map(()=>[false,false,false,false]));assert.ok(observed.request.every(x=>x.endsWith('?v=20261230-taoyuan2005-township135-v1'))&&observed.request.length);
 for(const town of ['1000305A','10003060','10003110']){const row=proof.rows.find(r=>r.townCode===town),u=s.units.find(x=>x.id===row.id);await p.selectOption('#villageTownFilter',town);const shape=p.locator('#villageMap path[data-unit="'+row.id+'"]');await shape.waitFor();await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));const detail=(await p.locator('#historyResultDialog').innerText()).replace(/,/g,'');for(const v of u.votes)assert.ok(detail.includes(String(v[1])));await p.keyboard.press('Escape');await p.locator('#historyResultDialog[open]').waitFor({state:'hidden'});}
 await p.close();
});
test('2005 Taoyuan township 135 stable historical references preserve all 69 locator units',{timeout:120000},async t=>{
 const proof=JSON.parse(await readFile('reports/research-handoffs/20261230-2005-taoyuan-township135/proof.json','utf8')),s=JSON.parse(await readFile(proof.sourceFile,'utf8')),old={...s};delete old.taoyuan2005Township135Reference;
 const sha=b=>createHash('sha256').update(b).digest('hex');assert.equal(sha(JSON.stringify(old)+'\n'),proof.oldShardSHA256);assert.equal(proof.exactElectionDayBoundary,false);
 const oldFeatures=[];for(const [i,file] of proof.geometry.geometryFiles.slice(0,3).entries()){const raw=await readFile(file,'utf8');assert.equal(sha(raw),proof.geometry.geometrySHA256s[i]);oldFeatures.push(...JSON.parse(raw));}
 const p=await page(t,route('township',2005,s.county));await p.waitForFunction(()=>{const d=window.HistoryVillages?.getData();return d?.shards?.some(x=>x.countyCode==='10003'&&x.year===2005)&&d.matches.size===335&&d.displayOnly.size===69&&document.querySelectorAll('#villageMap path[data-unit]').length===404});
 const observed=await p.evaluate(({old,oldFeatures,rows,held})=>{const d=HistoryVillages.getData(),C=HistoryVillageCore,plan=C.shardGeometrySelection(d.registry,old),m=C.shardReferenceMatches(old,oldFeatures),g=C.shardCombinedReferences(old,oldFeatures),l=C.displayLocations(old,plan,oldFeatures,m,g,d.registry),dom=new Map([...document.querySelectorAll('#villageMap path[data-unit]')].map(e=>[e.dataset.unit,e]));return {prior:[m.size,g.size,l.size],current:[d.matches.size,d.combined.size,d.displayOnly.size,dom.size],oldExact:JSON.stringify([...m])===JSON.stringify([...d.matches].slice(0,m.size)),locatorsExact:JSON.stringify([...l])===JSON.stringify([...d.displayOnly]),rows:rows.map(r=>{const x=d.matches.get(r.id),el=dom.get(r.id);return [x?.id,x?.nameOfficial,x?.sourceReportingKey,x?.exactElectionDayBoundary,!!el,el?.dataset.locationOnly!=='true',!!el?.getAttribute('fill')&&!['none','transparent'].includes(el.getAttribute('fill'))]}),held:held.map(r=>[d.matches.has(r.id),d.displayOnly.has(r.id),d.combined.has(r.id),dom.has(r.id)]),request:performance.getEntriesByType('resource').map(x=>x.name).filter(x=>x.includes('/assets/village-elections/2005-township-regional/10003.json?')).map(x=>new URL(x).pathname+new URL(x).search)};},{old,oldFeatures,rows:proof.rows,held:proof.held});
 assert.deepEqual(observed.prior,[200,0,69]);assert.deepEqual(observed.current,[335,0,69,404]);assert.ok(observed.oldExact&&observed.locatorsExact);assert.deepEqual(observed.rows,proof.rows.map(r=>[r.mapId,r.name,s.units.find(u=>u.id===r.id).originalReportingKey,false,true,true,true]));assert.deepEqual(observed.held,proof.held.map(()=>[false,false,false,false]));assert.ok(observed.request.every(x=>x.endsWith('?v=20261230-taoyuan2005-township135-v1'))&&observed.request.length);
 for(const town of ['10003020','1000304A','10003090']){const row=proof.rows.find(r=>r.townCode===town),u=s.units.find(x=>x.id===row.id);await p.selectOption('#villageTownFilter',town);const shape=p.locator('#villageMap path[data-unit="'+row.id+'"]');await shape.waitFor();await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));const detail=(await p.locator('#historyResultDialog').innerText()).replace(/,/g,'');for(const v of u.votes)assert.ok(detail.includes(String(v[1])));await p.keyboard.press('Escape');await p.locator('#historyResultDialog[open]').waitFor({state:'hidden'});}
 await p.close();
});

test('2005 Miaoli Changhua township61 stable historical references preserve all older matches and locator units',{timeout:120000},async t=>{
 const P=JSON.parse(await readFile('reports/research-handoffs/20261230-2005-miaoli-changhua-township61/proof.json','utf8'));
 for(const [co,proof] of Object.entries(P.counties)){
  const s=JSON.parse(await readFile(proof.sourceFile,'utf8')),old={...s};delete old.mc2005Township61Reference;
  const sha=b=>createHash('sha256').update(b).digest('hex');assert.equal(sha(JSON.stringify(old)+'\n'),proof.oldShardSHA256);assert.equal(P.exactElectionDayBoundary,false);
  const oldFeatures=[];for(const [i,file] of proof.geometry.geometryFiles.slice(0,-1).entries()){const raw=await readFile(file,'utf8');assert.equal(sha(raw),proof.geometry.geometrySHA256s[i]);oldFeatures.push(...JSON.parse(raw));}
  const p=await page(t,route('township',2005,s.county));await p.waitForFunction(({co,m,l})=>{const d=window.HistoryVillages?.getData();return d?.shards?.some(x=>x.countyCode===co&&x.year===2005)&&d.matches.size===m&&d.displayOnly.size===l&&document.querySelectorAll('#villageMap path[data-unit]').length===m+l},{co,m:proof.expectedRuntime.matched,l:proof.expectedRuntime.locations});
  const observed=await p.evaluate(({co,old,oldFeatures,rows,held})=>{const d=HistoryVillages.getData(),C=HistoryVillageCore,plan=C.shardGeometrySelection(d.registry,old),m=C.shardReferenceMatches(old,oldFeatures),g=C.shardCombinedReferences(old,oldFeatures),l=C.displayLocations(old,plan,oldFeatures,m,g,d.registry),dom=new Map([...document.querySelectorAll('#villageMap path[data-unit]')].map(e=>[e.dataset.unit,e]));return {prior:[m.size,g.size,l.size],current:[d.matches.size,d.combined.size,d.displayOnly.size,dom.size],oldExact:JSON.stringify([...m])===JSON.stringify([...d.matches].slice(0,m.size)),locatorsExact:JSON.stringify([...l])===JSON.stringify([...d.displayOnly]),rows:rows.map(r=>{const x=d.matches.get(r.id),el=dom.get(r.id);return [x?.id,x?.nameOfficial,x?.sourceReportingKey,x?.exactElectionDayBoundary,!!el,el?.dataset.locationOnly!=='true',!!el?.getAttribute('fill')&&!['none','transparent'].includes(el.getAttribute('fill'))]}),held:held.map(r=>[d.matches.has(r.id),d.displayOnly.has(r.id),d.combined.has(r.id),dom.has(r.id)]),request:performance.getEntriesByType('resource').map(x=>x.name).filter(x=>x.includes('/assets/village-elections/2005-township-regional/'+co+'.json?')).map(x=>new URL(x).pathname+new URL(x).search)};},{co,old,oldFeatures,rows:proof.rows,held:proof.held});
  assert.deepEqual(observed.prior,[proof.oldRuntime.matched,proof.oldRuntime.groups,proof.oldRuntime.locations]);assert.deepEqual(observed.current,[proof.expectedRuntime.matched,0,proof.expectedRuntime.locations,proof.expectedRuntime.matched+proof.expectedRuntime.locations]);assert.ok(observed.oldExact&&observed.locatorsExact);assert.deepEqual(observed.rows,proof.rows.map(r=>[r.mapId,r.name,s.units.find(u=>u.id===r.id).originalReportingKey,false,true,true,true]));assert.deepEqual(observed.held,proof.held.map(()=>[false,false,false,false]));assert.ok(observed.request.every(x=>x.endsWith('20261230-mc2005-township61-v1'))&&observed.request.length);
  const row=proof.rows[0],u=s.units.find(x=>x.id===row.id);await p.selectOption('#villageTownFilter',row.townCode);const shape=p.locator('#villageMap path[data-unit="'+row.id+'"]');await shape.waitFor();await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));const detail=(await p.locator('#historyResultDialog').innerText()).replace(/,/g,'');for(const v of u.votes)assert.ok(detail.includes(String(v[1])));await p.keyboard.press('Escape');await p.locator('#historyResultDialog[open]').waitFor({state:'hidden'});await p.close();
 }
});

test('2005 Fengshan township74 stable historical references preserve all older matches and locator units',{timeout:120000},async t=>{
 const P=JSON.parse(await readFile('reports/research-handoffs/20261230-2005-kaohsiung-fengshan-township74/proof.json','utf8')),P71=JSON.parse(await readFile('reports/research-handoffs/20261231-2005-kaohsiung-township-sameday71/proof.json','utf8'));
 const {default:V}=await import('../history-village-core.js'),{default:{verifyAndPriorKaohsiung71}}=await import('./helpers/kaohsiung-township2005-proof.cjs');
 for(const [co,proof] of [["10012",P]]){
  const raw=await readFile(proof.sourceFile,'utf8'),s=JSON.parse(raw),sha=b=>createHash('sha256').update(b).digest('hex'),registry=JSON.parse(await readFile('assets/village-geography.json','utf8'));
  assert.equal(sha(raw),'45c93b37ea92b591ddea5d8168c0fb28a3f2afc08f31849d88d0b6f797a2c192');assert.deepEqual(s.kaohsiung2005Township71Reference,P71.pin);
  const prior74=verifyAndPriorKaohsiung71(s,V,registry),old={...prior74};delete old.fengshan2005Township74Reference;
  assert.equal(sha(JSON.stringify(prior74)+'\n'),P71.pin.oldShardSHA256);assert.equal(sha(JSON.stringify(old)+'\n'),proof.oldShardSHA256);assert.equal(P.exactElectionDayBoundary,false);
  const priorFeatures=[];for(const [i,file] of proof.geometry.geometryFiles.entries()){const raw=await readFile(file,'utf8');assert.equal(sha(raw),proof.geometry.geometrySHA256s[i]);priorFeatures.push(...JSON.parse(raw));}
  const oldFeatures=priorFeatures.slice(0,priorFeatures.length-proof.geometry.geometryLengths.at(-1));assert.equal(priorFeatures.length,388);assert.equal(sha(JSON.stringify(priorFeatures)+'\n'),P71.pin.oldGeometrySHA256);
  const p=await page(t,route('township',2005,s.county));await p.waitForFunction(co=>{const d=window.HistoryVillages?.getData();return d?.shards?.some(x=>x.countyCode===co&&x.year===2005)&&d.matches.size===405&&d.displayOnly.size===3&&document.querySelectorAll('#villageMap path[data-unit]').length===408},co);
  const observed=await p.evaluate(({co,old,prior74,oldFeatures,priorFeatures,rows,held,rows71,held71,pin})=>{const d=HistoryVillages.getData(),C=HistoryVillageCore,plan=C.shardGeometrySelection(d.registry,old),m=C.shardReferenceMatches(old,oldFeatures),g=C.shardCombinedReferences(old,oldFeatures),l=C.displayLocations(old,plan,oldFeatures,m,g,d.registry),plan74=C.shardGeometrySelection(d.registry,prior74),m74=C.shardReferenceMatches(prior74,priorFeatures),g74=C.shardCombinedReferences(prior74,priorFeatures),l74=C.displayLocations(prior74,plan74,priorFeatures,m74,g74,d.registry),dom=new Map([...document.querySelectorAll('#villageMap path[data-unit]')].map(e=>[e.dataset.unit,e]));const exact=(x,y)=>JSON.stringify(x)===JSON.stringify(y),visible=r=>{const x=d.matches.get(r.id),el=dom.get(r.id);return [x?.id,x?.nameOfficial,x?.sourceReportingKey,x?.exactElectionDayBoundary,!!el,el?.dataset.locationOnly!=='true',!!el?.getAttribute('fill')&&!['none','transparent'].includes(el.getAttribute('fill'))]},promoted=[...l74].filter(([id])=>Object.hasOwn(pin.unitCodes,id)),remaining=[...l74].filter(([id])=>!Object.hasOwn(pin.unitCodes,id));return {prior:[m.size,g.size,l.size],prior74:[m74.size,g74.size,l74.size],current:[d.matches.size,d.combined.size,d.displayOnly.size,dom.size],oldExact:exact([...m],[...m74].filter(([id])=>m.has(id)))&&exact([...m],[...d.matches].filter(([id])=>m.has(id))),prior74Exact:exact([...m74],[...d.matches].filter(([id])=>m74.has(id))),locatorsExact:exact([...l],[...l74])&&exact(remaining,[...d.displayOnly]),promoted:promoted.map(([id])=>[id,d.matches.get(id)?.id,d.displayOnly.has(id)]),newOnly: [...d.matches].filter(([id])=>!m74.has(id)).map(([id,v])=>[id,v.id]).sort((a,b)=>a[0].localeCompare(b[0])),rows:rows.map(visible),rows71:rows71.map(visible),held:held.map(r=>[d.matches.has(r.id),d.displayOnly.has(r.id),d.combined.has(r.id),dom.has(r.id)]),held71:held71.map(([id])=>[d.matches.has(id),d.combined.has(id),d.displayOnly.has(id),dom.has(id)]),request:performance.getEntriesByType('resource').map(x=>x.name).filter(x=>x.includes('/assets/village-elections/2005-township-regional/'+co+'.json?')).map(x=>new URL(x).pathname+new URL(x).search)};},{co,old,prior74,oldFeatures,priorFeatures,rows:proof.rows,held:proof.held,rows71:P71.rows,held71:P71.hold,pin:P71.pin});
  assert.deepEqual(observed.prior,[proof.oldRuntime.matched,proof.oldRuntime.groups,proof.oldRuntime.locations]);assert.deepEqual(observed.prior74,[proof.expectedRuntime.matched,0,proof.expectedRuntime.locations]);assert.deepEqual(observed.current,[405,0,3,408]);assert.ok(observed.oldExact&&observed.prior74Exact&&observed.locatorsExact);assert.equal(observed.promoted.length,18);assert.deepEqual(observed.promoted,["01:012:00:019:0345","01:012:00:019:0346","01:012:00:019:0352","01:012:00:019:0353","01:012:00:019:0354","01:012:00:019:0355","01:012:00:019:0356","01:012:00:019:0357","01:012:00:019:0358","01:012:00:019:0359","01:012:00:019:0360","01:012:00:019:0361","01:012:00:019:0362","01:012:00:019:0363","01:012:00:019:0364","01:012:00:019:0365","01:012:00:019:0368","01:012:00:019:0369"].map(id=>[id,P71.pin.unitCodes[id],false]));assert.deepEqual(observed.newOnly,Object.entries(P71.pin.unitCodes).sort((a,b)=>a[0].localeCompare(b[0])));assert.deepEqual(observed.rows,proof.rows.map(r=>[r.mapId,r.name,s.units.find(u=>u.id===r.id).originalReportingKey,false,true,true,true]));assert.deepEqual(observed.rows71,P71.rows.map(r=>[r.mapId,r.name,r.sourceReportingKey,false,true,true,true]));assert.deepEqual(observed.held,proof.held.map(()=>[false,false,false,false]));assert.equal(observed.held71.length,15);assert.deepEqual(observed.held71,P71.hold.map(([id])=>[false,false,["01:012:00:019:0347","01:012:00:019:0351","01:012:00:019:0366"].includes(id),["01:012:00:019:0347","01:012:00:019:0351","01:012:00:019:0366"].includes(id)]));assert.ok(observed.request.every(x=>x.endsWith('?v=20261230-fengshan2005-township74-v1-20261231-kaohsiung2005-township71-v1'))&&observed.request.length);
  for(const row of [proof.rows[0],P71.rows[0]]){const u=s.units.find(x=>x.id===row.id);await p.selectOption('#villageTownFilter',row.townCode);const shape=p.locator('#villageMap path[data-unit="'+row.id+'"]');await shape.waitFor();await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));const detail=(await p.locator('#historyResultDialog').innerText()).replace(/,/g,'');for(const v of u.votes)assert.ok(detail.includes(String(v[1])));await p.keyboard.press('Escape');await p.locator('#historyResultDialog[open]').waitFor({state:'hidden'});}await p.close();
 }
});

test('2004 and 2005 Miaoli Changhua 122 newly admitted historical references retain original vote popups',{timeout:180000},async t=>{
 const C=require('../history-village-core.js'),H=require('./helpers/mc-2004-2005-122-proof.cjs');
 for(const [office,year,county,co] of [['legislative',2004,'苗栗县','10005'],['legislative',2004,'彰化县','10007'],['mayor',2006,'苗栗县','10005'],['mayor',2006,'彰化县','10007']]){
  const rawYear=office==='mayor'?2005:2004,file='assets/village-elections/'+rawYear+'-'+office+'-regional/'+co+'.json',s=JSON.parse(await readFile(file,'utf8')),checked=H.verifyAndPriorMC122(s,C),pin=s.mc2004Legislative61Reference||s.mc2005Mayor61Reference,q=JSON.parse(await readFile(pin.proofFile,'utf8')).counties[co];
  assert.equal(checked.ids.size,co==='10005'?21:40);assert.equal(q.newRuntime.matched-q.oldRuntime.matched,checked.ids.size);
  const p=await page(t,route(office,year,county,'regional'));
  await p.waitForFunction(({co,rawYear,n})=>{const d=HistoryVillages.getData();return d?.shards?.some(s=>s.countyCode===co&&s.year===rawYear)&&d.matches.size===n},{co,rawYear,n:q.newRuntime.matched});
  const pairs=Object.entries(q.unitCodes),rows=await p.evaluate(pairs=>{const d=HistoryVillages.getData(),els=[...document.querySelectorAll('#villageMap path[data-unit]')];return {counts:[d.matches.size,d.combined.size,d.displayOnly.size,els.length,new Set(els.map(x=>x.dataset.unit)).size],rows:pairs.map(([id])=>{const u=d.units.find(x=>x.id===id),m=d.matches.get(id),paths=els.filter(e=>e.dataset.unit===id);return [id,m?.id,m?.nameOfficial,m?.sourceReportingKey,m?.exactElectionDayBoundary,u?.votes,u?.statistics,paths.length,paths[0]?.dataset.locationOnly!=='true']})}},pairs);
  assert.deepEqual(rows.counts,[q.newRuntime.matched,q.newRuntime.groups,q.newRuntime.locations,q.newRuntime.matched+q.newRuntime.locations,q.newRuntime.matched+q.newRuntime.locations]);
  assert.deepEqual(rows.rows,pairs.map(([id,code])=>{const u=s.units.find(x=>x.id===id);return[id,code,u.nameOfficial,u.originalReportingKey,false,u.votes,u.statistics,1,true]}));
  const u=s.units.find(x=>x.id===pairs[0][0]),mapProofRaw=await readFile(pin.proofFile,'utf8');assert.equal(createHash('sha256').update(mapProofRaw).digest('hex'),pin.proofSHA256);
  const scope=await p.evaluate(({town,co,rawYear})=>{const d=HistoryVillages.getData(),s=d.shards.find(x=>x.countyCode===co&&x.year===rawYear);return {pin:s.mc2004Legislative61Reference||s.mc2005Mayor61Reference,townIds:[...new Set([...d.matches.keys(),...d.displayOnly.keys()])].filter(id=>d.units.some(x=>x.id===id&&x.townCode===town)).sort(),boundary:d.geometryByCounty.get(co)?.exactElectionDayBoundary}},{town:u.townCode,co,rawYear});assert.deepEqual(scope.pin,pin);assert.equal(scope.boundary,false);const townIds=scope.townIds;assert.ok(townIds.includes(u.id));
  await p.selectOption('#villageTownFilter',u.townCode);
  await p.waitForFunction(({town,ids})=>document.querySelector('#villageTownFilter').value===town&&JSON.stringify([...document.querySelectorAll('#villageMap path[data-unit]')].map(x=>x.dataset.unit).sort())===JSON.stringify(ids),{town:u.townCode,ids:townIds});
  const path=p.locator('#villageMap path[data-unit="'+u.id+'"][tabindex="0"]');await path.waitFor();assert.notEqual(await path.getAttribute('data-location-only'),'true');const fill=await path.getAttribute('fill');assert.ok(fill&&fill!=='none'&&fill!=='transparent');assert.equal(await p.locator('#historyResultDialog').evaluate(d=>d.open),false);await path.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();
  assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));assert.match(await p.locator('#historyDialogMessage').innerText(),/历史参考边界/);
  const voteSource=s.provenance.find(x=>x.delivery===(office==='mayor'?'official_direct_original_scope':'official_direct_village_and_town_scope')&&x.url.startsWith('https://db.cec.gov.tw/static/elections/data/tickets/'));assert.ok(voteSource&&/^[0-9a-f]{64}$/.test(voteSource.sha256));const sourceLink=p.locator('#historyDialogMessage a');assert.equal(await sourceLink.count(),1);assert.equal(await sourceLink.getAttribute('href'),voteSource.url);assert.match(await sourceLink.innerText(),/原始票表/);
  const popup=await p.locator('#historyDialogRows tr').evaluateAll(rs=>rs.map(r=>[Number(r.cells[0].textContent.trim()),Number(r.cells[5].textContent.replace(/,/g,'').trim())]).sort((a,b)=>a[0]-b[0]));
  assert.deepEqual(popup,u.votes.map(([id,v])=>[Number(s.candidates.find(c=>c.id===id).number),v]).sort((a,b)=>a[0]-b[0]));assert.equal(popup.reduce((sum,r)=>sum+r[1],0),u.statistics.valid_votes);
  await p.locator('#closeHistoryResult').click();await p.locator('#historyResultDialog[open]').waitFor({state:'hidden'});
  assert.deepEqual(await p.locator('#villageDetail table').nth(1).locator('tbody tr td').evaluateAll(cs=>cs.map(c=>Number(c.textContent.replace(/,/g,'').trim()))),['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>u.statistics[k]));
  const version=office==='mayor'?'mc2005-mayor61-v1':'mc2004-legislative61-v2';assert.ok(await p.evaluate(({file,version})=>performance.getEntriesByType('resource').some(e=>e.name.includes(file+'?v=')&&e.name.endsWith(version)),{file,version}));
 }
});

test('2004 Hsinchu East Taitung City and Xinying 116 exact historical references preserve original result popups',{timeout:180000},async t=>{
 const C=require('../history-village-core.js'),registry=require('../assets/village-geography.json');
 const cases=[
  ['新竹市','10018','10018010','hsinchuEast2004Stable44Reference',44,44,'20270102-hsinchu2004-east44-v1'],
  ['台东县','10014','source:03:014:001','taitungCity2004Stable46Reference',46,0,'20270102-taitung2004-city46-v1'],
  ['台南县','10011','10011010','xinying2004Stable26Reference',26,26,'20270102-xinying2004-stable26-v1']
 ];
 const sorted=x=>[...x].sort((a,b)=>String(a[0]??a).localeCompare(String(b[0]??b)));
 const signatures=m=>sorted([...m].map(([id,v])=>[id,v.id??null,v.nameOfficial??null,v.sourceReportingKey??null,v.exactElectionDayBoundary??null]));
 for(const [county,co,town,marker,n,upgrades,version] of cases){
  const file='assets/village-elections/2004-legislative-regional/'+co+'.json',s=JSON.parse(await readFile(file,'utf8')),pin=s[marker],old={...s};delete old[marker];const pbytes=await readFile(pin.proofFile,'utf8'),q=JSON.parse(pbytes);
  assert.equal(createHash('sha256').update(JSON.stringify(old)+'\n').digest('hex'),pin.oldShardSHA256);assert.equal(createHash('sha256').update(pbytes).digest('hex'),pin.proofSHA256);assert.equal(q.exactElectionDayBoundary,false);assert.equal(q.formalDataUnchanged,true);assert.equal(q.sourceCodesUnchanged,true);
  const pairs=Object.entries(pin.unitCodes),oldPlan=C.shardGeometrySelection(registry,old),plan=C.shardGeometrySelection(registry,s),features=plan.files.flatMap(f=>require('../'+f)),oldFeatures=oldPlan.files.flatMap(f=>require('../'+f)),om=C.shardReferenceMatches(old,oldFeatures),og=C.shardCombinedReferences(old,oldFeatures),ol=C.displayLocations(old,oldPlan,oldFeatures,om,og,registry),nm=C.shardReferenceMatches(s,features),ng=C.shardCombinedReferences(s,features),nl=C.displayLocations(s,plan,features,nm,ng,registry);
  assert.equal(pairs.length,n);assert.equal(plan.exactElectionDayBoundary,false);assert.deepEqual([om.size,og.size,ol.size],[q.oldRuntime.matched,q.oldRuntime.groups,q.oldRuntime.locations]);assert.deepEqual([nm.size,ng.size,nl.size],[q.newRuntime.matched,q.newRuntime.groups,q.newRuntime.locations]);
  assert.deepEqual([...nm].filter(([id])=>om.has(id)),[...om]);assert.deepEqual([...ng],[...og]);assert.deepEqual([...nl],[...ol].filter(([id])=>!Object.hasOwn(pin.unitCodes,id)));assert.equal([...ol].filter(([id])=>Object.hasOwn(pin.unitCodes,id)).length,upgrades);assert.deepEqual(sorted([...nm].filter(([id])=>!om.has(id)).map(([id,x])=>[id,x.id])),sorted(pairs));
  const p=await page(t,route('legislative',2004,county,'regional'));
  await p.waitForFunction(({co,n})=>{const d=HistoryVillages.getData();return d?.shards?.some(s=>s.countyCode===co&&s.year===2004)&&d.matches.size===n},{co,n:q.newRuntime.matched});
  const observed=await p.evaluate(({co,marker,pairs})=>{const d=HistoryVillages.getData(),els=[...document.querySelectorAll('#villageMap path[data-unit]')],shard=d.shards.find(x=>x.countyCode===co&&x.year===2004),sorted=x=>[...x].sort((a,b)=>String(a[0]??a).localeCompare(String(b[0]??b))),sig=m=>sorted([...m].map(([id,v])=>[id,v.id??null,v.nameOfficial??null,v.sourceReportingKey??null,v.exactElectionDayBoundary??null]));return {pin:shard[marker],boundary:d.geometryByCounty.get(co)?.exactElectionDayBoundary,strict:sig(d.matches),loc:sig(d.displayOnly),groups:d.combined.size,paths:els.map(e=>[e.dataset.unit,e.dataset.locationOnly==='true']).sort((a,b)=>a[0].localeCompare(b[0])),rows:pairs.map(([id])=>{const u=d.units.find(x=>x.id===id),m=d.matches.get(id),path=els.filter(e=>e.dataset.unit===id);return [id,m?.id,m?.nameOfficial,m?.sourceReportingKey,m?.exactElectionDayBoundary,u?.townCode,u?.sourceCode,u?.votes,u?.statistics,path.length,path[0]?.dataset.locationOnly!=='true',!!path[0]?.getAttribute('fill')&&!['none','transparent'].includes(path[0]?.getAttribute('fill'))]})}},{co,marker,pairs});
  assert.deepEqual(observed.pin,pin);assert.equal(observed.boundary,false);assert.deepEqual(observed.strict,signatures(nm));assert.deepEqual(observed.loc,signatures(nl));assert.equal(observed.groups,0);assert.deepEqual(observed.paths,sorted([...nm.keys()].map(id=>[id,false]).concat([...nl.keys()].map(id=>[id,true]))));
  assert.deepEqual(observed.rows,pairs.map(([id,code])=>{const u=s.units.find(x=>x.id===id);return [id,code,u.nameOfficial,u.originalReportingKey,false,town,null,u.votes,u.statistics,1,true,true]}));
  const u=s.units.find(x=>x.id===pairs[0][0]),townIds=[...nm.keys(),...nl.keys()].filter(id=>s.units.some(x=>x.id===id&&x.townCode===town)).sort();assert.ok(townIds.includes(u.id));assert.equal(u.townCode,town);
  await p.selectOption('#villageTownFilter',town);await p.waitForFunction(({town,ids})=>document.querySelector('#villageTownFilter').value===town&&JSON.stringify([...document.querySelectorAll('#villageMap path[data-unit]')].map(x=>x.dataset.unit).sort())===JSON.stringify(ids),{town,ids:townIds});
  const shape=p.locator('#villageMap path[data-unit="'+u.id+'"][tabindex="0"]');await shape.waitFor();assert.notEqual(await shape.getAttribute('data-location-only'),'true');assert.equal(await p.locator('#historyResultDialog').evaluate(d=>d.open),false);await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));assert.match(await p.locator('#historyDialogMessage').innerText(),/历史参考边界/);
  const src=s.provenance.find(x=>x.delivery==='official_direct_village_and_town_scope'&&x.url.startsWith('https://db.cec.gov.tw/static/elections/data/tickets/'));assert.ok(src&&/^[0-9a-f]{64}$/.test(src.sha256));const link=p.locator('#historyDialogMessage a');assert.equal(await link.count(),1);assert.equal(await link.getAttribute('href'),src.url);assert.match(await link.innerText(),/原始票表/);
  const votes=await p.locator('#historyDialogRows tr').evaluateAll(rs=>rs.map(r=>[Number(r.cells[0].textContent.trim()),Number(r.cells[5].textContent.replace(/,/g,'').trim())]).sort((a,b)=>a[0]-b[0]));assert.deepEqual(votes,u.votes.map(([id,v])=>[Number(s.candidates.find(c=>c.id===id).number),v]).sort((a,b)=>a[0]-b[0]));assert.equal(votes.reduce((n,r)=>n+r[1],0),u.statistics.valid_votes);
  await p.locator('#closeHistoryResult').click();await p.locator('#historyResultDialog[open]').waitFor({state:'hidden'});assert.deepEqual(await p.locator('#villageDetail table').nth(1).locator('tbody tr td').evaluateAll(cs=>cs.map(c=>Number(c.textContent.replace(/,/g,'').trim()))),['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>u.statistics[k]));
  assert.ok(await p.evaluate(({file,version})=>performance.getEntriesByType('resource').some(e=>e.name.includes(file+'?v=')&&e.name.endsWith(version)),{file,version}));await p.close();
 }
});

test('2004 Tainan city 41 newly rendered and 37 location upgrades retain old locations and original CEC result popup source',{timeout:120000},async t=>{
 const C=require('../history-village-core.js'),H=require('./helpers/tn2004city-stable78-proof.cjs'),P=JSON.parse(await readFile('reports/research-handoffs/20270102-2004-tainan-city-stable78/proof.json','utf8')),s=JSON.parse(await readFile(P.sourceFile,'utf8')),old=H.verifyAndPriorTN0421(s,C).shard,G=require('../assets/village-geography.json'),f=(await Promise.all(P.geometryFiles.map(async x=>JSON.parse(await readFile(x,'utf8'))))).flat(),plan=C.shardGeometrySelection(G,s),m=C.shardReferenceMatches(s,f),g=C.shardCombinedReferences(s,f),l=C.displayLocations(s,plan,f,m,g,G);
 const p=await page(t,route('legislative',2004,'台南市','regional'));
 await p.waitForFunction(()=>{const d=HistoryVillages.getData();return d?.shards?.some(s=>s.countyCode==='10021'&&s.year===2004)&&d.matches.size===220&&d.displayOnly.size===2&&document.querySelectorAll('#villageMap path[data-unit]').length===222;});
 const paths=await p.evaluate(()=>[...document.querySelectorAll('#villageMap path[data-unit]')].map(e=>[e.dataset.unit,e.dataset.locationOnly==='true']).sort((a,b)=>a[0].localeCompare(b[0])));assert.deepEqual(paths,[...m.keys()].map(id=>[id,false]).concat([...l.keys()].map(id=>[id,true])).sort((a,b)=>a[0].localeCompare(b[0])));
 for(const town of ['東區','南區']){
  const row=P.rows.find(r=>r.town===town),u=s.units.find(x=>x.id===row.id),ids=[...m.keys(),...l.keys()].filter(id=>s.units.some(x=>x.id===id&&x.townCode===u.townCode)).sort();
  await p.selectOption('#villageTownFilter',u.townCode);await p.waitForFunction(({town,ids})=>document.querySelector('#villageTownFilter').value===town&&JSON.stringify([...document.querySelectorAll('#villageMap path[data-unit]')].map(e=>e.dataset.unit).sort())===JSON.stringify(ids),{town:u.townCode,ids});
  const shape=p.locator('#villageMap path[data-unit="'+u.id+'"][tabindex="0"]');assert.notEqual(await shape.getAttribute('data-location-only'),'true');await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();
  assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));assert.match(await p.locator('#historyDialogMessage').innerText(),/历史参考边界/);assert.equal(await p.locator('#historyDialogMessage a').count(),1);assert.equal(await p.locator('#historyDialogMessage a').getAttribute('href'),s.provenance[0].url);
  const popup=await p.locator('#historyDialogRows tr').evaluateAll(rs=>rs.map(r=>[Number(r.cells[0].textContent.trim()),Number(r.cells[5].textContent.replace(/,/g,'').trim())]).sort((a,b)=>a[0]-b[0]));assert.deepEqual(popup,u.votes.map(([id,v])=>[Number(s.candidates.find(c=>c.id===id).number),v]).sort((a,b)=>a[0]-b[0]));
  await p.locator('#closeHistoryResult').click();await p.locator('#historyResultDialog[open]').waitFor({state:'hidden'});assert.deepEqual(await p.locator('#villageDetail table').nth(1).locator('tbody tr td').evaluateAll(cs=>cs.map(c=>Number(c.textContent.replace(/,/g,'').trim()))),['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>u.statistics[k]));
 }
});

test('2004 Keelung 59 exact historical reference upgrades retain old locations and original CEC result popup source',{timeout:120000},async t=>{
 const C=require('../history-village-core.js'),H=require('./helpers/keelung2004-stable59-proof.cjs'),P=JSON.parse(await readFile('reports/research-handoffs/20270102-2004-keelung-stable59/proof.json','utf8')),s=JSON.parse(await readFile(P.sourceFile,'utf8')),old=H.verifyAndPriorKeelung2004Stable59(s,C),G=require('../assets/village-geography.json'),f=JSON.parse(await readFile(P.geometry.file,'utf8')),plan=C.shardGeometrySelection(G,s),m=C.shardReferenceMatches(s,f),g=C.shardCombinedReferences(s,f),l=C.displayLocations(s,plan,f,m,g,G);
 const p=await page(t,route('legislative',2004,'基隆市','regional'));
 await p.waitForFunction(()=>{const d=HistoryVillages.getData();return d?.shards?.some(s=>s.countyCode==='10017'&&s.year===2004)&&d.matches.size===151&&d.displayOnly.size===3&&document.querySelectorAll('#villageMap path[data-unit]').length===154;});
 const paths=await p.evaluate(()=>[...document.querySelectorAll('#villageMap path[data-unit]')].map(e=>[e.dataset.unit,e.dataset.locationOnly==='true']).sort((a,b)=>a[0].localeCompare(b[0])));assert.deepEqual(paths,[...m.keys()].map(id=>[id,false]).concat([...l.keys()].map(id=>[id,true])).sort((a,b)=>a[0].localeCompare(b[0])));
 for(const town of ['七堵區','安樂區','信義區']){
  const row=P.rows.find(r=>r.town===town),u=s.units.find(x=>x.id===row.id),ids=[...m.keys(),...l.keys()].filter(id=>s.units.some(x=>x.id===id&&x.townCode===u.townCode)).sort();
  await p.selectOption('#villageTownFilter',u.townCode);await p.waitForFunction(({town,ids})=>document.querySelector('#villageTownFilter').value===town&&JSON.stringify([...document.querySelectorAll('#villageMap path[data-unit]')].map(e=>e.dataset.unit).sort())===JSON.stringify(ids),{town:u.townCode,ids});
  const shape=p.locator('#villageMap path[data-unit="'+u.id+'"][tabindex="0"]');assert.notEqual(await shape.getAttribute('data-location-only'),'true');await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();
  assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));assert.match(await p.locator('#historyDialogMessage').innerText(),/历史参考边界/);assert.equal(await p.locator('#historyDialogMessage a').count(),1);assert.equal(await p.locator('#historyDialogMessage a').getAttribute('href'),P.raw[0].url);
  const popup=await p.locator('#historyDialogRows tr').evaluateAll(rs=>rs.map(r=>[Number(r.cells[0].textContent.trim()),Number(r.cells[5].textContent.replace(/,/g,'').trim())]).sort((a,b)=>a[0]-b[0]));assert.deepEqual(popup,u.votes.map(([id,v])=>[Number(s.candidates.find(c=>c.id===id).number),v]).sort((a,b)=>a[0]-b[0]));
  await p.locator('#closeHistoryResult').click();await p.locator('#historyResultDialog[open]').waitFor({state:'hidden'});assert.deepEqual(await p.locator('#villageDetail table').nth(1).locator('tbody tr td').evaluateAll(cs=>cs.map(c=>Number(c.textContent.replace(/,/g,'').trim()))),['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>u.statistics[k]));
 }
});

test('Miaoli 2026 Indigenous official village codes retain source-specific partial maps and whole groups',{timeout:120000},async t=>{
 const C=require('../history-village-core.js'),G=require('../assets/village-geography.json'),proof='sources/history-expansion/research/2026-miaoli-indigenous-ris-cec-official-code-424/evidence.json',P=JSON.parse(await readFile(proof,'utf8'));
 for(const [b,n,whole,total,codeN] of [['plains',226,17,253,209],['mountain',216,14,257,215]]){
  const q=P.shards.find(x=>x.ballot===b),s=JSON.parse(await readFile(q.new.path,'utf8')),prior=C.miaoli2026IndigenousOfficialCodesPrior(s);assert.ok(prior);const plan=C.shardGeometrySelection(G,s),f=plan.files.flatMap(x=>require('../'+x)),m=C.shardReferenceMatches(s,f),g=C.shardCombinedReferences(s,f);assert.deepEqual([m.size,g.size,s.units.length],[n,whole,total]);assert.deepEqual(m,C.shardReferenceMatches(prior,f));assert.deepEqual(g,C.shardCombinedReferences(prior,f));
  const p=await page(t,route('council',2026,'苗栗县',b));await p.waitForFunction(([b,n,whole])=>HistoryVillages.getData()?.d?.ballot===b&&HistoryVillages.getData()?.matches.size===n&&HistoryVillages.getData()?.combined.size===whole&&document.querySelectorAll('#villageMap path[data-unit]').length===n+whole,[b,n,whole]);
  assert.ok(await p.evaluate(file=>performance.getEntriesByType('resource').some(e=>e.name.includes(file+'?v=')&&e.name.endsWith('20270102-miaoli-indigenous424-ris-v1')),q.new.path));
  const ids=await p.evaluate(()=>[...document.querySelectorAll('#villageMap path[data-unit]')].map(x=>x.dataset.unit).sort());assert.deepEqual(ids,[...m.keys(),...g.keys()].sort());
  const actual=await p.evaluate(()=>HistoryVillages.getData().units.map(u=>[u.id,u.sourceCode]));assert.deepEqual(actual,s.units.map(u=>[u.id,u.sourceCode]));assert.equal(actual.filter(x=>x[1]).length,codeN);
  const u=s.units.find(x=>x.id===q.acceptedRows[0].id);await p.selectOption('#villageTownFilter',u.townCode);const shape=p.locator('#villageMap path[data-unit="'+u.id+'"][tabindex="0"]');await shape.waitFor();await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.match(await p.locator('#historyDialogMessage').innerText(),new RegExp('同期户政官方村里代码[^\n]*'+u.sourceCode));assert.equal(await p.locator('#historyDialogMessage a[href="'+proof+'"]').count(),1);
  const votes=await p.locator('#historyDialogRows tr').evaluateAll(rs=>rs.map(r=>[Number(r.cells[0].textContent.trim()),Number(r.cells[5].textContent.replace(/,/g,'').trim())]).sort((a,b)=>a[0]-b[0]));assert.deepEqual(votes,u.votes.map(([id,v])=>[Number(s.candidates.find(c=>c.id===id).number),v]).sort((a,b)=>a[0]-b[0]));await p.locator('#closeHistoryResult').click();await p.locator('#historyResultDialog[open]').waitFor({state:'hidden'});assert.deepEqual(await p.locator('#villageDetail table').nth(1).locator('tbody tr td').evaluateAll(cs=>cs.map(c=>Number(c.textContent.replace(/,/g,'').trim()))),['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>u.statistics[k]));
  const hold=s.units.find(x=>q.held.some(y=>y.id===x.id)&&x.unitType==='village'&&m.has(x.id));assert.equal(hold.sourceCode,null);
  await p.selectOption('#villageTownFilter',hold.townCode);const hs=p.locator('#villageMap path[data-unit="'+hold.id+'"][tabindex="0"]');await hs.waitFor();await hs.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.equal(await p.locator('#historyDialogMessage a[href="'+proof+'"]').count(),0);await p.locator('#closeHistoryResult').click();await p.close();
 }
});

test('Yunlin 2026 Indigenous official village codes retain source-specific partial maps and whole groups',{timeout:120000},async t=>{
 const C=require('../history-village-core.js'),G=require('../assets/village-geography.json'),proof='sources/history-expansion/research/2026-yunlin-indigenous-ris-cec-official-code-281/evidence.json',P=JSON.parse(await readFile(proof,'utf8'));
 for(const [b,n,whole,total,codeN] of [['plains',162,1,163,151],['mountain',139,1,140,130]]){
  const q=P.shards.find(x=>x.ballot===b),s=JSON.parse(await readFile(q.new.path,'utf8')),prior=C.yunlin2026IndigenousOfficialCodesPrior(s);assert.ok(prior);const plan=C.shardGeometrySelection(G,s),f=plan.files.flatMap(x=>require('../'+x)),m=C.shardReferenceMatches(s,f),g=C.shardCombinedReferences(s,f);assert.deepEqual([m.size,g.size,s.units.length],[n,whole,total]);assert.deepEqual(m,C.shardReferenceMatches(prior,f));assert.deepEqual(g,C.shardCombinedReferences(prior,f));
  const p=await page(t,route('council',2026,'云林县',b));await p.waitForFunction(([b,n,whole])=>HistoryVillages.getData()?.d?.ballot===b&&HistoryVillages.getData()?.matches.size===n&&HistoryVillages.getData()?.combined.size===whole&&document.querySelectorAll('#villageMap path[data-unit]').length===n+whole,[b,n,whole]);
  assert.ok(await p.evaluate(file=>performance.getEntriesByType('resource').some(e=>e.name.includes(file+'?v=')&&e.name.endsWith('20270102-yunlin-indigenous281-ris-v1')),q.new.path));
  const ids=await p.evaluate(()=>[...document.querySelectorAll('#villageMap path[data-unit]')].map(x=>x.dataset.unit).sort());assert.deepEqual(ids,[...m.keys(),...g.keys()].sort());
  const actual=await p.evaluate(()=>HistoryVillages.getData().units.map(u=>[u.id,u.sourceCode]));assert.deepEqual(actual,s.units.map(u=>[u.id,u.sourceCode]));assert.equal(actual.filter(x=>x[1]).length,codeN);
  const u=s.units.find(x=>x.id===q.acceptedRows[0].id);await p.selectOption('#villageTownFilter',u.townCode);const shape=p.locator('#villageMap path[data-unit="'+u.id+'"][tabindex="0"]');await shape.waitFor();await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.match(await p.locator('#historyDialogMessage').innerText(),new RegExp('同期户政官方村里代码[^\n]*'+u.sourceCode));assert.equal(await p.locator('#historyDialogMessage a[href="'+proof+'"]').count(),1);
  const votes=await p.locator('#historyDialogRows tr').evaluateAll(rs=>rs.map(r=>[Number(r.cells[0].textContent.trim()),Number(r.cells[5].textContent.replace(/,/g,'').trim())]).sort((a,b)=>a[0]-b[0]));assert.deepEqual(votes,u.votes.map(([id,v])=>[Number(s.candidates.find(c=>c.id===id).number),v]).sort((a,b)=>a[0]-b[0]));await p.locator('#closeHistoryResult').click();await p.locator('#historyResultDialog[open]').waitFor({state:'hidden'});assert.deepEqual(await p.locator('#villageDetail table').nth(1).locator('tbody tr td').evaluateAll(cs=>cs.map(c=>Number(c.textContent.replace(/,/g,'').trim()))),['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>u.statistics[k]));
  const hold=s.units.find(x=>q.held.some(y=>y.id===x.id)&&x.unitType==='village'&&m.has(x.id));assert.equal(hold.sourceCode,null);
  await p.selectOption('#villageTownFilter',hold.townCode);const hs=p.locator('#villageMap path[data-unit="'+hold.id+'"][tabindex="0"]');await hs.waitFor();await hs.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.equal(await p.locator('#historyDialogMessage a[href="'+proof+'"]').count(),0);await p.locator('#closeHistoryResult').click();await p.close();
 }
});


test('Taitung 2005 Indigenous same-day city references 84 original villages, no unknown votes or boundaries filled',{timeout:120000},async t=>{
 const C=require('../history-village-core.js'),G=require('../assets/village-geography.json'),proof='reports/research-handoffs/20270102-2005-taitung-city-indigenous84/proof.json',P=JSON.parse(await readFile(proof,'utf8'));
 for(const [b,n,oldN,loc] of [['plains',46,90,6],['mountain',38,80,7]]){
  const q=P.ballots[b],s=JSON.parse(await readFile(q.sourceFile,'utf8')),old=require('./helpers/taitung2005-dual-reference-proof.cjs').projectTt2005(s,C),plan=C.shardGeometrySelection(G,s),f=plan.files.flatMap(x=>require('../'+x)),m=C.shardReferenceMatches(s,f),g=C.shardCombinedReferences(s,f),l=C.displayLocations(s,plan,f,m,g,G);assert.deepEqual([m.size,l.size],[oldN+n+6,loc-6]);assert.equal(C.shardReferenceMatches(old,f).size,oldN);
  const p=await page(t,route('council',2006,'台东县',b));await p.waitForFunction(([b,count,loc])=>HistoryVillages.getData()?.shards?.[0]?.year===2005&&HistoryVillages.getData()?.shards?.[0]?.ballot===b&&HistoryVillages.getData()?.matches.size===count&&HistoryVillages.getData()?.displayOnly.size===loc&&document.querySelectorAll('#villageMap path[data-unit]:not([data-location-only=true])').length===count,[b,oldN+n+6,loc-6]);
  const actual=await p.evaluate(()=>[...document.querySelectorAll('#villageMap path[data-unit]:not([data-location-only=true])')].map(x=>x.dataset.unit).sort());assert.deepEqual(actual,[...m.keys()].sort());
  assert.deepEqual(await p.evaluate(rows=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get('10014');return [g?.exactElectionDayBoundary,rows.map(([id,c])=>[id,d.matches.get(id)?.id,d.matches.get(id)?.exactElectionDayBoundary])]},Object.entries(q.unitCodes)),[false,Object.entries(q.unitCodes).map(([id,c])=>[id,c,false])]);
  const u=s.units.find(x=>Object.hasOwn(q.unitCodes,x.id)&&x.statistics.valid_votes>0);await p.selectOption('#villageTownFilter',u.townCode);const shape=p.locator('#villageMap path[data-unit="'+u.id+'"][tabindex="0"]');await shape.waitFor();await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));assert.deepEqual(await p.locator('#historyDialogRows tr').evaluateAll(rs=>rs.map(r=>[Number(r.cells[0].textContent.trim()),Number(r.cells[5].textContent.replace(/,/g,'').trim())]).sort((a,b)=>a[0]-b[0])),u.votes.map(([id,v])=>[Number(s.candidates.find(c=>c.id===id).number),v]).sort((a,b)=>a[0]-b[0]));const src=s.provenance.find(x=>x.id==='nccu-votes').url;assert.equal(await p.locator('#historyDialogMessage a[href="'+src+'"]').count(),1);await p.locator('#closeHistoryResult').click();await p.locator('#historyResultDialog[open]').waitFor({state:'hidden'});assert.deepEqual(await p.locator('#villageDetail table').nth(1).locator('tbody tr td').evaluateAll(cs=>cs.map(c=>Number(c.textContent.replace(/,/g,'').trim()))),['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>u.statistics[k]));
  for(const h of P.ballotEvidence[b].hold){assert.equal(await p.locator('#villageMap path[data-unit="'+h.id+'"]').count(),0);}await p.close();
 }
});

test('Taitung 2005 Guanshan five independent ballot scopes promote six exact old outlines with original sources and retain held alias',{timeout:180000},async t=>{
 const C=require('../history-village-core.js'),G=require('../assets/village-geography.json'),P=JSON.parse(await readFile('reports/research-handoffs/20270102-2005-taitung-guanshan-stable30/proof.json','utf8'));
 for(const [key,q]of Object.entries(P.ballots)){
  const s=JSON.parse(await readFile(q.sourceFile,'utf8')),prior=require('./helpers/taitung2005-dual-reference-proof.cjs').projectTt2005(s,C),p0=C.shardGeometrySelection(G,prior),f=p0.files.flatMap(x=>require('../'+x)),m=C.shardReferenceMatches(s,f),g=C.shardCombinedReferences(s,f),l=C.displayLocations(s,p0,f,m,g,G),oldM=C.shardReferenceMatches(prior,f),oldL=C.displayLocations(prior,p0,f,oldM,C.shardCombinedReferences(prior,f),G);
  assert.equal(m.size,oldM.size+6+(s.taitungCity2005IndigenousStable84Reference?Object.keys(s.taitungCity2005IndigenousStable84Reference.unitCodes).length:0));assert.equal(l.size,oldL.size-6);
  const y=s.office==='mayor'||s.office==='council'?2006:2005,p=await page(t,route(s.office,y,'台东县',s.ballot));await p.waitForFunction(({office,ballot,n,loc})=>HistoryVillages.getData()?.shards?.[0]?.year===2005&&HistoryVillages.getData()?.shards?.[0]?.office===office&&HistoryVillages.getData()?.shards?.[0]?.ballot===ballot&&HistoryVillages.getData()?.matches.size===n&&HistoryVillages.getData()?.displayOnly.size===loc,{office:s.office,ballot:s.ballot,n:m.size,loc:l.size});
  assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('#villageMap path[data-unit]:not([data-location-only=true])')].map(n=>n.dataset.unit).sort()),[...m.keys()].sort());
  const rows=q.rows.map(r=>[r.id,r.mapId,r.votes,r.statistics]);assert.deepEqual(await p.evaluate(rows=>{const d=HistoryVillages.getData(),a=d.shards[0];return rows.map(([id])=>{const u=a.units.find(v=>v.id===id),f=d.matches.get(id);return [id,f?.id,u?.votes,u?.statistics,f?.exactElectionDayBoundary,d.displayOnly.has(id)]});},rows),rows.map(r=>[...r,false,false]));
  const u=s.units.find(v=>v.id===q.rows[0].id);await p.selectOption('#villageTownFilter',u.townCode);const shape=p.locator('#villageMap path[data-unit="'+u.id+'"][tabindex="0"]');await shape.waitFor();await shape.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));
  const src=s.provenance.find(z=>['mayor','township'].includes(s.office)?z.url?.includes('/tickets/')&&z.url.includes('/L/'):s.office==='national-assembly'?z.id==='direct-votes':z.id==='nccu-votes');assert.ok(src?.url);assert.equal(await p.locator('#historyDialogMessage a[href="'+src.url+'"]').count(),1);
  await p.locator('#closeHistoryResult').click();await p.locator('#historyResultDialog[open]').waitFor({state:'hidden'});assert.deepEqual(await p.locator('#villageDetail table').nth(1).locator('tbody tr td').evaluateAll(cs=>cs.map(c=>Number(c.textContent.replace(/,/g,'').trim()))),['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>u.statistics[k]));
  const held=s.units.find(v=>v.townOfficial==='關山鎮'&&v.nameOfficial==='里壟里');assert.ok(held);assert.equal(await p.locator('#villageMap path[data-unit="'+held.id+'"]').count(),0);
  assert.ok(await p.evaluate(file=>performance.getEntriesByType('resource').some(e=>e.name.includes(file+'?v=')&&e.name.endsWith('-20270102-taitung-guanshan-stable30-v1')),q.sourceFile));await p.close();
 }
});
