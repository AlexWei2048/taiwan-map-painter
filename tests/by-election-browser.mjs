import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8765/';
// Mobile presents the election/scope controls behind a real disclosure.
async function selectScope(page,selector,value){
 const control=page.locator(selector);
 await control.waitFor({state:'attached'});
 if(page.viewportSize()?.width<=760){
  const toggle=page.locator('#compactScope');
  await toggle.waitFor({state:'visible'});
  if(await toggle.getAttribute('aria-expanded')==='false'){
   assert.equal(await control.isVisible(),false,'collapsed scope hides its election control');
   await toggle.click();
   assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  }
 }
 await control.selectOption(value);
}
test('The public archive can browse, map, export and restore by-elections without mixing regular elections',{timeout:120000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1440,height:950}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'#/free/county');
 await page.locator('#categoryHistory').click();
 await page.waitForFunction(()=>window.History2022View?.routeReady({office:'mayor',year:2026})&&!document.querySelector('#categoryHistory').hasAttribute('aria-busy'));
 assert.equal(await page.locator('#historyNature').inputValue(),'regular');
 await selectScope(page,'#historyNature','by-election');
 await page.locator('#byElectionTitle').filter({hasText:'县市长补选'}).waitFor();
 await selectScope(page,'#byElectionYear','2020');
 const mayor=await page.locator('#byElectionContest option').last().getAttribute('value');
 await selectScope(page,'#byElectionContest',mayor);
 await page.locator('#byElectionResult').filter({hasText:'陈其迈'}).waitFor();
 assert.match(await page.locator('#byElectionResult').textContent(),/671,804/);
 await page.locator('#byElectionResult img[alt="当选"][src="assets/elected-mark.png"]').waitFor();
 assert.match(await page.locator('#byElectionResult').textContent(),/有效率/);
 assert.equal(await page.locator('#byElectionLevel').inputValue(),'district','selected contest opens at district level');
 assert.equal(await page.locator('#byElectionTown').count(),0,'town filter is only shown after switching map level');
 await selectScope(page,'#byElectionLevel','town');
 await selectScope(page,'#byElectionTown','鹽埕區');
 assert.match(await page.locator('#byElectionResult').textContent(),/7,113/);
 await page.locator('#byElectionResult img[alt="原选区当选"]').waitFor();
 await page.locator('#byElectionPane svg path[data-by-region]').first().waitFor();
 const svg=await Promise.all([page.waitForEvent('download'),(async()=>{await page.locator('.export-menu > summary').click();await page.locator('#previewExport').click();await page.locator('#previewExportSvg').click();await page.locator('#closeExportPreview').click()})()]);
 assert.match(await readFile(await svg[0].path(),'utf8'),/高雄市.*补选|补选.*高雄市/);
 await selectScope(page,'#historyOffice','legislative');
 await page.locator('#byElectionTitle').filter({hasText:'立法机构民代补选'}).waitFor();
 await selectScope(page,'#byElectionYear','2023');
 assert.equal(await page.locator('#byElectionContest option').count(),3);
 const nantou=await page.locator('#byElectionContest option').filter({hasText:'南投县'}).getAttribute('value');
 // Reproduce a fast bookmark or reload before the generic route debounce finishes.
 const immediateRoute=await page.locator('#byElectionContest').evaluate((picker,contest)=>{
  picker.value=contest;picker.dispatchEvent(new Event('change',{bubbles:true}));
  return window.SiteRouting.parse(location.hash);
 },nantou);
 assert.equal(immediateRoute.office,'legislative');
 assert.equal(immediateRoute.year,2023);
 assert.equal(immediateRoute.nature,'by-election');
 assert.equal(immediateRoute.byContest,nantou,'a selected contest is immediately shareable');
 await page.locator('#byElectionPane svg path[data-by-region]').first().waitFor({timeout:60000});
 const [csv]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'导出结果 CSV'}).click()]);
 assert.match(await readFile(await csv.path(),'utf8'),/"补选".*"南投县".*"蔡培慧".*"45218"/);
 await page.waitForFunction(id=>window.SiteRouting.parse(location.hash)?.byContest===id,nantou);
 await page.reload();
 await page.locator('#byElectionTitle').filter({hasText:'南投县'}).waitFor();
 assert.equal(await page.locator('#byElectionContest').inputValue(),nantou);
 await page.locator('#categoryAnalysis').click();
 await page.locator('#analysisResultSection').waitFor();
 assert.equal(await page.locator('#byElectionPane').isVisible(),false);
 assert.equal(await page.locator('#historyNatureBox').isVisible(),false);
 assert.equal(await page.locator('#historyNature').isDisabled(),true);
 assert.equal(await page.locator('#historyNature').inputValue(),'regular');
 await page.locator('#categoryHistory').click();
 await page.locator('#byElectionPane').waitFor();
 await selectScope(page,'#historyOffice','president');
 await page.waitForFunction(()=>window.History2022View?.office()==='president'&&window.History2022View?.snapshot()?.year===2024);
 assert.equal(await page.locator('#historyNatureBox').isVisible(),false);
 assert.equal(await page.locator('#historyNature').isDisabled(),true);
 assert.equal(await page.locator('#historyNature').inputValue(),'regular');
 assert.equal(await page.locator('#byElectionPane').isVisible(),false);
 assert.deepEqual(errors,[]);
});
test('An incomplete catalog is visible on mobile and never treated as non-election',{timeout:90000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const manifest=JSON.parse(await readFile(new URL('../assets/history-by-elections.json',import.meta.url),'utf8'));
 const pending=manifest.contests.find(c=>c.status==='catalog-only'),year=pending.date.slice(0,4);
 assert.ok(pending,'fixture has a known event without a vote table');
 await page.goto(base+'#/history/'+pending.office+'/'+year+'?nature=by-election');
 await page.locator('#byElectionTitle').waitFor();
 assert.match(await page.locator('#byElectionPane').textContent(),/未收录不等于未举行/);
 assert.equal(await page.locator('#compactScope').getAttribute('aria-expanded'),'false');
 assert.equal(await page.locator('#byElectionContest').isVisible(),false);
 await selectScope(page,'#byElectionContest',pending.id);
 assert.match(await page.locator('#byElectionResult').textContent(),/已确认场次，候选人票表待补/);
 await page.locator('#byElectionCoverageOpen').click();
 // A county/year can contain both complete and catalog-only events; its aggregate is partial.
 const matrix=page.locator('#historyCoverageMatrix');
 await matrix.getByRole('button',{name:new RegExp('^所有县市 '+year+' ')}).and(matrix.locator('[data-by-has-missing="true"]')).click();
 assert.equal(await page.locator('#historyCoverageNature').inputValue(),'by-election');
 assert.match(await page.locator('#historyCoverageDetail h4').textContent(),new RegExp(year+'年补选'));
 assert.match(await page.locator('#historyCoverageDetail').textContent(),/应有总量待核/);
 assert.match(await page.locator('#historyCoverageDetail').textContent(),/缺档|票表待补/);
 await page.locator('#coverageCountyFilter').fill('不存在县');
 assert.match(await page.locator('#historyCoverageMatrix').textContent(),/没有符合筛选条件的补选记录/);
 await page.locator('#coverageCountyFilter').clear();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await page.locator('#historyCoverageDialog').getByRole('button',{name:'关闭',exact:true}).click();
 await selectScope(page,'#historyNature','regular');
 await page.locator('#historyCoverageOpen').click();
 assert.equal(await page.locator('#historyCoverageNature').inputValue(),'regular');
});
test('By-election maps use readable labels, fitted town focus and standard map controls and export furniture',{timeout:100000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const contest='by:mayor:2020-08-15:高雄市:all';
 for(const viewport of [{width:1440,height:950},{width:390,height:844}]){
  const page=await browser.newPage({viewport});t.after(()=>page.close());
  await page.goto(base+'#/history/mayor/2020?nature=by-election&byContest='+encodeURIComponent(contest));
  await selectScope(page,'#byElectionLevel','town');
  const map=page.locator('[aria-label="补选地图"]');
  await map.locator('path[data-by-region="杉林區"]').waitFor();
  assert.ok(await map.locator('text[data-label]').count()>5,'county overview retains town names');
  const fit=await map.getAttribute('viewBox');
  await page.getByRole('button',{name:'放大地图',exact:true}).filter({visible:true}).click();
  assert.notEqual(await map.getAttribute('viewBox'),fit);
  await page.getByRole('button',{name:'适合画布',exact:true}).filter({visible:true}).click();
  assert.equal(await map.getAttribute('viewBox'),fit);
  await selectScope(page,'#byElectionTown','杉林區');
  await map.locator('path[data-by-region="杉林區"]').waitFor();
  assert.equal(await map.locator('path[data-by-region]').count(),1,'like regular elections, focused town has its own map extent');
  assert.equal(await map.locator('[data-label]').allTextContents().then(v=>v.join('')), '杉林区');
  assert.equal(await page.locator('#townBoundarySettings').evaluate(el=>el.hidden),false);
  assert.equal(await page.locator('#districtBoundarySettings').evaluate(el=>el.hidden),true);
  assert.equal(await page.locator('#townBoundaryColor').getAttribute('aria-label'),'乡镇市区边界颜色');
  const other=await page.evaluate(()=>[state.countyBorderColor,state.borderColor]);
  await page.locator('#townBoundaryColor').evaluate(input=>{input.value='#4a6961';input.dispatchEvent(new Event('input',{bubbles:true}))});
  assert.equal(await map.locator('path[data-by-region="杉林區"]').getAttribute('stroke'),'#4a6961');
  assert.deepEqual(await page.evaluate(()=>[state.countyBorderColor,state.borderColor]),other);
  await page.locator('#byElectionPane').getByRole('button',{name:'← 返回上一级地图',exact:true}).click();
  await map.locator('path[data-by-region="旗山區"]').waitFor();
  await selectScope(page,'#byElectionTown','杉林區');
  await map.locator('path[data-by-region="杉林區"]').waitFor();
  const labelSize=await map.locator('text[data-label]').evaluate(label=>parseFloat(getComputedStyle(label).fontSize)*label.getScreenCTM().a);
  assert.ok(labelSize>=11,'labels are readable in rendered CSS pixels');
  await page.locator('#showLabels').uncheck();
  assert.equal(await map.locator('text[data-label]:visible').count(),0);
  await page.locator('#showLabels').check();
  await map.locator('text[data-label]').waitFor();
  const scale=await page.evaluate(()=>{const d=new DOMParser().parseFromString(preparedExportSvg(),'image/svg+xml');return [...d.querySelectorAll('[data-decoration="scale-bar"]')].map(b=>({km:+b.dataset.distanceKm,len:+b.dataset.length,px:+b.dataset.pixelsPerKm}))});
  await page.getByRole('button',{name:'放大地图',exact:true}).filter({visible:true}).click();
  const [file]=await Promise.all([page.waitForEvent('download'),(async()=>{await page.locator('.export-menu > summary').click();await page.locator('#previewExport').click();await page.locator('#previewExportSvg').click();await page.locator('#closeExportPreview').click()})()]);
  const svg=await readFile(await file.path(),'utf8');
  assert.match(svg,/data-decoration="north-arrow"/);
  const exportedScale=await page.evaluate(source=>{const d=new DOMParser().parseFromString(source,'image/svg+xml');return [...d.querySelectorAll('[data-decoration="scale-bar"]')].map(b=>({km:+b.dataset.distanceKm,len:+b.dataset.length,px:+b.dataset.pixelsPerKm}))},svg);
  assert.deepEqual(exportedScale,scale,'export keeps the calibrated fitted-map scale while displayed map is zoomed');
  assert.ok(exportedScale.every(b=>Math.abs(b.len-b.km*b.px)<1e-7),'export bar length matches actual represented distance');
  assert.match(svg,/杉林区/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 }
});

test('County-wide 1998 by-election maps use their outline and distinguish derived valid votes from missing turnout',{timeout:45000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage();
 await page.goto(base+'#/history/legislative/1998?nature=by-election');
 const region=page.locator('path[role="button"][data-by-region="by:legislative:1998-01-24:基隆市:all"]');
 await region.waitFor({state:'visible'});
 assert.ok((await region.getAttribute('d')).startsWith('M'),'county-wide contest uses an actual outline, not a dot');
 await region.press('Enter');
 await page.locator('#historyResultDialog').waitFor();
 assert.match(await page.locator('#historyDialogRows').textContent(),/55,167/);assert.equal(await page.locator('#byElectionContest').inputValue(),'');await page.locator('#closeHistoryResult').click();const keelung=await page.locator('#byElectionContest option').filter({hasText:'基隆市'}).getAttribute('value');await selectScope(page,'#byElectionContest',keelung);
 const result=page.locator('#byElectionResult');
 assert.match(await result.textContent(),/55,167/);
 assert.match(await result.textContent(),/有效票按当届完整候选人票数加总/);
 assert.deepEqual((await result.locator('.by-election-stats dd').allTextContents()).slice(0,5),['—','—','133,919','—','—']);
 assert.match(await result.locator('tbody tr').first().locator('td').first().textContent(),/—/);
 await result.locator('img[alt="当选"]').waitFor();
 await page.locator('#byElectionCoverageOpen').click();
 await page.locator('#historyCoverageMatrix').getByRole('button',{name:/^基隆市 1998 /}).click();
 assert.match(await page.locator('#historyCoverageDetail').textContent(),/1998年补选 · 基隆市/);
 assert.match(await page.locator('#historyCoverageDetail').textContent(),/号次 3条/);
});


test('Older returns retain official source links and verified turnout',{timeout:60000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage();
 await page.goto(base+'#/history/mayor/1997?nature=by-election&byContest='+encodeURIComponent('by:mayor:1997-03-15:桃園县:all'));
 await page.locator('#byElectionResult a[href*="ws.tycg.gov.tw"]').first().waitFor();
 await page.goto(base+'#/history/mayor/2006?nature=by-election&byContest='+encodeURIComponent('by:mayor:2006-04-01:台东县:all'));
 const result=page.locator('#byElectionResult');
 await result.getByRole('link',{name:'候选人票表',exact:true}).waitFor();
 assert.match(await result.textContent(),/42,578/);
 assert.ok((await result.textContent()).includes('63.01%'));
 assert.doesNotMatch(await result.textContent(),/官方原表待核/);
 assert.match(await result.textContent(),/178,426/);
 assert.match(await result.textContent(),/68,110/);
 const [csv]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'导出结果 CSV'}).click()]);
 assert.match(await readFile(await csv.path(),'utf8'),/已核对/);
});
test('New official town returns open with the right regional vote table',{timeout:70000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const id='by:legislative:2023-03-04:南投县:2';
 await page.goto(base+'#/history/legislative/2023?nature=by-election&byContest='+encodeURIComponent(id));
 await selectScope(page,'#byElectionLevel','town');
 await selectScope(page,'#byElectionTown','名間鄉');
 const table=page.locator('#byElectionResult');
 await table.filter({hasText:'名间乡'}).waitFor();
 assert.match(await table.textContent(),/31,284/);
 assert.match(await table.textContent(),/7,645/);
 assert.doesNotMatch(await table.textContent(),/198,412/);
});
test('Taitung historical council returns show scoped turnout and original source on mobile',{timeout:70000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const cases=[
  [2012,11,'海端鄉','2,814','3,196','98c047cd-ff1a-4765-b0ac-6a1125434111.pdf#page=68'],
  [2016,12,'海端鄉','2,828','3,234','9a3a1dc1-ee30-442f-acb2-e94118654b45.pdf#page=298']
 ];
 for(const [year,district,town,electors,districtElectors,pdf] of cases){
  const day=year===2012?'11-24':'01-16';
  const id='by:council:'+year+'-'+day+':台东县:'+district;
  await page.goto(base+'#/history/council/'+year+'?nature=by-election&byContest='+encodeURIComponent(id));
  await selectScope(page,'#byElectionLevel','town');
  await selectScope(page,'#byElectionTown',town);
  const table=page.locator('#byElectionResult');
  await table.locator('a[href$="'+pdf+'"]').first().waitFor();
  assert.match(await table.textContent(),/海端乡.*山地少数民族/s);
  assert.ok((await table.textContent()).includes(electors));
  assert.ok(!(await table.textContent()).includes(districtElectors));
  await table.locator('img[alt="原选区当选"]').waitFor();
 }
});
test('Previously omitted Fuxing district elections have distinct full results and a town map',{timeout:70000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 for(const [year,date,votes,electors] of [[2015,'07-11','1,477','8,326'],[2023,'10-21','2,372','10,195']]){
  const id='by:township:'+year+'-'+date+':桃園市:復興區';
  await page.goto(base+'#/history/township/'+year+'?nature=by-election&byContest='+encodeURIComponent(id));
  const table=page.locator('#byElectionResult').filter({hasText:'复兴区'});
  await table.locator('img[alt="当选"]').waitFor();
  assert.ok((await table.textContent()).includes(votes));
  assert.ok((await table.textContent()).includes(electors));
  await page.locator('#byElectionPane svg path[data-by-region]').first().waitFor();
 }
});
test('Mobile distinguishes Chiayi County Dapu official totals and older catalog-only events',{timeout:70000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const route=(year,date,town)=>base+'#/history/township/'+year+'?nature=by-election&byContest='+encodeURIComponent('by:township:'+date+':嘉义县:'+town);
 await page.goto(route(2011,'2011-03-19','大埔鄉'));
 let result=page.locator('#byElectionResult').filter({hasText:'大埔乡'});
 await result.locator('img[alt="当选"]').waitFor();
 assert.match(await result.textContent(),/3,702/);
 assert.match(await result.textContent(),/1,388/);
 await result.locator('a[href*="081ff5ef-e918"]').waitFor();
 await page.goto(route(1996,'1996-09-22','溪口鄉'));
 result=page.locator('#byElectionResult').filter({hasText:'溪口乡'});
 await result.getByText('已确认场次，候选人票表待补。').waitFor();
 assert.match(await result.textContent(),/刘邦诗|劉邦詩/);
 assert.match(await result.textContent(),/候选人名册部分收录/);
 const row=result.getByRole('row').filter({hasText:/刘邦诗|劉邦詩/});
 assert.equal(await row.getByRole('cell').nth(5).textContent(),'—');
 assert.equal(await page.locator('#byElectionContest option').filter({hasText:'水上乡'}).count(),1);
});

test('Mobile Taichung County selects 2007 township shapes and shows only documented turnout',{timeout:70000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 for(const [date,town,votes,pdf] of [['03-17','霧峰鄉','8,071','e0a100f2-'],['06-30','神岡鄉','9,941','b31f3e45-'],['10-20','清水鎮','11,600','c18c374c-']]){
  const id='by:township:2007-'+date+':台中县:'+town;
  await page.goto(base+'#/history/township/2007?nature=by-election&byContest='+encodeURIComponent(id));
  const result=page.locator('#byElectionResult');
  await result.locator('img[alt="当选"]').waitFor();
  await result.locator('a[href*="'+pdf+'"]').first().waitFor();
  assert.ok((await result.textContent()).includes(votes));
  assert.match(await result.textContent(),date==='03-17'?/47,746/:date==='06-30'?/46,716/:/62,935/);
  await page.locator('#byElectionPane svg path[data-by-region]').first().waitFor();
 }
});

test('Official catalog events display verified county and town returns',{timeout:70000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const route=(year,id)=>base+'#/history/mayor/'+year+'?nature=by-election&byContest='+encodeURIComponent(id);
 await page.goto(route(2003,'by:mayor:2003-08-02:花蓮县:all'));
 const result=page.locator('#byElectionResult');
 await result.locator('.by-election-stats').waitFor();
 let stats=await result.locator('.by-election-stats dd').allTextContents();
 assert.deepEqual(stats.slice(0,5),['256,685','143,511','142,476','1,035','55.91%']);
 assert.doesNotMatch(await result.textContent(),/官方原表待核/);
 await page.goto(route(2006,'by:mayor:2006-04-01:台东县:all'));
 await result.filter({hasText:'台东县'}).locator('.by-election-stats').waitFor();
 stats=await result.locator('.by-election-stats dd').allTextContents();
 assert.deepEqual(stats.slice(0,5),['178,426','68,110','67,575','535','38.17%']);
 const [csv]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'导出结果 CSV'}).click()]);
 const exported=await readFile(await csv.path(),'utf8');
 assert.match(exported,/已核对/);
 assert.match(exported,/"178426","68110","67575","535"/);
 await selectScope(page,'#byElectionLevel','town');
 await selectScope(page,'#byElectionTown','東河鄉');
 await result.filter({hasText:'东河乡'}).locator('.by-election-stats').waitFor();
 assert.deepEqual((await result.locator('.by-election-stats dd').allTextContents()).slice(0,4),['8,342','3,014','2,979','35']);
 assert.ok(await result.locator('table tbody tr').count()>0);
});

 test('By-election uses the shared export dialog and regular result statistics for Kaohsiung',{timeout:90000},async t=>{const browser=await chromium.launch({headless:true});t.after(()=>browser.close());const page=await browser.newPage({viewport:{width:1440,height:950}});await page.goto(base+'#/history/mayor/2020?nature=by-election&byContest='+encodeURIComponent('by:mayor:2020-08-15:高雄市:all'));await selectScope(page,'#byElectionLevel','town');await page.locator('#byElectionPane [data-by-region="杉林區"]').waitFor();assert.equal(await page.locator('.export-menu').isVisible(),true);assert.equal(await page.locator('#byElectionLevel').inputValue(),'town');await selectScope(page,'#byElectionMetric','share');await selectScope(page,'#byElectionParty',{label:'民主进步党'});await page.locator('#byElectionPane [data-by-region="杉林區"]').waitFor();assert.ok(await page.locator('#byElectionPane .by-election-map-legend').textContent().then(s=>s.includes('100%')));await page.locator('#byElectionPane').getByRole('button',{name:'选举概况',exact:true}).click();assert.equal(await page.locator('#byElectionPane .history-overview-card').count(),9);assert.match(await page.locator('#byElectionPane .history-overview-card').last().textContent(),/当选率.*33\.33%/);assert.equal(await page.locator('#byElectionPane .history-chart-card').count(),3);assert.match(await page.locator('#byElectionPane').textContent(),/政党得票与席次统计/);await page.locator('.export-menu > summary').click();await page.locator('#previewExport').click();await page.locator('#previewExportSvg:enabled').waitFor();assert.equal(await page.locator('#previewWinnerTable').isVisible(),true);await page.locator('#closeExportPreview').click()});

test('By-election map uses shared result dialog, hover tooltip and ordinary wheel zoom',{timeout:90000},async t=>{const browser=await chromium.launch({headless:true});t.after(()=>browser.close());const page=await browser.newPage({viewport:{width:1440,height:950}});await page.goto(base+'#/history/mayor/2020?nature=by-election&byContest='+encodeURIComponent('by:mayor:2020-08-15:高雄市:all'));await selectScope(page,'#byElectionLevel','town');const map=page.locator('[aria-label="补选地图"]'),town=map.locator('[data-by-region="杉林區"]');await town.waitFor();const before=await map.getAttribute('viewBox');await town.hover();assert.equal(await page.locator('#byElectionPane .tooltip').isVisible(),true);await page.keyboard.down('Control');await page.mouse.wheel(0,-120);await page.keyboard.up('Control');assert.notEqual(await map.getAttribute('viewBox'),before);await page.locator('#byElectionPane').getByRole('button',{name:'适合画布',exact:true}).click();await town.click();await page.locator('#historyResultDialog').waitFor();assert.equal(await page.locator('#byElectionTown').inputValue(),'');assert.match(await page.locator('#historyDialogTitle').textContent(),/杉林区.*补选/);assert.ok(await page.locator('#historyDialogRows tr').count()>0);await page.locator('#historyDialogOverview').click();assert.equal(await page.locator('#byElectionPane .history-overview-card').count(),6);assert.equal(await page.locator('#byElectionPane .history-overview-card[data-group="people"]').count(),0,'A township report is not a legal constituency');});

test('Unlisted by-election is not applicable and candidate party filtering follows regular history',{timeout:90000},async t=>{const browser=await chromium.launch({headless:true});t.after(()=>browser.close());const page=await browser.newPage();await page.goto(base+'#/history/mayor/2020?nature=by-election&byContest='+encodeURIComponent('by:mayor:2020-08-15:高雄市:all'));await page.locator('#byElectionResultParty').selectOption({label:'民主进步党'});assert.equal(await page.locator('#byElectionResult tbody tr').count(),1);await page.locator('#byElectionCoverageOpen').click();const cell=page.locator('#historyCoverageMatrix button[aria-label="台北市 2020 不适用"]');await cell.click();assert.match(await page.locator('#historyCoverageDetail').textContent(),/无该县市该年份|历史目录尚未穷尽|不适用/);});

test('Council by-election constituency type is filterable without reclassifying unknown records',{timeout:90000},async t=>{const browser=await chromium.launch({headless:true});t.after(()=>browser.close());const page=await browser.newPage();await page.goto(base+'#/history/council/2024?nature=by-election');const filter=page.locator('#byElectionElectorate');await filter.waitFor();await filter.selectOption('regional');assert.match(await page.locator('#byElectionTitle').textContent(),/区域/);await page.waitForFunction(()=>location.hash.includes('electorate=regional'));await page.reload();await filter.waitFor();assert.equal(await filter.inputValue(),'regional');});


test('Mobile shows the 2000 Kaohsiung reported candidate votes without invented official fields',{timeout:65000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const id='by:council:2000-11-19:高雄市:indigenous';
 await page.goto(base+'#/history/council/2000?nature=by-election&byContest='+encodeURIComponent(id));
 const result=page.locator('#byElectionResult');
 await result.getByText('高玉生',{exact:true}).waitFor();
 await result.getByText('曾福三',{exact:true}).waitFor();
 assert.match(await result.textContent(),/候选人票表（次级资料，原表待核）/);
 assert.match(await result.textContent(),/投票统计待补：次级候选人票数合计，正式有效票原表待核/);
 assert.deepEqual((await result.locator('.by-election-stats dd').allTextContents()).slice(0,6),['—','—','2,067','—','—','—']);
 assert.deepEqual(await result.locator('tbody tr').evaluateAll(rs=>rs.map(r=>[r.cells[0].textContent.trim(),r.cells[1].textContent.trim(),r.cells[4].textContent.trim(),r.cells[5].textContent.trim(),r.cells[6].textContent.trim()])),[['—','曾福三','政党资料缺失','1,168','56.51%'],['—','高玉生','政党资料缺失','899','43.49%']]);
 assert.equal(await result.locator('tbody tr').filter({hasText:'曾福三'}).locator('img[alt="当选"]').count(),1);
 assert.equal(await result.locator('tbody tr').filter({hasText:'高玉生'}).locator('img[alt="当选"]').count(),0);
});

test('Mobile opens the newly verified 2007 Yuanli ballot table without invented turnout totals',{timeout:70000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const id='by:township:2007-03-31:苗栗县:苑裡鎮';
 await page.goto(base+'#/history/township/2007?nature=by-election&byContest='+encodeURIComponent(id));
 const result=page.locator('#byElectionResult');
 await result.locator('img[alt="当选"]').waitFor();
 const body=await result.textContent();
 for(const n of ['8,727','6,058','4,200'])assert.ok(body.includes(n));
 await result.locator('a[href*="e266f9c2-"]').first().waitFor();
 assert.match(body,/有效票按当届完整候选人票数加总/);
 assert.deepEqual((await result.locator('.by-election-stats dd').allTextContents()).slice(0,5),['—','—','18,985','—','53.94%']);
});

test('Mobile Manzhou by-election shows both official candidate counts and complete turnout',{timeout:70000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const id='by:township:2007-03-31:屏东县:滿州鄉';
 await page.goto(base+'#/history/township/2007?nature=by-election&byContest='+encodeURIComponent(id));
 const result=page.locator('#byElectionResult');
 await result.locator('img[alt="当选"]').waitFor();
 const body=await result.textContent();
 for(const n of ['2,456','2,101','6,888','4,602','4,557','66.81%'])assert.ok(body.includes(n),n);
 await result.locator('a[href*="01b928b4-"]').first().waitFor();
});

test('Mobile Taoyuan shows official partial figures and restores legacy Luzhu date links',{timeout:85000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const show=async (id,votes,electorate,rate,source)=>{
  await page.goto(base+'#/history/township/2007?byContest='+encodeURIComponent(id)+'&nature=by-election');
  const result=page.locator('#byElectionResult');
  await result.locator('a[href$="/'+source+'"]').first().waitFor();
  await result.locator('img[alt="当选"]').waitFor();
  const body=await result.textContent();
  for(const v of [...votes,electorate,rate])assert.ok(body.includes(v),v);
  const stats=result.locator('.by-election-stats div');
  assert.equal(await stats.filter({hasText:'投票人数'}).locator('dd').textContent(),'—');
  return body;
 };
 await show('by:township:2007-02-10:桃園县:觀音鄉',['8,328','467','2,632','10,189'],'41,134','53.24%','11430');
 const before='by:township:2007-04-22:桃園县:蘆竹鄉';
 const body=await show(before,['7,504','10,973','10,934'],'86,772','34.27%','11448');
 assert.match(body,/2007-04-21/);
 assert.equal(await page.locator('#byElectionContest').inputValue(),before.replace('04-22','04-21'));
});


test('desktop workspace uses the available viewport and enlarges the fitted by-election map without mobile overflow',{timeout:90000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 for(const viewport of [{width:1920,height:1080},{width:2560,height:1440},{width:390,height:844}]){
  const page=await browser.newPage({viewport});try{
   await page.goto(base+'#/history/legislative/2023?nature=by-election');
   const map=page.locator('#byElectionPane [aria-label="补选地图"]').first();await map.waitFor({timeout:60000});
   const sizes=await page.evaluate(()=>{const rect=q=>{const r=document.querySelector(q).getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,height:r.height}};return {view:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,workspace:rect('.workspace'),sidebar:rect('.sidebar'),stage:rect('#byElectionPane .by-election-map-stage'),rail:rect('#byElectionDataRail'),map:rect('#byElectionPane [aria-label="补选地图"]')}});
   assert.ok(sizes.scroll<=sizes.view+2,JSON.stringify(sizes));
   if(viewport.width>=1100){assert.ok(sizes.workspace.left<=2&&sizes.workspace.right>=sizes.view-2,JSON.stringify(sizes));assert.ok(sizes.stage.right<=sizes.rail.left+2&&sizes.rail.right<=sizes.view+2,JSON.stringify(sizes));assert.ok(sizes.stage.width+sizes.rail.width>=sizes.view-sizes.sidebar.width-100,JSON.stringify(sizes));assert.ok(sizes.stage.width>=sizes.rail.width&&sizes.map.width>=sizes.stage.width-4,JSON.stringify(sizes));assert.ok(sizes.map.height>=740,JSON.stringify(sizes));}
  }finally{await page.close();}
 }
});


test('wide data rail collapses and normal wheel scrolls the document',{timeout:90000},async t=>{const browser=await chromium.launch({headless:true});t.after(()=>browser.close());const page=await browser.newPage({viewport:{width:1920,height:1080}});await page.goto(base+'#/history/legislative/2023?nature=by-election');const map=page.locator('#byElectionPane [aria-label="补选地图"]').first();await map.waitFor();const rail=page.locator('#byElectionDataRail');assert.equal(await rail.isVisible(),true);await page.locator('#byElectionPane .map-rail-toggle').click();assert.equal(await rail.isVisible(),false);await page.locator('#byElectionPane .map-rail-toggle').click();assert.equal(await rail.isVisible(),true);await map.hover();const before=await map.getAttribute('viewBox');await page.mouse.wheel(0,350);await page.waitForTimeout(200);assert.equal(await map.getAttribute('viewBox'),before);assert.ok(await page.evaluate(()=>scrollY>0));await page.evaluate(()=>scrollTo(0,0));await map.hover();await page.keyboard.down('Control');await page.mouse.wheel(0,-160);await page.keyboard.up('Control');await page.waitForFunction(v=>document.querySelector('#byElectionPane [aria-label="补选地图"]').getAttribute('viewBox')!==v,before);});


test('regular history uses one live legend and full-width detail results under the map',{timeout:90000},async t=>{const browser=await chromium.launch({headless:true});t.after(()=>browser.close());const page=await browser.newPage({viewport:{width:1920,height:1080}});await page.goto(base+'#/history/mayor/2022?view=map');await page.waitForFunction(()=>document.querySelector('#mapRailLegend #legend > rect')&&document.querySelector('#mapDataRail .history-overview-card'));assert.equal(await page.locator('#legend').count(),1);assert.equal(await page.locator('#mapRailLegend').isVisible(),true);await page.locator('#mapWithKey > .map-rail-toggle').click();assert.equal(await page.locator('#map #legend').count(),0);assert.equal(await page.locator('#mapWithKey.map-legend-below #mapRailLegend #legend').count(),1);assert.equal(await page.locator('#mapDataRail').isVisible(),true);assert.equal(await page.locator('#mapWithKey.map-rail-open').count(),0);assert.equal(await page.locator('#legend').count(),1);await page.locator('#mapWithKey > .map-rail-toggle').click();assert.equal(await page.locator('#mapWithKey.map-rail-open #mapRailLegend #legend').count(),1);await page.locator('#mapDataRail').getByRole('button',{name:'查看选举概况 ↓'}).click();assert.equal(await page.locator('#historyOverviewPanel').isVisible(),true);assert.ok(await page.evaluate(()=>scrollY>0));});


test('wide rail uses one set of overview cards and interactive party legend',{timeout:90000},async t=>{const browser=await chromium.launch({headless:true});t.after(()=>browser.close());const page=await browser.newPage({viewport:{width:1920,height:1080}});await page.goto(base+'#/history/legislative/2023?nature=by-election');await page.locator('#byElectionDataRail .history-overview-card:visible').first().waitFor();assert.ok(await page.locator('#byElectionDataRail .history-overview-card:visible').count()>0);assert.equal(await page.locator('#byElectionPane .history-overview-card').count(),9);assert.ok(await page.locator('#byElectionDataRail .map-stat-track').count()>0);await page.locator('#byElectionPane [data-view="overview"]').click();assert.equal(await page.locator('#byElectionPane .history-overview-card').count(),9);await page.locator('#byElectionPane .map-rail-toggle').click();assert.equal(await page.locator('.by-overview-cards-home .history-overview-card').count(),9);await page.locator('#byElectionPane .map-rail-toggle').click();const row=page.locator('#byElectionDataRail [data-by-legend-party="中国国民党"]').first();await row.waitFor();await row.click();assert.equal(await page.locator('#byElectionResultParty').inputValue(),'中国国民党');});


test('party legend selection stays on the map and can be cleared without changing election totals',{timeout:90000},async t=>{const browser=await chromium.launch({headless:true});t.after(()=>browser.close());const page=await browser.newPage({viewport:{width:1920,height:1080}});await page.goto(base+'#/history/legislative/2023?nature=by-election');const row=page.locator('#byElectionDataRail [data-by-legend-party="中国国民党"]').first();await row.waitFor();await row.scrollIntoViewIfNeeded();const before=await page.evaluate(()=>scrollY);await row.click();assert.equal(await page.locator('#byElectionResultParty').inputValue(),'中国国民党');assert.equal(await row.getAttribute('aria-pressed'),'true');assert.ok(Math.abs(await page.evaluate(()=>scrollY)-before)<50);await page.keyboard.press('Escape');assert.equal(await page.locator('#byElectionResultParty').inputValue(),'');assert.equal(await row.getAttribute('aria-pressed'),'false');});


test('Mobile Xizhou shows the audited 2008 date and winning votes without inventing a full return',{timeout:70000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const id='by:township:2008-01-19:彰化县:溪州鄉';
 await page.goto(base+'#/history/township/2008?nature=by-election&byContest='+encodeURIComponent(id));
 const result=page.locator('#byElectionResult');
 await result.getByText('吕炉山',{exact:true}).waitFor();
 assert.match(await result.textContent(),/2008-01-19/);
 assert.match(await result.textContent(),/5,331/);
 assert.match(await result.textContent(),/候选人票表待补/);
 // Main already retains the third reported participation lead (江淑芬)
 // without certifying the roster or inventing votes for either incomplete row.
 assert.equal(await result.getByText('江淑芬',{exact:true}).count(),1);
 assert.deepEqual(await result.locator('tbody tr').evaluateAll(rows=>rows.map(r=>r.cells[5].textContent)),['5,331','—','—']);
});


test('Official Taoyuan and Keelung town returns open from the result view',{timeout:90000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());const page=await browser.newPage();
 for(const [year,id,town,display,stats] of [[1997,'by:mayor:1997-03-15:桃園县:all','桃園市','桃园市',['179,139','100,815','99,432','1,383']],[2007,'by:mayor:2007-05-12:基隆市:all','中正區','中正区',['44,556','19,872','19,697','175']]]){
  await page.goto(base+'#/history/mayor/'+year+'?nature=by-election&byContest='+encodeURIComponent(id));
  await selectScope(page,'#byElectionLevel','town');await selectScope(page,'#byElectionTown',town);
  const result=page.locator('#byElectionResult').filter({hasText:display});await result.locator('.by-election-stats').waitFor();
  assert.deepEqual((await result.locator('.by-election-stats dd').allTextContents()).slice(0,4),stats);assert.ok(await result.locator('tbody tr').count()>0);
 }
});

test('Douliu preliminary report and verified nonwinners are distinct from missing data in results and CSV',{timeout:85000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const route=(year,id)=>base+'#/history/township/'+year+'?nature=by-election&byContest='+encodeURIComponent(id);
 const result=page.locator('#byElectionResult');
 const rows=()=>result.locator('tbody tr');
 const downloadRows=async()=>{
  const [f]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'导出结果 CSV'}).click()]);
  return (await readFile(await f.path(),'utf8')).trim().split('\n').slice(1).map(l=>[...l.matchAll(/"((?:[^"]|"")*)"/g)].map(m=>m[1]));
 };
 await page.goto(route(2008,'by:township:2008-01-26:云林县:斗六市'));
 await result.getByText('陈庆兴',{exact:true}).waitFor();
 assert.match(await result.textContent(),/得票数（报道）/);
 assert.match(await result.textContent(),/76,886.*23,729/);
 assert.deepEqual(await rows().evaluateAll(rs=>rs.map(r=>[r.cells[1].textContent.trim(),r.cells[5].textContent.trim(),r.cells[6].textContent.trim()])),[['张和平','10,392','—'],['高孟定','6,407','—'],['周秀月','3,971','—'],['陈庆兴','2,959','—']]);
 assert.equal(await result.locator('.by-election-stats').count(),0);
 assert.equal(await result.locator('a[href*="n1991637.htm"]').count(),2);
 const csv=await downloadRows();
 assert.deepEqual(csv.map(r=>[r[6],r[8],r[12],r[14],r[15],r[17]]),[['同期新闻初步开票，正式票表待补','张和平','10392','是','',''],['同期新闻初步开票，正式票表待补','高孟定','6407','否','',''],['同期新闻初步开票，正式票表待补','周秀月','3971','否','',''],['同期新闻初步开票，正式票表待补','陈庆兴','2959','否','','']]);
 await page.goto(route(2008,'by:township:2008-05-11:台北县:烏來鄉'));
 await result.getByText('陈金明',{exact:true}).waitFor();
 assert.match(await rows().filter({hasText:'陈金明'}).textContent(),/未当选/);
 const wulai=await downloadRows();assert.deepEqual(wulai.map(r=>[r[8],r[12],r[14]]),[['张金荣','1443','是'],['陈金明','','否']]);
});

test('pre-cutoff by-election routes cannot display archived results',{timeout:75000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.goto(base+'#/history/mayor/1984?nature=by-election&byContest='+encodeURIComponent('by:mayor:1984-06-23:新竹市:all'));
 await page.waitForFunction(()=>!!window.HistoryLoader&&!!window.HistoryByElectionCore);
 const scope=await page.evaluate(async()=>{const data=await window.HistoryLoader.loadByElectionData();return {dates:data.contests.map(c=>c.date),years:window.HistoryByElectionCore.years(data,'mayor')}});
 assert.ok(scope.dates.length);assert.ok(scope.dates.every(d=>d>='1987-07-15'));assert.ok(scope.years.every(y=>y>=1987));
});


test('Mobile map shortcut jumps to the active by-election map rather than the hidden regular map',{timeout:90000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.goto(base+'#/history/mayor/2020?nature=by-election');
 const title=page.locator('#byElectionTitle');await title.waitFor();
 await page.locator('#byElectionPane svg[data-by-map-scope]').first().waitFor();
 assert.equal(await page.locator('.map-topbar').isVisible(),false);
 await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
 await page.locator('#mobileMapJump').click();
 await page.waitForFunction(()=>{
  const title=document.getElementById('byElectionTitle'),r=title.getBoundingClientRect(),header=document.querySelector('header').getBoundingClientRect(),nav=document.querySelector('.mobile-map-nav').getBoundingClientRect();
  return r.top>=header.bottom-1&&r.bottom<nav.top&&document.activeElement===title&&document.scrollingElement.scrollTop>0;
 });
});


test('By-election bookmarks retain unrecorded years and counties rather than displaying another election',{timeout:90000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const manifest=JSON.parse(await readFile(new URL('../assets/history-by-elections.json',import.meta.url),'utf8'));
 const years=new Set(manifest.contests.filter(c=>c.office==='mayor').map(c=>Number(c.date.slice(0,4))));
 const missing=Array.from({length:39},(_,i)=>1988+i).find(y=>!years.has(y));
 assert.ok(missing);
 await page.goto(base+'#/history/mayor/'+missing+'?nature=by-election');
 await page.locator('#byElectionTitle').waitFor();
 assert.equal(await page.locator('#byElectionYear').inputValue(),String(missing));
 assert.match(await page.locator('#byElectionPane').textContent(),/不能据此认定未举行/);
 assert.equal(await page.locator('#byElectionMapWithKey').count(),0);
 await page.reload();await page.locator('#byElectionTitle').waitFor();
 assert.equal(await page.locator('#byElectionYear').inputValue(),String(missing));
 await page.goto(base+'#/history/mayor/2020/'+encodeURIComponent('台北市')+'?nature=by-election&byContest=missing');
 await page.locator('#byElectionTitle').waitFor();
 assert.equal(await page.locator('#byElectionCounty').inputValue(),'台北市');
 assert.match(await page.locator('#byElectionPane').textContent(),/补选场次未在所选年份/);
 assert.equal(await page.locator('#byElectionMapWithKey').count(),0);
 await selectScope(page,'#byElectionCounty','');
 assert.equal(await page.locator('#byElectionCounty').inputValue(),'');
 await page.locator('#byElectionMapWithKey').waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
});

test('Single-seat by-election legend uses the elected mark and split ballots dock in the right rail',{timeout:90000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1750,height:950}});t.after(()=>page.close());
 await page.goto(base+'#/history/mayor/2020?nature=by-election&byContest='+encodeURIComponent('by:mayor:2020-08-15:高雄市:all'));
 const rail=page.locator('#byElectionDataRail .map-rail-legend'),legend=rail.locator('[data-by-legend]');
 await legend.locator('[data-by-elected-mark]').waitFor();
 assert.equal(await legend.locator('[data-by-elected-mark]').count(),1);
 assert.doesNotMatch(await legend.textContent(),/1席/);
 assert.match(await legend.textContent(),/70\.03%/);
 assert.match(await legend.locator('[data-by-elected-mark]').locator('..').textContent(),/陈其迈/);
 await selectScope(page,'#historyOffice','council');
 await selectScope(page,'#byElectionYear','2024');
 await selectScope(page,'#byElectionElectorate','all');
 await page.waitForFunction(()=>document.querySelectorAll('#byElectionDataRail .map-rail-legend [data-by-legend]').length>=2);
 assert.equal(await page.locator('.by-election-panel-map .regular-history-legend:visible').count(),0);
 assert.match(await rail.textContent(),/区域/);
 assert.match(await rail.textContent(),/平地少数民族/);
 assert.match(await rail.textContent(),/1席/,'aggregate seats remain numeric');
 // The 2024 regional panel aggregates two contests; plains and mountain each have one elected candidate.
 assert.equal(await rail.locator('[data-by-elected-mark]').count(),2);
 const marked=await rail.locator('[data-by-elected-mark]').evaluateAll(nodes=>nodes.map(n=>n.parentElement.textContent));
 assert(marked.some(s=>s.includes('吴建德')));assert(marked.some(s=>s.includes('董昌华')));
});

test('2023 Taipei district 3 displays official village tabulations with labeled historical reference geometry',{timeout:35000},async t=>{
 const executablePath=process.env.ISLAND_TEST_CHROMIUM||undefined;
 const browser=await chromium.launch({headless:true,executablePath,args:executablePath?['--no-sandbox']:[]});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:860}});
 const contest='by:legislative:2023-01-08:台北市:3';
 await page.goto(base+'#/history/legislative/2023?level=district&nature=by-election&byContest='+encodeURIComponent(contest));
 const block=page.locator('#byElectionPrintedVillageReturns');
 await block.locator(':scope > summary').click({timeout:10000});
 await block.locator('tbody tr').nth(61).waitFor({timeout:9000});
 assert.equal(await block.locator('tbody tr').count(),62);
 assert.match(await block.textContent(),/正守里/);
 await block.locator('[data-by-village-reference]').waitFor({timeout:9000});
 assert.equal(await block.locator('.by-village-reference > .data-help:visible').count(),0,'No visible reference methodology paragraph');
 assert.match(await block.locator('.by-village-reference .village-boundary-badge').innerText(),/非投票日法定界线/);
 assert.equal(await block.locator('.by-village-reference .village-source-info').evaluate(e=>e.open),false);
 assert.match(await block.textContent(),/非投票日法定界线/);
 assert.equal(await block.locator('[data-reference-village]').count(),62);
 await block.locator('[data-by-village-label]').first().waitFor();
 assert.ok(await block.locator('[data-by-village-label]').count()>0,'readable printed village place names');
 assert.equal(await page.locator('#byElectionLevel option[value="village"]').count(),0);
 await selectScope(page,'#byElectionLevel','town');
 await selectScope(page,'#byElectionTown','松山區');
 await block.locator(':scope > summary').click();
 await block.locator('tbody tr').nth(19).waitFor();
 assert.equal(await block.locator('tbody tr').count(),20);
});

test('Official Form 8 grouped village results preserve five district scopes',{timeout:100000},async t=>{
 const executablePath=process.env.ISLAND_TEST_CHROMIUM||undefined;
 const browser=await chromium.launch({headless:true,executablePath,args:executablePath?['--no-sandbox']:[]});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:860}});
 for(const [year,contest,count,town,townCount] of [
  [2013,'by:legislative:2013-01-26:台中市:2',92,'大里區',2],
  [2010,'by:legislative:2010-02-27:嘉義县:2',178,'大埔鄉',5],
  [2015,'by:legislative:2015-02-07:南投县:2',142,'南投市',34],
  [2015,'by:legislative:2015-02-07:台中市:6',72,'中區',8],
  [2015,'by:legislative:2015-02-07:彰化县:4',164,'二水鄉',17],
 ]){
  await page.goto(base+'#/history/legislative/'+year+'?level=district&nature=by-election&byContest='+encodeURIComponent(contest));
  const block=page.locator('#byElectionPrintedVillageReturns');
  await block.locator(':scope > summary').click();
  await block.locator('tbody tr').nth(count-1).waitFor();
  assert.equal(await block.locator('tbody tr').count(),count);
  await block.locator('[data-reference-village]').nth(count-1).waitFor();
  assert.equal(await block.locator('[data-reference-village]').count(),count);
  assert.match(await block.textContent(),/非投票日法定界线/);
  const sourceInfo=block.locator('.by-village-reference .village-source-info');assert.equal(await sourceInfo.evaluate(e=>e.open),false);await sourceInfo.locator(':scope > summary').click();
  assert.equal(await block.getByRole('link',{name:'内政部统计地理资讯平台'}).getAttribute('href'),'https://segis.moi.gov.tw/STATCloud/ViewDetail?messageid=4482');
  await sourceInfo.locator(':scope > summary').click();
  assert.equal(await page.locator('#byElectionLevel option[value="village"]').count(),0);
  await selectScope(page,'#byElectionLevel','town');
  await selectScope(page,'#byElectionTown',town);
  await block.locator(':scope > summary').click();
  await block.locator('tbody tr').nth(townCount-1).waitFor();
  assert.equal(await block.locator('tbody tr').count(),townCount);
  await block.locator('[data-reference-village]').nth(townCount-1).waitFor();
  assert.equal(await block.locator('[data-reference-village]').count(),townCount);
 }
});

test('All five audited 2019 Form 8 contests show villages and matching reference maps',{timeout:100000},async t=>{
 const executablePath=process.env.ISLAND_TEST_CHROMIUM||undefined;
 const browser=await chromium.launch({headless:true,executablePath,args:executablePath?['--no-sandbox']:[]});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:860}});
 for(const [contest,count,label] of [
  ['by:legislative:2019-03-16:新北市:3',103,'大有里'],
  ['by:legislative:2019-03-16:彰化县:1',119,'大同村'],
  ['by:legislative:2019-03-16:台南市:2',179,'檨林里'],
  ['by:legislative:2019-03-16:金门县:all',37,'東門里'],
  ['by:legislative:2019-01-27:台北市:2',63,'玉泉里'],
 ]){
  // The year is shared across all five contests; reload to isolate each initial route.
  await page.goto(base+'#/history/legislative/2019?level=district&nature=by-election&byContest='+encodeURIComponent(contest));
  await page.reload();
  const block=page.locator('#byElectionPrintedVillageReturns');
  await block.locator(':scope > summary').click();
  await block.locator('tbody tr').nth(count-1).waitFor();
  assert.equal(await block.locator('tbody tr').count(),count);
  const kinmen=contest.includes(':金门县:');
  await block.locator('[data-reference-village]').last().waitFor();
  assert.equal(await block.locator('[data-reference-village]').count(),count);
  assert.match(await block.textContent(),/非投票日法定界线/);
  if(kinmen){
   assert.equal(await block.locator('[data-reference-pane="main"] path').count(),35);
   assert.equal(await block.locator('[data-reference-pane="wuqiu"] path').count(),2);
   assert.match(await block.textContent(),/乌坵乡（独立比例尺）/);
  }else assert.equal(await block.locator('[data-reference-pane="wuqiu"]').count(),0);
  assert.equal(await page.locator('#byElectionLevel option[value="village"]').count(),0);
  assert((await block.textContent()).includes(label)||'東門里'===label&&(await block.textContent()).includes('东门里'));
  if(kinmen){
   await selectScope(page,'#byElectionLevel','town');
   await selectScope(page,'#byElectionTown','烏坵鄉');
   await block.locator(':scope > summary').click();
   await block.locator('[data-reference-village]').last().waitFor();
   assert.equal(await block.locator('[data-reference-village]').count(),2);
   assert.equal(await block.locator('tbody tr').count(),2);
   assert.equal(await block.locator('[data-reference-pane=wuqiu]').count(),0);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
 }
});

test('2011 official database village results retain historical labels and town scopes',{timeout:85000},async t=>{
 const executablePath=process.env.ISLAND_TEST_CHROMIUM||undefined;
 const browser=await chromium.launch({headless:true,executablePath,args:executablePath?['--no-sandbox']:[]});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:860}});
 for(const [contest,count,town,townCount,label] of [
  ['by:legislative:2011-03-05:台南市:4',99,'安平區',15,'港仔里'],
  ['by:legislative:2011-03-05:高雄市:4',72,'鳥松區',7,'坔埔里'],
 ]){
  await page.goto(base+'#/history/legislative/2011?level=district&nature=by-election&byContest='+encodeURIComponent(contest));
  await page.reload();
  const block=page.locator('#byElectionPrintedVillageReturns');
  await block.locator(':scope > summary').click();
  await block.locator('tbody tr').nth(count-1).waitFor();
  assert.equal(await block.locator('tbody tr').count(),count);
  await block.locator('[data-reference-village]').nth(count-1).waitFor();
  assert.equal(await block.locator('[data-reference-village]').count(),count);
  assert.match(await block.textContent(),/非投票日法定界线/);
  assert.equal(await page.locator('#byElectionLevel option[value="village"]').count(),0);
  await selectScope(page,'#byElectionLevel','town');
  await selectScope(page,'#byElectionTown',town);
  await block.locator(':scope > summary').click();
  await block.locator('tbody tr').nth(townCount-1).waitFor();
  assert.equal(await block.locator('tbody tr').count(),townCount);
  await block.locator('[data-reference-village]').nth(townCount-1).waitFor();
  assert.equal(await block.locator('[data-reference-village]').count(),townCount);
  assert((await block.textContent()).includes(label));
 }
});

test('Four archival Form 8 cases render exact tables and township filters',{timeout:90000},async t=>{
 const executablePath=process.env.ISLAND_TEST_CHROMIUM||undefined;
 const browser=await chromium.launch({headless:true,executablePath,args:executablePath?['--no-sandbox']:[]});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:860}});
 for(const [year,id,n,town,nt] of [
  [2009,'by:legislative:2009-09-26:云林县:2',178,'斗六市',38],
  [2010,'by:legislative:2010-02-27:嘉義县:2',178,'梅山鄉',18],
  [2022,'by:legislative:2022-01-09:台中市:2',90,'沙鹿區',21],
  [2023,'by:legislative:2023-03-04:南投县:2',143,'信義鄉',15],
 ]){
  await page.goto(base+'#/history/legislative/'+year+'?level=district&nature=by-election&byContest='+encodeURIComponent(id));
  await page.reload();
  const block=page.locator('#byElectionPrintedVillageReturns');
  await block.locator(':scope > summary').click();
  await block.locator('tbody tr').nth(n-1).waitFor();
  assert.equal(await block.locator('tbody tr').count(),n);
  assert.equal(await page.locator('#byElectionLevel option[value="village"]').count(),0);
  await selectScope(page,'#byElectionLevel','town');
  await selectScope(page,'#byElectionTown',town);
  await block.locator(':scope > summary').click();
  await block.locator('tbody tr').nth(nt-1).waitFor();
  assert.equal(await block.locator('tbody tr').count(),nt);
  if(year===2009||year===2010){
   const paths=block.locator('[data-reference-village]');await paths.nth(nt-1).waitFor();assert.equal(await paths.count(),nt);assert.match(await block.textContent(),/非投票日法定界线/);
   assert.ok((await block.textContent()).includes(year===2009?'斗六市':'瑞峰村'));
  }
  if(year===2023)assert.match(await block.textContent(),/卡里布安村/);
 }
});

test('Daan and Zhongli by-election reference shapes honor both historical legal scopes',{timeout:85000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:860}}),err=[];
 page.on('pageerror',e=>err.push(e.message));
 for(const [year,id,count,name] of [
  [2009,'by:legislative:2009-03-28:台北市:6',53,/德安里/],
  [2010,'by:legislative:2010-02-27:桃園县:3',73,/石[頭头]里/]
 ]){
  await page.goto(base+'#/history/legislative/'+year+'?level=district&nature=by-election&byContest='+encodeURIComponent(id));
  await page.reload();
  const b=page.locator('#byElectionPrintedVillageReturns');
  await b.locator(':scope > summary').click();
  await b.locator('[data-reference-village]').nth(count-1).waitFor();
  assert.equal(await b.locator('[data-reference-village]').count(),count);
  assert.equal(await b.locator('tbody tr').count(),count);
  assert.match(await b.textContent(),name,id);
  assert.match(await b.textContent(),/非投票日法定界线/);
 }
 assert.deepEqual(err,[]);
});

test('Partial official village results never claim complete village or map coverage',{timeout:90000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'#/free/county');
 await page.locator('#categoryHistory').click();
 await page.waitForFunction(()=>window.History2022View?.routeReady({office:'mayor',year:2026})&&!document.querySelector('#categoryHistory').hasAttribute('aria-busy'));
 await selectScope(page,'#historyNature','by-election');
 await page.locator('#byElectionTitle').filter({hasText:'县市长补选'}).waitFor();
 await selectScope(page,'#historyOffice','legislative');
 await page.locator('#byElectionTitle').filter({hasText:'立法机构民代补选'}).waitFor();
 for(const [year,id,count] of [['2009','by:legislative:2009-12-05:南投县:1',117],['2010','by:legislative:2010-02-27:花蓮县:all',171],['2015','by:legislative:2015-02-07:苗栗县:2',140],['2015','by:legislative:2015-02-07:屏东县:3',148],['2010','by:legislative:2010-02-27:新竹县:all',184]]){
  await selectScope(page,'#byElectionYear',year);
  await selectScope(page,'#byElectionContest',id);
  const panel=page.locator('#byElectionPrintedVillageReturns');
  await panel.locator(':scope > summary').click();
  const single=panel.getByRole('region',{name:'村里得票与投票统计'});
  await single.locator('tbody tr').nth(count-1).waitFor();
  assert.equal(await single.locator('tbody tr').count(),count);
  const expected={'by:legislative:2010-02-27:花蓮县:all':3,'by:legislative:2015-02-07:苗栗县:2':1,'by:legislative:2015-02-07:屏东县:3':6,'by:legislative:2009-12-05:南投县:1':1}[id]||0;
  const combined=panel.getByRole('region',{name:'跨村里合报得票与投票统计'});
  if(expected){
   await combined.locator('tbody tr').nth(expected-1).waitFor();
   assert.equal(await combined.locator('tbody tr').count(),expected);
   assert.match(await panel.textContent(),/票数与统计不拆分/);
   if(id==='by:legislative:2009-12-05:南投县:1'){assert.match(await combined.textContent(),/共和村、新城村/);assert.match(await combined.textContent(),/354/);}
   const group=panel.locator('[data-reference-group]');await group.nth(expected-1).waitFor();assert.equal(await group.count(),expected);
   const expanded=panel.getByRole('region',{name:'跨村里完整合计得票与投票统计'});
   if(id==='by:legislative:2009-12-05:南投县:1'){assert.match(await expanded.textContent(),/1,483/);await group.first().press('Enter');assert.match(await panel.locator('[data-by-combined-detail]').textContent(),/847 票.*636 票.*1,483/);}
   if(id==='by:legislative:2015-02-07:苗栗县:2'){assert.match(await expanded.textContent(),/828/);await group.first().press('Enter');assert.match(await panel.locator('[data-by-combined-detail]').textContent(),/335 票.*486 票.*7 票.*828/);}
  }else assert.equal(await combined.count(),0);
  const refs=panel.locator('[data-reference-village]');
  if(id==='by:legislative:2015-02-07:苗栗县:2'){
   await refs.nth(139).waitFor();assert.equal(await refs.count(),140);
   assert.equal(await panel.locator('[data-reference-village="10005070011"],[data-reference-village="10005070005"]').count(),0);
   assert.match(await panel.textContent(),/坪林里、西坪里.*不作独立村里着色/);
   assert.match(await combined.textContent(),/259/);
  }else if(id==='by:legislative:2009-12-05:南投县:1'){
   await refs.nth(116).waitFor();assert.equal(await refs.count(),117);
   assert.equal(await panel.locator('[data-reference-village="10008090007"],[data-reference-village="10008090004"]').count(),0);
   assert.match(await panel.textContent(),/共和村、新城村.*不作独立村里着色/);
  }else if(id==='by:legislative:2015-02-07:屏东县:3'){
   await refs.nth(147).waitFor();assert.equal(await refs.count(),148);
   assert.match(await panel.textContent(),/来义乡、春日乡、狮子乡、牡丹乡.*不作单村里着色/);
   assert.match(await panel.textContent(),/下图为历史参考，不是投票日法定边界/);
  }else if(id==='by:legislative:2010-02-27:花蓮县:all'){
   await refs.nth(170).waitFor();assert.equal(await refs.count(),171);
   for(const id of ['10015010003','10015010005','10015010011','10015010012','10015010027','10015010035'])assert.equal(await panel.locator(`[data-reference-village="${id}"]`).count(),0);
   assert.match(await panel.textContent(),/尚无可核对的独立票表，不作独立村里着色/);
  }else if(id==='by:legislative:2010-02-27:新竹县:all'){
   await refs.nth(183).waitFor();assert.equal(await refs.count(),184);
   assert.equal(await panel.locator('[data-reference-village="10004020006"],[data-reference-village="10004020012"],[data-reference-village="10004090004"]').count(),0);
   assert.match(await panel.textContent(),/尚无可核对的独立票表，不着色/);
  }else{
   assert.equal(await refs.count(),0);
   assert.match(await panel.textContent(),/不为村里地图着色/);
  }
  const msg=await panel.textContent();
  assert.match(msg,/部分村里结果/);assert.doesNotMatch(msg,/领票未投/);
 }
 assert.deepEqual(errors,[]);
});

test('Chiayi 2006 official workbook reports 108 villages and preserves the rare official glyph',{timeout:90000},async t=>{
 const executablePath=process.env.ISLAND_TEST_CHROMIUM||undefined;
 const browser=await chromium.launch({headless:true,executablePath,args:executablePath?['--no-sandbox']:[]});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:860}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const id='by:legislative:2006-03-11:嘉义市:all';
 await page.goto(base+'#/history/legislative/2006?level=district&nature=by-election&byContest='+encodeURIComponent(id));
 const block=page.locator('#byElectionPrintedVillageReturns');
 await block.locator(':scope > summary').click();
 await block.locator('tbody tr').nth(107).waitFor();
 assert.equal(await block.locator('tbody tr').count(),108);
 assert.match(await block.textContent(),/[磚砖]磘里/);
 assert.match(await block.textContent(),/当届官方工作簿/);
 assert.doesNotMatch(await block.textContent(),/领票未投|\ue19d/);
 assert.equal(await page.locator('#byElectionLevel option[value="village"]').count(),0);
 assert.deepEqual(errors,[]);
});

test('Zhongli 2010 district publishes the legal 73-village table, not modern geometry',{timeout:90000},async t=>{
 const executablePath=process.env.ISLAND_TEST_CHROMIUM||undefined;
 const browser=await chromium.launch({headless:true,executablePath,args:executablePath?['--no-sandbox']:[]});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:860}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const id="by:legislative:2010-02-27:桃園县:3";
 await page.goto(base+'#/history/legislative/2010?level=district&nature=by-election&byContest='+encodeURIComponent(id));
 const block=page.locator('#byElectionPrintedVillageReturns');
 await block.locator(':scope > summary').click();
 await block.locator('tbody tr').nth(72).waitFor();
 assert.equal(await block.locator('tbody tr').count(),73);
 assert.match(await block.textContent(),/[龍龙]慈里/);
 assert.doesNotMatch(await block.textContent(),/领票未投/);
 assert.equal(await page.locator('#byElectionLevel option[value="village"]').count(),0);
 assert.deepEqual(errors,[]);
});

test('January 2010 shows scope-locked reference geometry for partial Taoyuan and complete Taichung official rows',{timeout:90000},async t=>{
 const executablePath=process.env.ISLAND_TEST_CHROMIUM||undefined;
 const browser=await chromium.launch({headless:true,executablePath,args:executablePath?['--no-sandbox']:[]});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:860}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 for(const [id,count,partial] of [["by:legislative:2010-01-09:桃園县:2",93,true],["by:legislative:2010-01-09:台中县:3",64,false]]){
  await page.goto(base+'#/history/legislative/2010?level=district&nature=by-election&byContest='+encodeURIComponent(id));
  const block=page.locator('#byElectionPrintedVillageReturns');
  await block.locator(':scope > summary').click();
  await block.getByRole('region',{name:'村里得票与投票统计',exact:true}).locator('tbody tr').nth(count-1).waitFor();
  assert.equal(await block.getByRole('region',{name:'村里得票与投票统计',exact:true}).locator('tbody tr').count(),count);
  if(partial){
   const geom=block.locator('[data-reference-village]');await geom.nth(92).waitFor();
   assert.equal(await geom.count(),93);
   assert.match(await block.textContent(),/部分村里結果|部分村里结果/);
   assert.match(await block.textContent(),/非投票日法定界线/);
   assert.doesNotMatch(await block.getByRole('region',{name:'村里得票与投票统计',exact:true}).textContent(),/裕成里|瑞溪里/);
   const titles=await geom.evaluateAll(nodes=>nodes.map(x=>x.getAttribute('aria-label')));
   assert.ok(titles.every(x=>x&&!/富冈里|富丰里|裕成里|裕新里|金溪里|三民里|三湖里|头湖里|高山里|高上里|梅溪里|瑞溪里/.test(x)));
  }
  else {
   const geom=block.locator('[data-reference-village]');await geom.nth(63).waitFor();
   assert.equal(await geom.count(),64);
   assert.match(await block.textContent(),/非投票日法定界线/);
   await selectScope(page,'#byElectionLevel','town');
   await selectScope(page,'#byElectionTown','大里市');
   await block.locator(':scope > summary').click();
   await geom.nth(24).waitFor();
   assert.equal(await geom.count(),25);
   assert.equal(await block.getByRole('region',{name:'村里得票与投票统计',exact:true}).locator('tbody tr').count(),25);
   assert.doesNotMatch(await block.textContent(),/東湖里|东湖里|西湖里/);
  }
  assert.doesNotMatch(await block.textContent(),/领票未投/);
  assert.equal(await page.locator('#byElectionLevel option[value="village"]').count(),0);
 }
 assert.deepEqual(errors,[]);
});

test('Taitung January 2010 shows 110 safe village rows without allocating mixed precincts',{timeout:90000},async t=>{
 const executablePath=process.env.ISLAND_TEST_CHROMIUM||undefined;
 const browser=await chromium.launch({headless:true,executablePath,args:executablePath?['--no-sandbox']:[]});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:860}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const id="by:legislative:2010-01-09:台东县:all";
 await page.goto(base+'#/history/legislative/2010?level=district&nature=by-election&byContest='+encodeURIComponent(id));
 const block=page.locator('#byElectionPrintedVillageReturns');
 await block.locator(':scope > summary').click();
 await block.locator('tbody tr').nth(109).waitFor();
 assert.equal(await block.locator('tbody tr').count(),110);
 assert.match(await block.textContent(),/公[舘館馆]村/);
 assert.doesNotMatch(await block.textContent(),/忠仁里|领票未投/);
 assert.equal(await page.locator('#byElectionLevel option[value="village"]').count(),0);
 const refs=block.locator('[data-reference-village]');
 await refs.nth(109).waitFor();assert.equal(await refs.count(),110);
 assert.equal(await block.locator('[data-reference-village="10014020005"],[data-reference-village="10014020006"],[data-reference-village="10014020007"]').count(),0);
 assert.match(await block.textContent(),/不是投票日法定边界/);
 assert.deepEqual(errors,[]);
});

test('Daan 2009 shows 53 direct official village rows without historic polygons',{timeout:90000},async t=>{
 const executablePath=process.env.ISLAND_TEST_CHROMIUM||undefined;
 const browser=await chromium.launch({headless:true,executablePath,args:executablePath?['--no-sandbox']:[]});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:860}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const id="by:legislative:2009-03-28:台北市:6";
 await page.goto(base+'#/history/legislative/2009?level=district&nature=by-election&byContest='+encodeURIComponent(id));
 const block=page.locator('#byElectionPrintedVillageReturns');
 await block.locator(':scope > summary').click();
 await block.locator('tbody tr').nth(52).waitFor();
 assert.equal(await block.locator('tbody tr').count(),53);
 assert.match(await block.textContent(),/德安里/);
 assert.doesNotMatch(await block.textContent(),/[龍龙][飛飞]里|领票未投/);
 assert.equal(await page.locator('#byElectionLevel option[value="village"]').count(),0);
 assert.deepEqual(errors,[]);
});

test('2004 Yilan council D2 shows the documented whole-town scope as a reference outline',{timeout:60000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1280,height:900}});
 const id='by:council:2004-02-21:宜兰县:2';
 await page.goto(base+'#/history/council/2004?nature=by-election&byContest='+encodeURIComponent(id));
 const pane=page.locator('#byElectionPane'), region=pane.locator('path[role="button"][data-by-region="'+id+'"]');
 await region.waitFor({state:'visible'});
 assert.match(await region.getAttribute('d'),/^M/);
 assert.match(await region.locator('title').textContent(),/头城镇/);
 assert.equal(await pane.locator('circle[data-by-region="'+id+'"]').count(),0);
 assert.match(await pane.textContent(),/轮廓示意，并非当届确切界线/);
 await region.press('Enter');
 await page.locator('#historyResultDialog').waitFor();
 assert.match(await page.locator('#historyDialogRows').textContent(),/4,620/);
});

test('Three by-election village reference maps agree with the printed tables and keep fallbacks',{timeout:90000},async t=>{
 const executablePath=process.env.ISLAND_TEST_CHROMIUM||undefined;
 const browser=await chromium.launch({headless:true,executablePath,args:executablePath?['--no-sandbox']:[]});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:860}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 for(const [year,id,count] of [
  [2023,'by:legislative:2023-01-08:台北市:3',62],
  [2023,'by:legislative:2023-03-04:南投县:2',143],
  [2022,'by:legislative:2022-01-09:台中市:2',90],
 ]){
  await page.goto(base+'#/history/legislative/'+year+'?level=district&nature=by-election&byContest='+encodeURIComponent(id));
  await page.reload();
  const block=page.locator('#byElectionPrintedVillageReturns');
  await block.locator(':scope > summary').click();
  const shapes=block.locator('path[data-reference-village]');
  await shapes.last().waitFor();
  assert.equal(await shapes.count(),count);assert.equal(await block.locator('tbody tr').count(),count);
  assert.match(await block.textContent(),/非投票日法定界线/);
  const firstRow=await block.locator('tbody tr').first().locator('td').nth(1).textContent();
  await shapes.first().focus();await page.keyboard.press('Enter');
  assert.ok((await block.locator('[data-by-village-detail]').textContent()).includes(firstRow));
  await page.keyboard.press('ArrowRight');
  assert.equal(await shapes.nth(1).getAttribute('tabindex'),'0');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 }
 await page.route('**/assets/by-election-village-reference/66000.json?*',route=>route.fulfill({status:503,body:''}));
 await page.reload();
 const block=page.locator('#byElectionPrintedVillageReturns');
 await block.locator(':scope > summary').click();
 await block.getByText('历史参考图暂不可用',{exact:false}).waitFor();
 assert.equal(await block.locator('path[data-reference-village]').count(),0);
 assert.equal(await block.locator('tbody tr').count(),90);
 assert.deepEqual(errors,[]);
});

test('Official 2009 Miaoli village calls show 130 results, 130 reference shapes, with old Zhunan in its own panel',{timeout:85000},async t=>{
 const executablePath=process.env.ISLAND_TEST_CHROMIUM||undefined;
 const browser=await chromium.launch({headless:true,executablePath,args:executablePath?['--no-sandbox']:[]});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:860}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const id='by:legislative:2009-03-14:苗栗县:1';
 await page.goto(base+'#/history/legislative/2009?level=district&nature=by-election&byContest='+encodeURIComponent(id));
 await page.reload();
 const block=page.locator('#byElectionPrintedVillageReturns');
 await block.locator(':scope > summary').click();
 await block.locator('tbody tr').nth(129).waitFor();
 assert.equal(await block.locator('tbody tr').count(),130);
 assert.match(await block.textContent(),/竹南里/);
 const shapes=block.locator('[data-reference-village]');
 await shapes.nth(129).waitFor();assert.equal(await shapes.count(),130);
 assert.match(await block.textContent(),/竹南镇 · 2010 年分里前/);
 assert.match(await block.textContent(),/非投票日法定界线/);
 assert.equal(await block.locator('[data-reference-pane="zhunan-historical"] [data-reference-village]').count(),23);
 await shapes.first().focus();await page.keyboard.press('Enter');
 assert.match(await block.locator('[data-by-village-detail]').textContent(),/选举人数.*有效票/);
 await selectScope(page,'#byElectionLevel','town');
 await selectScope(page,'#byElectionTown','竹南鎮');
 if(!await block.evaluate(n=>n.open))await block.locator(':scope > summary').click();
 await block.locator('tbody tr').nth(22).waitFor();assert.equal(await block.locator('tbody tr').count(),23);
 assert.match(await block.textContent(),/2010 年分里前/);
 await shapes.nth(22).waitFor(); assert.equal(await shapes.count(),23);
 await selectScope(page,'#byElectionTown','通霄鎮');
 if(!await block.evaluate(n=>n.open))await block.locator(':scope > summary').click();
 await shapes.nth(23).waitFor();assert.equal(await shapes.count(),24);
 assert.equal(await block.locator('tbody tr').count(),24);
 assert.deepEqual(errors,[]);
});

test('Official Miaoli 2015 Zhuolan renders only its nine verifiable village shapes beside the combined result',{timeout:85000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:860}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const id='by:legislative:2015-02-07:苗栗县:2';
 await page.goto(base+'#/history/legislative/2015?level=district&nature=by-election&byContest='+encodeURIComponent(id));
 await selectScope(page,'#byElectionLevel','town');await selectScope(page,'#byElectionTown','卓蘭鎮');
 const b=page.locator('#byElectionPrintedVillageReturns');
 if(!await b.evaluate(n=>n.open))await b.locator(':scope > summary').click();
 const s=b.locator('[data-reference-village]');await s.nth(8).waitFor();assert.equal(await s.count(),9);
 assert.equal(await b.getByRole('region',{name:'村里得票与投票统计'}).locator('tbody tr').count(),9);
 const g=b.getByRole('region',{name:'跨村里合报得票与投票统计'});assert.equal(await g.locator('tbody tr').count(),1);assert.match(await g.textContent(),/259/);
 assert.match(await b.textContent(),/坪林里、西坪里.*不作独立村里着色/);assert.match(await b.textContent(),/非投票日法定界线/);
 assert.deepEqual(errors,[]);
});

test('Official Pingtung 2015 shows 148 independent villages and six whole reporting areas',{timeout:85000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:860}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const id='by:legislative:2015-02-07:屏东县:3';
 await page.goto(base+'#/history/legislative/2015?level=district&nature=by-election&byContest='+encodeURIComponent(id));
 const b=page.locator('#byElectionPrintedVillageReturns'),s=b.locator('[data-reference-village]');
 const open=async()=>{await b.waitFor();if(!await b.evaluate(n=>n.open))await b.locator(':scope > summary').click();};
 await open();await s.nth(147).waitFor();assert.equal(await s.count(),148);
 assert.match(await b.textContent(),/来义乡、春日乡、狮子乡、牡丹乡.*不作单村里着色/);
 const g=b.getByRole('region',{name:'跨村里合报得票与投票统计'});assert.equal(await g.locator('tbody tr').count(),6);const groups=b.locator('[data-reference-group]');await groups.nth(5).waitFor();assert.equal(await groups.count(),6);
 await selectScope(page,'#byElectionLevel','town');await selectScope(page,'#byElectionTown','來義鄉');await open();
 await g.locator('tbody tr').first().waitFor();await b.getByText(/来义乡缺完整的独立村里票表/).waitFor();assert.match(await b.textContent(),/来义乡缺完整的独立村里票表/);assert.equal(await s.count(),0);await groups.nth(1).waitFor();assert.equal(await groups.count(),2);
 await selectScope(page,'#byElectionTown','新園鄉');await open();
 await s.nth(14).waitFor();assert.equal(await s.count(),15);
 assert.equal(await b.getByRole('region',{name:'村里得票与投票统计'}).locator('tbody tr').count(),15);
 assert.match(await b.textContent(),/瓦磘村/);assert.deepEqual(errors,[]);
});

test('1999 Yilan Assembly by-election uses six selectable historical township results', {timeout:90000},async t=>{
 const b=await chromium.launch({headless:true});t.after(()=>b.close());
 const p=await b.newPage({viewport:{width:1280,height:900}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/legislative/2026');
 await p.locator('#historyCoverageOpen').click();
 await p.selectOption('#historyCoverageOffice','national-assembly');
 await p.selectOption('#historyCoverageNature','by-election');
 const btn=p.locator('#historyCoverageMatrix button[aria-label^="宜兰县 1999"]');await btn.click();
 const graph=p.locator('#historyCoverageDetail svg[aria-label*="乡镇得票地图"]');
 await graph.locator('path').nth(5).waitFor();
 assert.equal(await graph.locator('path').count(),6);
 assert.equal(await graph.locator('[data-decoration="north-arrow"]').count(),1);assert.equal(await graph.locator('[data-decoration="scale-bar"]').count(),1);
 assert.equal(await graph.getAttribute('data-archive-geography-ready'),'true');
 assert.equal(await graph.getByRole('button',{name:/罗东|冬山/}).count(),0);
 await graph.getByRole('button',{name:/宜兰市/}).focus();
 await p.keyboard.press('Enter');
 await p.getByRole('heading',{name:/宜兰市.*14,763/}).waitFor();
 assert.match(await p.locator('#historyCoverageDetail').innerText(),/几何为历史行政区重建参考/);
 assert.deepEqual(errors,[]);
});

test('Official Taoyuan 2010 D2 colors 93 coded historical references without changing results', {timeout:85000}, async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1300,height:850}}), errors=[];page.on('pageerror',e=>errors.push(e.message));
 const id='by:legislative:2010-01-09:桃園县:2';
 await page.goto(base+'#/history/legislative/2010?level=district&nature=by-election&byContest='+encodeURIComponent(id));
 const block=page.locator('#byElectionPrintedVillageReturns');
 await block.locator(':scope > summary').click();
 const shapes=block.locator('[data-reference-village]');
 await shapes.nth(92).waitFor();
 assert.equal(await shapes.count(),93);
 const old=block.getByRole('region',{name:'原印旧里名范围得票与投票统计'});
 await old.locator('tbody tr').nth(5).waitFor();
 assert.equal(await old.locator('tbody tr').count(),6);
 assert.match(await old.textContent(),/裕成里/);
 const groups=block.locator('[data-reference-group]');await groups.nth(3).waitFor();assert.equal(await groups.count(),4);
 assert.match(await block.textContent(),/富冈／富丰、三湖／头湖两组原图拓扑待核/);
 await groups.first().press('Enter');assert.match(await block.locator('[data-by-combined-detail]').textContent(),/梅溪里、瑞溪里.*567 票.*21 票.*571 票.*1,159/);

 assert.equal(await block.getByRole('region',{name:'村里得票与投票统计',exact:true}).locator('tbody tr').count(),93);
 assert.match(await block.textContent(),/部分村里结果.*93.*不是投票日法定边界/);
 assert.match(await block.textContent(),/2011 年 12 月版.*非投票日法定界线/);
 await shapes.first().focus();await page.keyboard.press('Enter');
 assert.match(await block.locator('[data-by-village-detail]').textContent(),/选举人数.*有效票/);
 await page.setViewportSize({width:390,height:850});
 assert.equal(await shapes.count(),93);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.deepEqual(errors,[]);
});

test('Lanyu by-elections keep four coded villages and separate ballot types', {timeout:85000}, async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1300,height:850}}), errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const [office,year,id,expected] of [
  ['council',2024,'by:council:2024-06-01:台东县:16',/21 票.*43 票.*141 票.*74 票/],
  ['township',2025,'by:township:2025-02-15:台东县:兰嶼鄉',/37 票.*33 票.*212 票.*131 票/]
 ]){
  await page.goto(base+'#/history/'+office+'/'+year+'?nature=by-election&byContest='+encodeURIComponent(id));
  const block=page.locator('#byElectionPrintedVillageReturns'); await block.locator(':scope > summary').click();
  const shape=block.locator('[data-reference-village="10014160004"]');await shape.waitFor();
  assert.equal(await block.locator('[data-reference-village]').count(),4);
  assert.equal(await block.getByRole('region',{name:'村里得票与投票统计',exact:true}).locator('tbody tr').count(),4);
  assert.match(await block.textContent(),/非投票日法定界线/);
  await shape.focus();await page.keyboard.press('Enter');
  assert.match(await block.locator('[data-by-village-detail]').textContent(),expected);
  await page.setViewportSize({width:390,height:850});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.setViewportSize({width:1300,height:850});
 }
 assert.deepEqual(errors,[]);
});

test('Dawu reference map preserves five whole villages and the exact combined Dazhu count', {timeout:85000}, async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1300,height:850}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const id='by:township:2024-04-13:台东县:大武鄉';
 await page.goto(base+'#/history/township/2024?nature=by-election&byContest='+encodeURIComponent(id));
 const b=page.locator('#byElectionPrintedVillageReturns');await b.locator(':scope > summary').click();
 const shape=b.locator('[data-reference-village="10014100001"]');await shape.waitFor();
 assert.equal(await b.locator('[data-reference-village]').count(),5);
 assert.equal(await b.getByRole('region',{name:'村里得票与投票统计',exact:true}).locator('tbody tr').count(),5);
 assert.match(await b.textContent(),/非投票日法定界线/);
 await shape.focus();await page.keyboard.press('Enter');
 assert.match(await b.locator('[data-by-village-detail]').textContent(),/138 票.*284 票.*11 票.*707.*435.*433/);
 await page.setViewportSize({width:390,height:850});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.deepEqual(errors,[]);
});

test('Baisha and three 2024 local by-elections use the exact original village rows', {timeout:105000}, async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1300,height:850}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const [office,year,id,count,code,score] of [
  ['council',2008,'by:council:2008-04-12:澎湖县:3',15,'10016030001',/265 票.*49 票/],
  ['council',2020,'by:council:2020-09-05:澎湖县:3',15,'10016030001',/35 票.*58 票.*117 票/],
  ['township',2024,'by:township:2024-07-27:屏东县:長治鄉',16,'10013060001',/308 票.*172 票.*408 票.*90 票/],
  ['township',2024,'by:township:2024-04-13:苗栗县:苗栗市',28,null,/选举人数.*有效票/],
  ['township',2024,'by:township:2024-04-13:云林县:虎尾鎮',29,'10009030019',/130 票.*238 票.*25 票.*3 票/],
 ]){
  await page.goto(base+'#/history/'+office+'/'+year+'?nature=by-election&byContest='+encodeURIComponent(id));
  const b=page.locator('#byElectionPrintedVillageReturns');await b.locator(':scope > summary').click();
  const all=b.locator('[data-reference-village]'),shape=code?b.locator('[data-reference-village="'+code+'"]'):all.first();
  await shape.waitFor();
  assert.equal(await all.count(),count);
  assert.equal(await b.getByRole('region',{name:'村里得票与投票统计',exact:true}).locator('tbody tr').count(),count);
  assert.match(await b.textContent(),/非投票日法定界线/);
  await shape.focus();await page.keyboard.press('Enter');
  assert.match(await b.locator('[data-by-village-detail]').textContent(),score);
  await page.setViewportSize({width:390,height:850});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.setViewportSize({width:1300,height:850});
 }
 assert.deepEqual(errors,[]);
});

test('Yilan and Hsinchu council by-elections match their official residential village returns', {timeout:105000}, async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1300,height:850}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const [office,year,id,count,code,score] of [
  ['council',2024,'by:council:2024-04-13:宜兰县:4',16,'10002070004',/50 票.*272 票.*172 票.*2 票/],
  ['council',2024,'by:council:2024-06-01:新竹县:7',12,'10004070011',/809 票.*897 票/],
 ]){
  await page.goto(base+'#/history/'+office+'/'+year+'?nature=by-election&byContest='+encodeURIComponent(id));
  const b=page.locator('#byElectionPrintedVillageReturns');await b.locator(':scope > summary').click();
  const all=b.locator('[data-reference-village]'),shape=code?b.locator('[data-reference-village="'+code+'"]'):all.first();
  await shape.waitFor();
  assert.equal(await all.count(),count);
  assert.equal(await b.getByRole('region',{name:'村里得票与投票统计',exact:true}).locator('tbody tr').count(),count);
  assert.match(await b.textContent(),/非投票日法定界线/);
  await shape.focus();await page.keyboard.press('Enter');
  assert.match(await b.locator('[data-by-village-detail]').textContent(),score);
  await page.setViewportSize({width:390,height:850});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.setViewportSize({width:1300,height:850});
 }
 assert.deepEqual(errors,[]);
});

test('Taichung two independent villages and Mailiao Caotun full villages match official results', {timeout:105000}, async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1300,height:850}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const [office,year,id,count,code,score] of [
  ['council',2024,'by:council:2024-04-13:台中市:15',2,'66000240012',/1 票.*2 票/],
  ['township',2024,'by:township:2024-04-13:云林县:麥寮鄉',13,'10009130002',/528 票.*86 票/],
  ['township',2025,'by:township:2025-01-18:南投县:草屯鎮',27,'10008030001',/381 票.*688 票/],
 ]){
  await page.goto(base+'#/history/'+office+'/'+year+'?nature=by-election&byContest='+encodeURIComponent(id));
  const b=page.locator('#byElectionPrintedVillageReturns');await b.locator(':scope > summary').click();
  const all=b.locator('[data-reference-village]'),shape=code?b.locator('[data-reference-village="'+code+'"]'):all.first();
  await shape.waitFor();
  assert.equal(await all.count(),count);
  if(id==='by:council:2024-04-13:台中市:15'){
   const groups=b.getByRole('region',{name:'跨村里合报得票与投票统计'});await groups.locator('tbody tr').first().waitFor();assert.equal(await groups.locator('tbody tr').count(),9);
   const shapes=b.locator('[data-reference-group]');await shapes.first().waitFor();assert.equal(await shapes.count(),9);
   assert.match(await b.textContent(),/只按整组合报范围着色，不用于单村里着色/);assert.equal(await all.count(),2);
   const group=b.locator('[data-reference-group="taichung-d15-group-8"]');await group.focus();await page.keyboard.press('Enter');
   assert.match(await b.locator('[data-by-combined-detail]').textContent(),/大肚区.*16里.*75 票.*82 票.*599/);
  }
  assert.equal(await b.getByRole('region',{name:'村里得票与投票统计',exact:true}).locator('tbody tr').count(),count);
  assert.match(await b.textContent(),/非投票日法定界线/);
  await shape.focus();await page.keyboard.press('Enter');
  assert.match(await b.locator('[data-by-village-detail]').textContent(),score);
  await page.setViewportSize({width:390,height:850});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.setViewportSize({width:1300,height:850});
 }
 assert.deepEqual(errors,[]);
});

test('Beidou, Xinpi and Fuli maps preserve separate dated village evidence', {timeout:105000}, async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1300,height:850}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const [office,year,id,count,code,score] of [
  ['township',2023,'by:township:2023-08-05:彰化县:北斗鎮',15,'10007190012',/13 票.*241 票/],
  ['township',2025,'by:township:2025-01-11:屏东县:新埤鄉',7,'10013150001',/364 票.*403 票/],
 ]){
  await page.goto(base+'#/history/'+office+'/'+year+'?nature=by-election&byContest='+encodeURIComponent(id));
  const b=page.locator('#byElectionPrintedVillageReturns');await b.locator(':scope > summary').click();
  const all=b.locator('[data-reference-village]'),shape=code?b.locator('[data-reference-village="'+code+'"]'):all.first();
  await shape.waitFor();
  assert.equal(await all.count(),count);
  assert.equal(await b.getByRole('region',{name:'村里得票与投票统计',exact:true}).locator('tbody tr').count(),count);
  assert.match(await b.textContent(),/非投票日法定界线/);
  await shape.focus();await page.keyboard.press('Enter');
  assert.match(await b.locator('[data-by-village-detail]').textContent(),score);
  await page.setViewportSize({width:390,height:850});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.setViewportSize({width:1300,height:850});
 }
 const id='by:township:2023-06-18:花蓮县:富里鄉';
 await page.goto(base+'#/history/township/2023?nature=by-election&byContest='+encodeURIComponent(id));
 const fuli=page.locator('#byElectionPrintedVillageReturns');
 await fuli.locator(':scope > summary').click();
 const t0=fuli.getByRole('region',{name:'村里得票与投票统计',exact:true});
 await t0.locator('tbody tr').first().waitFor();
 assert.equal(await t0.locator('tbody tr').count(),13);
 const fuliShapes = fuli.locator('[data-reference-village]');
 const wujian = fuli.locator('[data-reference-village="10015100001"]');
 await wujian.waitFor();
 assert.equal(await fuliShapes.count(),13);
 assert.match(await fuli.textContent(),/2022 年 11 月 18 日版.*非投票日法定界线/s);
 await wujian.focus();
 await page.keyboard.press('Enter');
 const fuliDetail = await fuli.locator('[data-by-village-detail]').textContent();
 assert.match(fuliDetail,/吴江村/);
 assert.match(fuliDetail,/83 票/);
 assert.deepEqual(errors,[]);
});

test('Taichung D5 2019 verified village map and turnout retain dated reference label', {timeout:105000}, async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1300,height:850}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'#/history/legislative/2019?nature=by-election&byContest='+encodeURIComponent('by:legislative:2019-01-27:台中市:5'));
 const b=page.locator('#byElectionPrintedVillageReturns');await b.locator(':scope > summary').click();
 const shape=b.locator('[data-reference-village="66000080013"]');await shape.waitFor();
 assert.equal(await b.locator('[data-reference-village]').count(),78);
 assert.equal(await b.getByRole('region',{name:'村里得票与投票统计',exact:true}).locator('tbody tr').count(),78);
 assert.match(await b.textContent(),/2019 年 11 月 21 日版.*非投票日法定界线/s);
 await shape.focus();await page.keyboard.press('Enter');
 const detail=await b.locator('[data-by-village-detail]').textContent();
 assert.match(detail,/廍子里/);assert.match(detail,/73 票.*697 票.*1,018 票/s);
 await page.setViewportSize({width:390,height:850});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.deepEqual(errors,[]);
});

test('Fuxing 2023 by-election maps ten official village rolls', {timeout:70000}, async t=>{
 const browser=await chromium.launch({headless:true}); t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1280,height:850}}), errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 const id='by:township:2023-10-21:桃園市:復興區';
 await page.goto(base+'#/history/township/2023?nature=by-election&byContest='+encodeURIComponent(id));
 const p=page.locator('#byElectionPrintedVillageReturns');
 await p.locator(':scope > summary').click({timeout:9000});
 const shape=p.locator('[data-reference-village="68000130001"]');
 await shape.waitFor();
 assert.equal(await p.locator('[data-reference-village]').count(),10);
 assert.equal(await p.getByRole('region',{name:'村里得票与投票统计',exact:true}).locator('tbody tr').count(),10);
 assert.match(await p.textContent(),/2023 年 9 月 28 日版.*非投票日法定界线/s);
 await shape.focus(); await page.keyboard.press('Enter');
 const detail=await p.locator('[data-by-village-detail]').textContent();
 assert.match(detail,/三民里/);assert.match(detail,/591 票.*273 票.*265 票/s);
 await page.setViewportSize({width:390,height:844});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.deepEqual(errors,[]);
});


test('Kaohsiung 2020 by-election shows all 891 village results and colors verified historical references',{timeout:70000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1280,height:850}}), errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const id='by:mayor:2020-08-15:高雄市:all';
 await page.goto(base+'#/history/mayor/2020?nature=by-election&byContest='+encodeURIComponent(id));
 const box=page.locator('#byElectionPrintedVillageReturns'); await box.locator(':scope > summary').click();
 const shapes=box.locator('[data-reference-village]'); await shapes.first().waitFor();
 assert.equal(await shapes.count(),891);
 assert.equal(await box.getByRole('region',{name:'村里得票与投票统计',exact:true}).locator('tbody tr').count(),891);
 const moon=box.locator('[data-reference-village="64000340006"]');
 assert.equal(await moon.count(),1);
 assert.match(await box.textContent(),/官方原表村里统计.*891.*不是投票日法定边界/s);
 await moon.focus();await page.keyboard.press('Enter');
 assert.match(await box.locator('[data-by-village-detail]').textContent(),/月眉里.*331 票.*14 票.*237 票/s);
 const newVillage=box.locator('[data-reference-village="64000010001"]');assert.equal(await newVillage.count(),1);await newVillage.focus();await page.keyboard.press('Enter');assert.match(await box.locator('[data-by-village-detail]').textContent(),/蓝桥里.*464 票/s);
 await page.setViewportSize({width:390,height:844});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.deepEqual(errors,[]);
});

test('Chiayi 2006 by-election colors 103 unaffected old-boundary villages without borrowing modern geography',{timeout:70000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1280,height:850}}), errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const id='by:legislative:2006-03-11:嘉义市:all';
 await page.goto(base+'#/history/legislative/2006?nature=by-election&byContest='+encodeURIComponent(id));
 const box=page.locator('#byElectionPrintedVillageReturns');await box.locator(':scope > summary').click();
 const shape=box.locator('[data-reference-village="10020020018"]');await shape.waitFor();
 assert.equal(await box.locator('[data-reference-village]').count(),103);
 assert.equal(await box.getByRole('region',{name:'村里得票与投票统计',exact:true}).locator('tbody tr').count(),108);
 assert.match(await box.textContent(),/建国里.*大业里.*东山里.*龙山里.*神农里.*仅列票表/s);
 await shape.focus();await page.keyboard.press('Enter');
 assert.match(await box.locator('[data-by-village-detail]').textContent(),/684 票.*553 票/s);
 await page.setViewportSize({width:390,height:844});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.deepEqual(errors,[]);
});

test('Official Hengchun 2020 village map and table link the printed station scope', {timeout:85000}, async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:850}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const id="by:township:2020-08-22:屏东县:恆春鎮";
 await page.goto(base+'#/history/township/2020?nature=by-election&byContest='+encodeURIComponent(id));
 const b=page.locator('#byElectionPrintedVillageReturns');await b.locator(':scope > summary').click();
 const shape=b.locator('[data-reference-village="10013040001"]');await shape.waitFor();
 assert.equal(await b.locator('[data-reference-village]').count(),17);
 assert.equal(await b.locator('tbody tr').count(),17);
 assert.match(await b.textContent(),/非投票日法定界线/);
 assert.equal(await b.getByRole('link',{name:'当届辖里公告'}).count(),1);
 await shape.press('Enter');
 assert.match(await b.locator('[data-by-village-detail]').textContent(),/6 票.*163 票.*156 票.*83 票.*907.*416.*414/);
 assert.deepEqual(errors,[]);
});

test('Official Kanding 2020 village map uses the assigned village, not the polling address', {timeout:85000}, async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1200,height:850}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const id="by:township:2020-07-11:屏东县:崁頂鄉";
 await page.goto(base+'#/history/township/2020?nature=by-election&byContest='+encodeURIComponent(id));
 const b=page.locator('#byElectionPrintedVillageReturns');await b.locator(':scope > summary').click();
 const shape=b.locator('[data-reference-village="10013180002"]');await shape.waitFor();
 assert.equal(await b.locator('[data-reference-village]').count(),8);
 assert.equal(await b.locator('tbody tr').count(),8);
 assert.match(await b.textContent(),/非投票日法定界线/);
 await shape.press('Enter');
 assert.match(await b.locator('[data-by-village-detail]').textContent(),/240 票.*258 票.*316 票.*1,940.*823.*814/);
 assert.deepEqual(errors,[]);
});

test('Verified structured winner announcements are usable links and minutes are not notices',{timeout:100000},async t=>{
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1440,height:950}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const scenes=[
  ['township','2020','by:township:2020-08-22:台中市:和平區','当选公告','https://web.cec.gov.tw/api/file/2e971a6c-915d-4c41-8783-0294a0fa2a86.pdf'],
  ['legislative','2023','by:legislative:2023-03-04:南投县:2','当选公告','https://web.cec.gov.tw/api/file/0b08cead-3755-4d5c-b3d1-734d631b056c.pdf#page=1'],
  ['township','2020','by:township:2020-04-18:花莲县:壽豐鄉','当选公告发布记录（会议纪要）','https://web.cec.gov.tw/api/file/5c06ac7c-e486-4d1d-b2bb-b815d2bf48c8.pdf#page=1'],
  ['township','2025','by:township:2025-02-15:台东县:兰嶼鄉','当选公告','https://web.cec.gov.tw/api/file/d0be47b5-59da-48da-b093-8fabc3e018a7.pdf#page=1']
 ];
 for(const [office,year,id,label,url] of scenes){
  await page.goto(base+'#/history/'+office+'/'+year+'?nature=by-election&byContest='+encodeURIComponent(id));
  const result=page.locator('#byElectionResult'),link=result.getByRole('link',{name:label,exact:true});await link.waitFor({timeout:20000});assert.equal(await link.getAttribute('href'),url);assert.equal(await page.locator('#byElectionContest').inputValue(),id);if(label!=='当选公告')assert.equal(await result.getByRole('link',{name:'当选公告',exact:true}).count(),0);
  if(id==='by:township:2025-02-15:台东县:兰嶼鄉'){assert.equal(await result.getByRole('link',{name:'当选公告计划（未核实）',exact:true}).count(),0);assert.equal(await result.locator('a[href="https://web.cec.gov.tw/api/file/c8d1ba31-0bea-420e-8b2b-0d8f14c4d0a4.pdf#page=1"]').count(),0);assert.match(await result.innerText(),/吴清美|吳清美/);assert.match(await result.innerText(),/623/);}
 }
 assert.deepEqual(errors,[]);
});


test('Verified archive by-election maps export the shared calibrated furniture in all three formats',{timeout:120000},async t=>{
 const b=await chromium.launch({headless:true});t.after(()=>b.close());
 const p=await b.newPage({viewport:{width:1280,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/legislative/2026');await p.locator('#historyCoverageOpen').click();
 await p.selectOption('#historyCoverageOffice','provincial-council');await p.selectOption('#historyCoverageNature','by-election');
 await p.locator('#historyCoverageMatrix button[aria-label^="宜兰县 1998"]').click();
 const detail=p.locator('#historyCoverageDetail'),g=detail.locator('svg[aria-label*="乡镇得票地图"][data-archive-geography-ready="true"]');await g.waitFor();
 assert.equal(await g.locator('path[role="button"]').count(),12);assert.equal(await g.locator('[data-decoration="north-arrow"]').count(),1);assert.equal(await g.locator('[data-decoration="scale-bar"]').count(),1);
 const live=await g.evaluate(n=>({view:n.getAttribute('viewBox'),length:n.querySelector('[data-decoration="scale-bar"]').dataset.length}));
 for(const fmt of ['SVG','PNG','PDF']){
  const [d]=await Promise.all([p.waitForEvent('download'),detail.getByRole('button',{name:'导出 '+fmt,exact:true}).click()]);const bytes=await readFile(await d.path());assert.ok(bytes.length>1000);
  if(fmt==='SVG'){const xml=bytes.toString('utf8');assert.match(xml,/1998-01-24/);assert.match(xml,/乡镇领先，不代表地方席次/);
   const info=await p.evaluate(x=>{const s=new DOMParser().parseFromString(x,'image/svg+xml'),a=s.querySelector('[data-decoration="scale-bar"]'),n=s.querySelector('[data-decoration="north-arrow"]'),map=s.querySelector('svg svg');return {km:Number(a.dataset.distanceKm),length:Number(a.dataset.length),px:Number(a.dataset.pixelsPerKm),font:n.querySelector('text').getAttribute('font-size'),view:map.getAttribute('viewBox'),w:Number(map.getAttribute('width')),paths:map.querySelectorAll('path[role="button"]').length}},xml);
   const [x,y,w,h]=info.view.split(' ').map(Number);assert.equal(info.paths,12);assert.equal(info.font,'13');assert.ok(Number.isInteger(info.km>=1?info.km:info.km*1000));assert.ok(Math.abs(info.px-10000/6371.0088*Math.cosh((300-y-h/2)/10000))<1e-10);assert.ok(Math.abs(info.length-info.km*info.px)<1e-10);assert.ok(info.length*info.w/w<=174.1);
  }else if(fmt==='PNG')assert.deepEqual([...bytes.subarray(0,4)],[137,80,78,71]);else assert.equal(bytes.subarray(0,8).toString(),'%PDF-1.4');
 }
 assert.deepEqual(await g.evaluate(n=>({view:n.getAttribute('viewBox'),length:n.querySelector('[data-decoration="scale-bar"]').dataset.length})),live);
 await p.locator('#historyCoverageMatrix button[aria-label^="所有县市 1996"]').click();await detail.getByText('跨县市票种：法定范围原件待核，不绘制推定边界或地方席次。',{exact:true}).waitFor();assert.equal(await detail.getByRole('button',{name:'导出 SVG',exact:true}).count(),0);assert.equal(await detail.getByRole('button',{name:'导出 PNG',exact:true}).count(),0);assert.equal(await detail.getByRole('button',{name:'导出 PDF',exact:true}).count(),0);assert.deepEqual(errors,[]);
});

test('Archived 1993 official winner CSV matches its page and 1990 witness is not a formal result',{timeout:90000},async t=>{
 const b=await chromium.launch({headless:true});t.after(()=>b.close());const p=await b.newPage({viewport:{width:1280,height:900}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/legislative/2026');await p.locator('#historyCoverageOpen').click();await p.selectOption('#historyCoverageOffice','national-assembly');await p.selectOption('#historyCoverageNature','by-election');
 const d=p.locator('#historyCoverageDetail');await p.locator('#historyCoverageMatrix button[aria-label^="所有县市 1993"]').click();await d.getByText('两名当选者得票已据正式公告核对；完整候选人票表及投票统计待补。',{exact:true}).waitFor();
 const rows=d.locator('table.history-candidate-table tbody tr');assert.equal(await rows.count(),2);assert.equal(await rows.locator('img[alt="当选"]').count(),2);
 const [csv]=await Promise.all([p.waitForEvent('download'),d.getByRole('button',{name:'导出候选人 CSV',exact:true}).click()]);const lines=(await readFile(await csv.path(),'utf8')).replace(/^\uFEFF/,'').trim().split(/\r?\n/).map(s=>s.replace(/^"|"$/g,'').split('","')),h=lines[0];
 assert.deepEqual(lines.slice(1).map(c=>[c[h.indexOf('政党核验')],c[h.indexOf('得票数')],c[h.indexOf('号次')],c[h.indexOf('得票率（%）')],c[h.indexOf('已核当选')]]),[['按现有证据收录','36278','','','是'],['按现有证据收录','34566','','','是']]);
 await p.locator('#historyCoverageMatrix button[aria-label^="所有县市 1990"]').click();const witness=d.locator('[data-assembly-reported-witness="true"]');await witness.waitFor();assert.match(await witness.innerText(),/陈[濬浚]全.*报载党别：中国国民党/);assert.match(await witness.innerText(),/不等于正式当选公告或推荐/);assert.match(await witness.innerText(),/日标17.*投票日6月16日/);assert.match(await d.innerText(),/应选席次待核/);assert.doesNotMatch(await d.innerText(),/应选 null 席/);assert.equal(await d.locator('table.history-candidate-table tbody tr').count(),0);assert.equal(await d.locator('img[alt="当选"]').count(),0);assert.deepEqual(errors,[]);
});
