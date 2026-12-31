/* Run in CI after installing playwright; these tests use isolated browser profiles. */
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import ElectionCore from '../election-core.js';
let browser;
before(async()=>{browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.CHROMIUM_EXECUTABLE_PATH}:{})})});
after(async()=>{await browser?.close()});
const base=process.env.MAP_TEST_URL||'http://127.0.0.1:8765/';
// Most older prediction regression cases deliberately exercise saved legacy projects.
// Canvas tests use an explicit canvas link; the bare homepage has its own atlas regression.
async function pageFor(t,viewport,legacyPrediction=true){
 const context=await browser.newContext(viewport?{viewport}:{});t.after(()=>context.close());
 // Keep browser regression deterministic and avoid emitting real analytics from CI.
 await context.route('https://static.cloudflareinsights.com/beacon.min.js*',route=>route.fulfill({contentType:'application/javascript',body:''}));
 const page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.stack||error.message));
 t.after(()=>assert.deepEqual(errors,[],'No application exceptions'));
 await page.goto(base+'#/free/county');await page.locator('#regions path[data-region]').first().waitFor();assert.equal(await page.locator('#loadError').isVisible(),false);
 if(legacyPrediction)await page.evaluate(async()=>{state.workspaceMode='prediction';state.fillMode='prediction';state.level='counties';syncInputs();render();await ensureCandidateDatabase();syncInputs();render()});
 return page;
}
// Historical data fixtures specify their year explicitly; the fresh-visitor
// regression below exercises the actual default tab action.
async function openHistory2022Fixture(page){
 const ok=await page.evaluate(()=>window.SiteWorkspaceCategories.openHistory({mode:'history',office:'mayor',year:2022,county:'',level:'county',metric:'party',view:'map'}));
 assert.equal(ok,true);
 if(await page.locator('#compactScope[aria-expanded=false]').isVisible())await page.locator('#compactScope').click();
}
// Route-driven mobile views intentionally begin with scope controls collapsed.
async function selectHistoryScopeOption(page,selector,value){
 const toggle=page.locator('#compactScope[aria-expanded=false]');
 if(await toggle.isVisible())await toggle.click();
 await page.locator(selector).selectOption(value);
}
async function openHistoryMapSettings(page){
 const fields=page.locator('#historyAdvancedSettings');
 assert.equal(await fields.evaluate(node=>node.tagName),'DIV');
 assert.equal(await fields.locator('summary').count(),0);
}
async function download(page,selector){
 const [event]=await Promise.all([page.waitForEvent('download'),page.locator(selector).click()]);
 return readFile(await event.path(),'utf8');
}
async function openExportPreview(page){
 await page.locator('.export-menu summary').click();
 await page.locator('#previewExport').click();
}
async function exportSvg(page){
 await openExportPreview(page);
 const svg=await download(page,'#previewExportSvg');
 await page.locator('#closeExportPreview').click();
 return svg;
}
async function selectMayor(page){await page.locator('#county').selectOption({label:'台北市'});await page.locator('#editPrediction').click();await page.getByRole('radio',{name:'预测蒋万安当选',exact:true}).check();await page.locator('#savePrediction').click()}
async function enterRates(page){
 await page.locator('#predictionDisplay').selectOption('topVote');await page.locator('#editPrediction').click();
 for(const [name,value]of [['郭玺','1'],['林志成','1'],['沈伯洋','40'],['萧文乾','1'],['蒋万安','56'],['唐新民','1']])await page.getByRole('spinbutton',{name:name+'预测得票率',exact:true}).fill(value);
 await page.locator('#savePrediction').click();
}

test('Coastlines preserve islands, fill colors and export layer order on desktop and mobile',async t=>{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const page=await pageFor(t,viewport,false);
  await page.locator('#categoryFuture').click();await page.locator('#countyLevel').click();
  await page.waitForFunction(()=>state.level==='counties'&&document.querySelectorAll('#regions path[data-region]').length===22);
  const initial=await page.evaluate(()=>{
   const coast=document.querySelector('#canvasCoasts [data-canvas-coast="counties"]');
   const f=data.counties.find(f=>(f.name||f.county)==='澎湖县');
   const region=[...document.querySelectorAll('#regions [data-region]')].find(p=>p.dataset.region===String(f.id));
   const before=region.getAttribute('fill');
   state.fills.counties[f.id]='blue';state.countyBorderWidth=5;render();
   const after=[...document.querySelectorAll('#regions [data-region]')].find(p=>p.dataset.region===String(f.id));
   const live=document.querySelector('#canvasCoasts [data-canvas-coast="counties"]');
   const doc=new DOMParser().parseFromString(preparedExportSvg(),'image/svg+xml');
   const exported=doc.querySelector('[data-canvas-coast="counties"]');
   const layer=document.getElementById('canvasCoasts'),regions=document.getElementById('regions');
   const result={coast:!!coast?.getAttribute('d'),under:!!(layer.compareDocumentPosition(regions)&Node.DOCUMENT_POSITION_FOLLOWING),before,after:after.getAttribute('fill'),stroke:after.getAttribute('stroke'),width:Number(live.getAttribute('stroke-width')),exportWidth:Number(exported?.getAttribute('stroke-width')),pointer:live.getAttribute('pointer-events')};
   state.countyBorderWidth=0;applyBorders();result.zero=Number(live.getAttribute('stroke-width'));return result;
  });
  assert.ok(initial.coast&&initial.under);assert.notEqual(initial.before,initial.after);
  assert.equal(initial.stroke,'none');assert.equal(initial.width,1.8);assert.equal(initial.exportWidth,1.8);
  assert.equal(initial.pointer,'none');assert.equal(initial.zero,0);
  // The visible option text can be shortened by the scope UI; select its stable value, as in the visual regression.
  await page.locator('#county').selectOption({value:'金门县'});
  await page.waitForFunction(()=>state.county==='金门县'&&document.querySelector('#canvasCoasts [data-canvas-coast="counties"]'));
 }
});

test('Candidate prediction and township dialogs drag freely and resize from all four corners',async t=>{
 const page=await pageFor(t,{width:1440,height:920});
 await page.locator('#county').selectOption({label:'台北市'});
 await page.locator('#editPrediction').click();
 const modal=page.locator('#predictionDialog');
 const header=modal.locator('.floating-dialog-drag');
 await header.waitFor({state:'visible'});
 const semantics=await modal.evaluate(dialog=>({
  labelledBy:dialog.getAttribute('aria-labelledby'),
  titleId:document.activeElement?.id,
  dragRole:dialog.querySelector('.floating-dialog-drag').getAttribute('role'),
  dragTabIndex:dialog.querySelector('.floating-dialog-drag').tabIndex,
  moveTag:dialog.querySelector('.floating-dialog-move')?.tagName,
  resizeTags:[...dialog.querySelectorAll('.floating-dialog-corner')].map(node=>node.tagName)
 }));
 assert.deepEqual(semantics,{labelledBy:'predictionDialogTitle',titleId:'predictionDialogTitle',dragRole:null,dragTabIndex:-1,moveTag:'BUTTON',resizeTags:['BUTTON','BUTTON','BUTTON','BUTTON']});
 assert.equal(await modal.locator('.floating-dialog-corner').count(),4);
 const before=await modal.boundingBox();
 assert.ok(before.width>=800&&before.height>=500);
 const headerBox=await header.boundingBox();
 const hx=headerBox.x+headerBox.width/2,hy=headerBox.y+headerBox.height/2;
 await page.mouse.move(hx,hy);await page.mouse.down();await page.mouse.move(hx+50,hy+29,{steps:5});await page.mouse.up();
 const moved=await modal.boundingBox();
 assert.ok(Math.abs(moved.x-before.x-50)<=3);
 assert.ok(Math.abs(moved.y-before.y-29)<=3);
 for(const corner of ['nw','ne','sw','se']){
  const target=modal.locator('[data-dialog-resize="'+corner+'"]');
  const prev=await modal.boundingBox(),b=await target.boundingBox();
  const x=b.x+b.width/2,y=b.y+b.height/2;
  const dx=corner.includes('w')?-15:15,dy=corner.includes('n')?-10:10;
  await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+dy,{steps:4});await page.mouse.up();
  const next=await modal.boundingBox();
  assert.ok(next.width>prev.width+9,corner+' must expand width');
  assert.ok(next.height>prev.height+5,corner+' must expand height');
  if(corner.includes('w'))assert.ok(Math.abs((prev.x+prev.width)-(next.x+next.width))<=3,'west resize anchors east edge');
  else assert.ok(Math.abs(next.x-prev.x)<=3,'east resize anchors west edge');
 }
 const keyboardStart=await modal.boundingBox();
 await modal.locator('.floating-dialog-move').focus();
 await page.keyboard.press('ArrowRight');
 const keyboardMoved=await modal.boundingBox();
 assert.ok(keyboardMoved.x>keyboardStart.x,'Dedicated move button supports keyboard movement');
 const older=await modal.boundingBox();
 await modal.locator('[data-dialog-resize="nw"]').focus();
 await page.keyboard.press('ArrowLeft');
 const keyboardResized=await modal.boundingBox();
 assert.ok(keyboardResized.width>older.width,'Keyboard resize is available');
 await page.getByRole('radio',{name:'预测蒋万安当选',exact:true}).check();
 await page.locator('#savePrediction').click();
 assert.equal(await modal.isVisible(),false);
 await page.locator('#predictionScale').selectOption('overlay');
 const townId=await page.locator('#regions path[data-region]').first().getAttribute('data-region');
 await page.locator('#regions path[data-region="'+townId+'"]').dispatchEvent('click');
 const local=page.locator('#localDialog');
 await local.locator('.floating-dialog-drag').waitFor({state:'visible'});
 assert.equal(await local.locator('[data-dialog-resize]').count(),4);
 const localBefore=await local.boundingBox(),bar=await local.locator('.floating-dialog-drag').boundingBox();
 const px=bar.x+bar.width/2,py=bar.y+bar.height/2;
 await page.mouse.move(px,py);await page.mouse.down();await page.mouse.move(px-36,py+20,{steps:4});await page.mouse.up();
 const localMoved=await local.boundingBox();
 assert.ok(Math.abs(localMoved.x-localBefore.x+36)<=3);
 assert.ok(Math.abs(localMoved.y-localBefore.y-20)<=3);
 const se=await local.locator('[data-dialog-resize="se"]').boundingBox();
 await page.mouse.move(se.x+se.width/2,se.y+se.height/2);
 await page.mouse.down();await page.mouse.move(se.x+se.width/2+23,se.y+se.height/2+17,{steps:4});await page.mouse.up();
 const localResized=await local.boundingBox();
 assert.ok(localResized.width>localMoved.width+12);
 assert.ok(localResized.height>localMoved.height+9);
 await page.getByRole('radio',{name:'预测蒋万安胜出',exact:true}).check();
 await page.locator('#saveLocal').click();
 assert.equal(await local.isVisible(),false);
 assert.equal(await page.evaluate(()=>state.predictionOffice),'mayor');
 assert.equal(await page.locator('#county').inputValue(),'台北市');
});
test('Floating candidate dialogs have full-width readable layout and top-right close controls',async t=>{
 const page=await pageFor(t,{width:1024,height:820});
 await page.locator('#county').selectOption({label:'台北市'});
 await page.locator('#editPrediction').click();
 const modal=page.locator('#predictionDialog');
 const layout=await page.evaluate(id=>{
  const el=document.getElementById(id),r=el.getBoundingClientRect();
  const scroll=el.querySelector('.floating-dialog-scroll');
  const bar=el.querySelector('.floating-dialog-drag');
  const close=bar.querySelector('.dialog-close');
  const table=scroll.querySelector('.prediction-table-wrap');
  const heading=scroll.querySelector('.prediction-dialog-heading');
  const actions=scroll.querySelector('.dialog-actions');
  const buttons=[...actions.querySelectorAll('button')];
  const rect=node=>{const a=node.getBoundingClientRect();return{x:a.x,y:a.y,w:a.width,h:a.height,right:a.right,bottom:a.bottom}};
  return{r:rect(el),scroll:rect(scroll),bar:rect(bar),close:rect(close),
   table:rect(table),heading:rect(heading),actions:rect(actions),
   computed:{scroll:getComputedStyle(scroll).display,margin:getComputedStyle(scroll).marginTop,
    table:getComputedStyle(table).display,actions:getComputedStyle(actions).display},
   buttons:buttons.map(rect),closeInHeader:close.parentElement===bar};
 },'predictionDialog');
 assert.equal(layout.computed.scroll,'block');
 assert.equal(layout.computed.margin,'0px');
 assert.equal(layout.computed.table,'block');
 assert.equal(layout.computed.actions,'flex');
 assert.ok(layout.heading.w>650,'Heading is full-width instead of a thin vertical strip');
 assert.ok(layout.table.w>650,'Candidate table spans usable dialog width');
 assert.ok(layout.actions.w>650,'Action buttons span dialog width');
 assert.ok(layout.buttons.every(b=>b.w>=95&&b.h<=65),'Action buttons remain readable');
 assert.equal(layout.closeInHeader,true);
 assert.ok(layout.close.right<=layout.r.right&&layout.close.right>=layout.r.right-95,
  'Close button must be in upper-right corner');
 assert.ok(layout.close.y-layout.r.y<12,'Close button must be at top');
 await page.locator('#predictionDialog .floating-dialog-drag > .dialog-close').click();
 assert.equal(await modal.isVisible(),false);
 await page.locator('#predictionScale').selectOption('overlay');
 const region=await page.locator('#regions path[data-region]').first().getAttribute('data-region');
 await page.locator('#regions path[data-region="'+region+'"]').dispatchEvent('click');
 const local=page.locator('#localDialog');
 const localLayout=await page.evaluate(()=>{
  const el=document.getElementById('localDialog'),bar=el.querySelector('.floating-dialog-drag');
  const scroll=el.querySelector('.floating-dialog-scroll');
  const close=bar.querySelector('.dialog-close');
  const table=scroll.querySelector('.prediction-table-wrap');
  const actions=scroll.querySelector('.dialog-actions');
  const r=el.getBoundingClientRect(),t=table.getBoundingClientRect(),a=actions.getBoundingClientRect(),b=close.getBoundingClientRect();
  return{scroll:getComputedStyle(scroll).display,tableWidth:t.width,actionWidth:a.width,
   buttonWidths:[...actions.querySelectorAll('button')].map(x=>x.getBoundingClientRect().width),
   closeRight:r.right-b.right,closeTop:b.top-r.top,headingWidth:scroll.querySelector('#localDialogTitle').getBoundingClientRect().width};
 });
 assert.equal(localLayout.scroll,'block');
 assert.ok(localLayout.tableWidth>600);
 assert.ok(localLayout.actionWidth>600);
 assert.ok(localLayout.buttonWidths.every(x=>x>90));
 assert.ok(localLayout.closeRight>=0&&localLayout.closeRight<=95);
 assert.ok(localLayout.closeTop<12);
 assert.ok(localLayout.headingWidth>600);
 await local.locator('.floating-dialog-drag > .dialog-close').click();
 assert.equal(await local.isVisible(),false);
});
test('Nationwide mayor map identifies all 22 counties by full names with equal fonts and no index',async t=>{
 const page=await pageFor(t);await page.waitForFunction(()=>document.querySelectorAll('#labels [data-label]').length===22);
 const result=await assertAdministrativeKey(page);assert.equal(result.total,22);assert.equal(result.numbers,0);assert.equal(result.rows,0);
 assert.equal(await page.locator('#mapNumberKey').isHidden(),true);
 const typography=await page.evaluate(()=>[...new Set([...document.querySelectorAll('#labels text[data-label]')].map(el=>el.getAttribute('font-size')))]);assert.equal(typography.length,1);
 const invalid=await page.evaluate(()=>[...document.querySelectorAll('#labels text[data-placement="inside"][data-label]')].filter(el=>{
  const polygon=document.querySelector('#regions [data-region="'+el.dataset.label+'"]');
  const r=el.getBoundingClientRect(),inv=polygon.getScreenCTM().inverse();
  return ![-.3,0,.3].every(dx=>[-.3,0,.3].every(dy=>{
   const p=new DOMPoint((r.left+r.right)/2+dx*r.width,(r.top+r.bottom)/2+dy*r.height).matrixTransform(inv);
   return polygon.isPointInFill(p);
  }));
 }).map(el=>el.textContent));
 assert.deepEqual(invalid,[]);
 const callouts=await page.evaluate(()=>[...document.querySelectorAll('#labels text[data-placement="outside"]')].map(el=>({name:el.textContent,leader:!!document.querySelector('#labels path[data-label-leader="'+el.dataset.label+'"]')})));assert.ok(callouts.length>0);assert.ok(callouts.every(q=>q.leader));
 const svg=await exportSvg(page);assert.doesNotMatch(svg,/data-map-number-key=/);
 const names=await page.evaluate(()=>data.counties.map(f=>XinhuaWording.normalize(f.name)));
 for(const name of names)assert.ok(svg.includes(name),'Export identifies '+name);
});
test('Nationwide mayor township map colours each town from its own saved forecast, without inheriting county results',async t=>{
 const page=await pageFor(t);
 await selectMayor(page);
 await page.locator('#county').selectOption('');
 const countyWinner=await page.evaluate(()=>state.predictions['mayor:63000']?.winners?.[0]);
 assert.ok(countyWinner,'A countywide mayor prediction was saved');
 await page.locator('#predictionScale').selectOption('overlay');
 const nationwide=await page.evaluate(()=>({
  local:localPredictionActive(),office:state.predictionOffice,county:state.county,
  level:state.level,scale:state.predictionScale,
  count:currentItems().length,expected:data.towns.length,
  ids:currentItems().map(f=>f.id),fills:[...document.querySelectorAll('#regions path[data-region]')].map(e=>e.getAttribute('fill')),
  options:[...document.querySelector('#predictionScale').options].map(e=>e.textContent)
 }));
 assert.equal(nationwide.local,true);
 assert.equal(nationwide.office,'mayor');assert.equal(nationwide.county,'');
 assert.equal(nationwide.level,'towns');assert.equal(nationwide.scale,'overlay');
 assert.equal(nationwide.count,nationwide.expected);
 assert.ok(nationwide.count>300,'Every township is displayed, not only 22 county outlines');
 assert.equal(new Set(nationwide.ids).size,nationwide.count);
 assert.ok(nationwide.fills.every(color=>color==='#edf1e9'),'Countywide winner is not automatically assigned to towns');
 assert.deepEqual(nationwide.options,['县市','乡镇市区']);
 const townId=await page.evaluate(()=>data.towns.find(f=>f.county==='台北市'&&f.name==='中正区').id);
 await page.locator('#regions path[data-region="'+townId+'"]').dispatchEvent('click');
 await page.locator('#localDialog').waitFor({state:'visible'});
 await page.getByRole('radio',{name:'预测蒋万安胜出',exact:true}).check();
 await page.locator('#saveLocal').click();
 const saved=await page.evaluate(id=>{
  const f=currentItems().find(f=>f.id===id);
  const record=localRecord(directoryDistrictById.get(f.parentDistrictId),f);
  return{
   county:state.county,fill:document.querySelector('#regions path[data-region="'+id+'"]')?.getAttribute('fill'),
   winner:record.leaderId,countyWinner:state.predictions['mayor:63000']?.winners||[],
   legend:document.querySelector('#legend')?.textContent||'',
   rows:exportPredictionWinnerRows().map(r=>({district:r.district,name:r.name,local:r.local}))
  };
 },townId);
 assert.equal(saved.county,'');assert.ok(saved.winner);
 assert.notEqual(saved.fill,'#edf1e9','National map must immediately show the saved town result');
 assert.ok(saved.countyWinner.includes(countyWinner));
 assert.ok(saved.rows.some(r=>r.local&&r.district.includes('台北市')&&r.name==='蒋万安'));
 assert.match(saved.legend,/乡镇市区/);
 const svg=await exportSvg(page);
 assert.match(svg,/蒋万安/);
 await page.locator('#county').selectOption({label:'高雄市'});
 assert.equal(await page.evaluate(()=>localPredictionActive()),true);
 assert.ok(await page.locator('#regions path[data-region]').count()>20);
 await page.locator('#county').selectOption('');
 assert.equal(await page.evaluate(()=>localPredictionActive()),true);
 assert.equal(await page.locator('#regions path[data-region="'+townId+'"]').getAttribute('fill'),saved.fill);
 await page.locator('#predictionScale').selectOption('district');
 assert.equal(await page.evaluate(()=>state.level),'counties');
 assert.ok(await page.locator('#regions path[data-region]').evaluateAll(els=>els.some(e=>e.getAttribute('fill')!=='#edf1e9')),'County-level predictions remain independent');
});
test('Canvas map return controls preserve the selected layer and fills',async t=>{
 const page=await pageFor(t,{width:1440,height:950},false),back=page.locator('#returnTaiwanMap'),parent=page.locator('#returnParentMap');
 await page.locator('#categoryFuture').click();
 for(const [button,level] of [['countyLevel','counties'],['townLevel','towns'],['councilLevel','council'],['legislativeLevel','legislative'],['villageLevel','villages']]){
  await page.locator('#'+button).click();assert.equal(await page.evaluate(()=>state.level),level);
  assert.equal(await back.isVisible(),false);assert.equal(await parent.isVisible(),false);
  await page.locator('#county').selectOption('台北市');
  await page.waitForFunction(()=>state.county==='台北市'&&document.querySelector('#regions path[data-region]'));
  assert.equal(await back.isVisible(),true);assert.equal(await parent.isVisible(),true);
  const before=await page.evaluate(()=>JSON.stringify(state.fills));
  await parent.click();assert.equal(await page.evaluate(()=>state.level),level);assert.equal(await page.locator('#county').inputValue(),'');
  await page.locator('#county').selectOption('台北市');
  await back.click();assert.equal(await page.evaluate(()=>state.level),level);assert.equal(await page.locator('#county').inputValue(),'');
  assert.equal(await page.evaluate(()=>JSON.stringify(state.fills)),before);
 }
 await page.locator('#county').selectOption('台北市');
 await page.waitForFunction(()=>data.currentVillageMetadata?.count===7780&&document.querySelectorAll('#regions path[data-region]').length>100);
 const town=await page.locator('#villageTown option').nth(1).getAttribute('value');await page.locator('#villageTown').selectOption(town);
 const id=await page.locator('#regions path[data-region]').first().getAttribute('data-region');await page.locator('#regions path[data-region="'+id+'"]').dispatchEvent('click');
 const saved=await page.evaluate(id=>state.fills.villages[id],id);assert.ok(saved);
 await parent.click();assert.deepEqual(await page.evaluate(()=>[state.level,state.county,state.villageTown]),['villages','台北市','']);
 await page.locator('#villageTown').selectOption(town);await back.click();assert.deepEqual(await page.evaluate(()=>[state.level,state.county,state.villageTown]),['villages','','']);
 assert.equal(await page.evaluate(id=>state.fills.villages[id],id),saved);
});

test('Published-site update time uses the served HTML Last-Modified time to minute precision',async t=>{
 const context=await browser.newContext();t.after(()=>context.close());
 const page=await context.newPage();let requests=0;
 await page.route('**/index.html',route=>{
  if(route.request().method()!=='HEAD')return route.continue();
  requests++;return route.fulfill({status:200,headers:{'Last-Modified':'Sun, 01 Nov 2026 09:17:33 GMT'}});
 });
 await page.goto(base);
 await page.waitForFunction(()=>document.querySelector('#siteUpdatedAt')?.dataset.source==='site-header');
 const stamp=page.locator('#siteUpdatedAt');
 assert.equal(requests,1);
 assert.equal(await stamp.textContent(),'更新时间：2026年11月1日 17:17（北京时间， GMT + 8）');
 assert.equal(await stamp.getAttribute('datetime'),'2026-11-01T09:17:33.000Z');
 assert.match(await stamp.getAttribute('title'),/已发布页面的文件修改时间/);
});
test('Independent-candidate emblem is bundled for sidebar, legend and standalone SVG',async t=>{
 const page=await pageFor(t);
 const shared=await page.evaluate(()=>({gray:PARTY_LOGOS.gray,primary:logoFor({id:'gray',name:'无党籍'}),traditional:logoFor({id:'custom',name:'無黨籍'})}));
 assert.ok(shared.gray.startsWith('data:image/png;base64,'));
 assert.equal(shared.primary,shared.gray);
 assert.equal(shared.traditional,shared.gray);
 await page.locator('#categoryFuture').click();
 const logo=page.locator('.palette-manage-row[data-party="gray"] img.party-logo');
 assert.equal(await logo.count(),1);
 assert.ok((await logo.getAttribute('src')).startsWith('data:image/png;base64,'));
 await page.locator('.palette-manage-row[data-party="gray"] button.party-brush').click();
 // The small SVG coastline is not reliably pointer-hittable at default zoom;
 // dispatch the existing click handler instead of changing map geometry.
 await page.locator('#regions path[data-region]').first().dispatchEvent('click');
 const emblem=page.locator('#legend [data-party-logo="gray"]');
 assert.equal(await emblem.count(),1);
 const svg=await exportSvg(page);
 assert.match(svg,/data-party-logo="gray"/);
 assert.ok(svg.includes('data:image/png;base64,'));
});
test('Recording votes retains chosen winners and exports a complete vote table',async t=>{
 const page=await pageFor(t);await selectMayor(page);
 const selected=await page.evaluate(()=>{const d=predictionDistricts()[0],r=predictionRecord(d);return {id:d.id,winners:[...r.winners],names:r.winners.map(id=>candidateDisplayName(candidateById.get(id)))}});assert.deepEqual(selected.names,['蒋万安']);
 await enterRates(page);
 const svg=await exportSvg(page);assert.doesNotMatch(svg,/预测得票候选人|2022 实际选举结果/);assert.match(svg,/预测得票率/);assert.match(svg,/data-export-party-logo/);
 assert.equal((svg.match(/data-export-winner-entry=/g)||[]).length,6);assert.equal((svg.match(/data-export-winner-row=/g)||[]).length,6);
 await page.locator('#predictionDisplay').selectOption('composition');assert.match(await page.locator('#predictionCoverage').innerText(),/1\/1 区/);assert.deepEqual(await page.evaluate(id=>state.predictions[id]?.winners,selected.id),selected.winners);
 assert.match(await page.locator('#legend').textContent(),/中国国民党（1席）/);
 await page.reload();await page.locator('#regions path').first().waitFor();
 assert.equal(await page.locator('#categoryFuture').getAttribute('aria-selected'),'true','reload opens the public canvas');
 assert.equal(await page.locator('#predictionCoverage').isVisible(),false,'legacy forecast controls remain hidden');
 assert.deepEqual(await page.evaluate(id=>state.predictions[id]?.winners,selected.id),selected.winners);
});
test('Unified forecast selectors and exclusive metric columns work in district and township dialogs',async t=>{
 const page=await pageFor(t);
 for(const office of ['mayor','council','township']){
  await page.locator('#predictionOffice').selectOption(office);
  if(office==='council'){assert.deepEqual(await page.locator('#predictionDisplay option').allTextContents(),['预测胜负']);continue}
  assert.deepEqual(await page.locator('#predictionDisplay option').allTextContents(),['预测胜负','预测得票']);
  await page.locator('#predictionDisplay').selectOption('topVote');
  assert.equal(await page.locator('#predictionCandidateScope').isVisible(),true);
  assert.deepEqual(await page.locator('#predictionCandidateScope option').allTextContents(),['所有候选人','指定候选人']);
  await page.locator('#predictionCandidateScope').selectOption('candidateVote');
  assert.equal(await page.locator('#localCandidate').isVisible(),true);
  await page.locator('#predictionCandidateScope').selectOption('topVote');
 }
 await page.locator('#predictionOffice').selectOption('mayor');
 await page.locator('#county').selectOption({label:'台北市'});
 await page.locator('#predictionDisplay').selectOption('topVote');
 await page.locator('#editPrediction').click();
 assert.equal(await page.locator('#predictionVoteMetric').isVisible(),true);
 await page.locator('#predictionVoteMetric').selectOption('votes');
 assert.equal(await page.getByRole('spinbutton',{name:'蒋万安预测得票数',exact:true}).isVisible(),true);
 assert.equal(await page.getByRole('spinbutton',{name:'蒋万安预测得票率',exact:true}).isVisible(),false);
 await page.getByRole('spinbutton',{name:'蒋万安预测得票数',exact:true}).fill('100');
 await page.locator('#predictionVoteMetric').selectOption('share');
 assert.equal(await page.getByRole('spinbutton',{name:'蒋万安预测得票数',exact:true}).isVisible(),false);
 assert.equal(await page.getByRole('spinbutton',{name:'蒋万安预测得票率',exact:true}).isVisible(),true);
 await page.getByRole('spinbutton',{name:'蒋万安预测得票率',exact:true}).fill('48');
 await page.locator('#savePrediction').click();
 const saved=await page.evaluate(()=>Object.values(state.predictions[state.predictionRegion]?.estimates||{}));
 assert.ok(saved.some(item=>item.share===48&&item.votes===null));
 assert.ok(saved.every(item=>item.votes===null));
 await page.locator('#predictionScale').selectOption('overlay');
 await page.locator('#county').selectOption({label:'台北市'});
 await page.locator('#predictionDisplay').selectOption('topVote');
 await page.locator('#editPrediction').click();
 assert.equal(await page.locator('#localVoteMetric').isVisible(),true);
 await page.locator('#localVoteMetric').selectOption('votes');
 assert.equal(await page.locator('#localRows input[aria-label$="预测得票数"]').first().isVisible(),true);
 assert.equal(await page.locator('#localRows input[aria-label$="预测得票率"]').first().isVisible(),false);
 await page.locator('#localVoteMetric').selectOption('share');
 assert.equal(await page.locator('#localRows input[aria-label$="预测得票数"]').first().isVisible(),false);
 assert.equal(await page.locator('#localRows input[aria-label$="预测得票率"]').first().isVisible(),true);
 await page.locator('#cancelLocal').click();
});

test('Specified candidate export contains only the chosen candidate and entered vote rate',async t=>{
 const page=await pageFor(t);
 await page.locator('#county').selectOption({label:'台北市'});
 await page.locator('#predictionDisplay').selectOption('topVote');
 await page.locator('#editPrediction').click();
 await page.getByRole('spinbutton',{name:'蒋万安预测得票率',exact:true}).fill('56');
 await page.locator('#savePrediction').click();
 await page.locator('#predictionCandidateScope').selectOption('candidateVote');
 const selectedId=await page.locator('#localCandidate option').evaluateAll(options=>options.find(option=>option.textContent.includes('沈伯洋'))?.value);
 assert.ok(selectedId,'Chosen candidate appears in picker');
 await page.locator('#localCandidate').selectOption(selectedId);
 await page.locator('#editPrediction').click();
 assert.equal(await page.getByRole('spinbutton',{name:'蒋万安预测得票率',exact:true}).isVisible(),false);
 await page.getByRole('spinbutton',{name:'沈伯洋预测得票率',exact:true}).fill('40');
 await page.locator('#savePrediction').click();
 assert.equal(await page.evaluate(()=>Object.values(state.predictions[state.predictionRegion]?.estimates||{}).filter(r=>r.share===56).length),1,
  'Editing one candidate keeps another candidate prediction');
 const ownRows=await page.evaluate(()=>exportPredictionWinnerRows().map(r=>({name:r.name,votes:r.votes,share:r.share,specified:r.specified})));
 assert.deepEqual(ownRows,[{name:'沈伯洋',votes:'—',share:'40%',specified:true}]);
 const svg=await exportSvg(page);
 const info=await page.evaluate(source=>{
  const doc=new DOMParser().parseFromString(source,'image/svg+xml');
  const table=doc.querySelector('[data-export-winner-table]');
  return {title:!!doc.querySelector('[data-export-title]'),text:table?.textContent||'',rowCount:table?.querySelectorAll('[data-export-winner-row]').length};
 },svg);
 assert.equal(info.title,true);
 assert.equal(info.rowCount,1);
 assert.match(info.text,/沈伯洋/);
 assert.match(info.text,/40%/);
 assert.match(info.text,/预测得票率/);
 assert.doesNotMatch(info.text,/蒋万安|56%|预测得票数|标记/);
});

test('Export candidate columns flow independently with name-adjacent incumbency and party logos',async t=>{
 const page=await pageFor(t);
 const result=await page.evaluate(()=>{
  const logo=logoFor({id:'blue',name:'中国国民党'});
  const rows=Array.from({length:22},(_,i)=>({
   district:i?'县市'+i:'台北市',number:String(i+1),
   name:i?'测试候选人'+i:'测试候选人',gender:i%2?'女':'男',
   party:i%3?'民主进步党':'中国国民党',
   color:i%3?'#1B9431':'#000099',logo,incumbent:i%4===0?'现任':''
  }));
  const layout=exportPredictionTableLayout(rows),root=svgEl('g');
  appendExportPredictionTable(root,rows,20);
  const card=root.querySelector('[data-export-winner-table]');
  const physicalRows=[...card.querySelectorAll('[data-export-winner-row]')];
  const entries=[...card.querySelectorAll('[data-export-winner-entry]')];
  const names=[...card.querySelectorAll('[data-export-field="name"]')];
  const incumbents=[...card.querySelectorAll('[data-export-incumbent]')];
  const headers=[...card.querySelectorAll('[data-export-winner-header]')].map(el=>el.textContent);
  const numeric=exportPredictionTableLayout([{...rows[0],estimated:true,votes:'12345',share:'45%',status:'预测当选'}]);
  const oddRows=exportPredictionTableLayout(rows.slice(0,21));
  const oddRoot=svgEl('g');appendExportPredictionTable(oddRoot,rows.slice(0,21),20);
  const firstItem=entries[0],badge=firstItem.querySelector('[data-export-incumbent]');
  const firstName=firstItem.querySelector('[data-export-field="name"]');
  const secondItem=entries[1];
  return{
   variant:card.dataset.exportTableStyle,columns:layout.columns,
   rows:physicalRows.length,expectedRows:layout.columnEntries.flat().length,entries:entries.length,
   pairCounts:physicalRows.map(r=>r.querySelectorAll('[data-export-winner-entry]').length),
   logos:card.querySelectorAll('[data-export-party-logo]').length,
   incumbents:incumbents.length,headers,firstName:firstName?.textContent,
   inlineBadge:badge?Number(badge.getAttribute('x'))>Number(firstName.getAttribute('x')):false,
   secondSlot:secondItem?.dataset.exportSlot,fonts:names.map(el=>Number(el.getAttribute('font-size'))),
   width:layout.width,tableHeight:layout.height,
   oddEntries:oddRows.columnEntries.flat().length,
   oddLastEntries:oddRoot.querySelectorAll('[data-export-winner-row]:last-of-type [data-export-winner-entry]').length,
   estimatedStillLegacy:!numeric.polished
  };
 });
 assert.equal(result.variant,'two-up');assert.equal(result.columns,2);
 assert.equal(result.rows,result.expectedRows);assert.equal(result.entries,22);
 assert.equal(result.pairCounts.reduce((sum,count)=>sum+count,0),22);
 assert.ok(result.pairCounts.every(n=>n===1),'rows are independent within each column');
 assert.equal(result.logos,22);assert.equal(result.incumbents,6);
 assert.deepEqual(result.headers,['选区','姓名','政党','选区','姓名','政党']);
 assert.equal(result.firstName,'测试候选人');assert.equal(result.inlineBadge,true);
 assert.equal(result.secondSlot,'0');assert.ok(result.fonts.every(n=>n>=15));
 assert.ok(result.width>=1000&&result.width<1120,'compact table uses less width than the previous layout');assert.ok(result.tableHeight<800,'compact rows reduce total height');
 assert.equal(result.oddEntries,21);
 assert.equal(result.oddLastEntries,1);
 assert.equal(result.estimatedStillLegacy,false);
});
test('2026 and 2022 district searches and CSV downloads survive mode switching',async t=>{
 const page=await pageFor(t);await page.locator('#predictionOffice').selectOption('council');await page.locator('#county').selectOption({label:'台北市'});
 await page.waitForFunction(()=>document.querySelectorAll('#regions path[data-region]').length===8);
 await page.locator('#districtTableSearch').fill('北投');assert.equal(await page.locator('#districtTableGroups tbody tr').count(),1);
 assert.equal(ElectionCore.csv(await download(page,'#downloadDistrictTable')).length,2);
 await openHistory2022Fixture(page);await page.locator('#historyOffice').selectOption('council');await page.locator('#historyCounty').selectOption({label:'台北市'});await page.locator('#districtTableSearch').fill('');
 await page.waitForFunction(()=>document.querySelector('#historySummary').textContent.includes('61席'));
 const colors=await page.locator('#regions path[data-region]').evaluateAll(elements=>elements.map(e=>e.getAttribute('fill')));assert.equal(colors.length,8);assert.ok(colors.every(color=>color==='#f0f3ed'));assert.equal(await page.locator('[data-seat-status="elected"]').count(),61);
 const csv=await download(page,'#downloadDistrictTable');assert.equal(ElectionCore.csv(csv).length,9);assert.ok(!csv.includes('\\r\\n'));
 await page.locator('#categoryFuture').click();await page.locator('#districtTableSearch').fill('');assert.match(await page.locator('#districtReferenceTitle').textContent(),/台北市议员/);
 assert.equal(ElectionCore.csv(await download(page,'#downloadDistrictTable')).length,9);
});
test('Historical detail insets use the same party colors as their main map',async t=>{
 const page=await pageFor(t);await openHistory2022Fixture(page);await page.waitForFunction(()=>document.querySelector('#historySummary').textContent.includes('22席'));
 const svg=await exportSvg(page);
 const colors=await page.evaluate(source=>{const doc=new DOMParser().parseFromString(source,'image/svg+xml');appendExportDetailInsets(doc.documentElement,currentItems(),['10017','63000','10018'],0,1120);return['基隆市','台北市','新竹市'].map((county,i)=>({main:doc.querySelector('[data-region="'+['10017','63000','10018'][i]+'"]')?.getAttribute('fill'),detail:doc.querySelector('[data-export-detail-map="'+county+'"] path')?.getAttribute('fill')}))},svg);
 assert.ok(colors.every(row=>row.main&&row.main===row.detail&&row.detail!=='#edf1e9'));
});
test('Compact export and preview are available at mobile width',async t=>{
 const page=await pageFor(t,{width:390,height:844});await openExportPreview(page);
 assert.equal(await page.locator('#exportLayout').count(),0);assert.equal(await page.locator('#previewLayout').count(),0);await page.waitForFunction(()=>document.querySelector('#exportPreviewStatus').textContent.includes('像素'));
 assert.equal(await page.locator('#exportPreviewImage').isVisible(),true);await page.locator('#closeExportPreview').click();
 await page.evaluate(()=>{state.exportSettings.layout='complete'});
 const svg=await exportSvg(page);assert.ok(!svg.includes('data-export-detail-maps'));assert.ok(!svg.includes('data-map-number-key='),'All-county exports must not include an administrative index');
});
test('CSV import previews changes and blank cells retain earlier choices',async t=>{
 const page=await pageFor(t);await selectMayor(page);await page.locator('#saved').click();
 const plan=page.locator('#planDialog');
 const csv=await download(page,'#planDialog button:has-text("下载预测名单模板")');
 await plan.getByRole('button',{name:'关闭',exact:true}).click();
 const rows=ElectionCore.csv(csv);rows[1][14]='1';
 const encoded='\uFEFF'+rows.map(row=>row.map(cell=>'"'+String(cell).replace(/"/g,'""')+'"').join(',')).join('\r\n');
 await page.locator('#predictionCsvFile').setInputFiles({name:'test.csv',mimeType:'text/csv',buffer:Buffer.from(encoded)});
 await page.locator('#predictionImportPreview').waitFor({state:'visible'});assert.match(await page.locator('#predictionImportSummary').textContent(),/移除 0 项/);
 await page.locator('#confirmPredictionImport').click();assert.match(await page.locator('#predictionCoverage').textContent(),/已选当选人 1\/1/);
});
test('Township leaders remain stored after numeric entry',async t=>{
 const page=await pageFor(t);await page.locator('#county').selectOption({label:'台北市'});await page.locator('#predictionScale').selectOption('overlay');
 await page.locator('#editPrediction').click();await page.getByRole('radio',{name:'预测蒋万安胜出',exact:true}).check();await page.locator('#saveLocal').click();
 await page.locator('#predictionDisplay').selectOption('topVote');await page.locator('#editPrediction').click();await page.getByRole('spinbutton',{name:'蒋万安预测得票率',exact:true}).fill('56');await page.locator('#saveLocal').click();
 await page.locator('#predictionDisplay').selectOption('composition');assert.match(await page.locator('#regions path[data-region]').first().getAttribute('aria-label'),/蒋万安/);
});

test('History browsing cannot undo or overwrite the saved future scenario',async t=>{
 const page=await pageFor(t);await selectMayor(page);await openHistory2022Fixture(page);await page.waitForFunction(()=>document.querySelector('#historySummary').textContent.includes('22席'));
 assert.equal(await page.locator('#undo').isDisabled(),true);assert.equal(await page.locator('#redo').isDisabled(),true);
 const before=await page.evaluate(()=>state.predictions['mayor:63000'].winners);
 assert.equal(before.length,1);
 assert.equal(await page.locator('#saved').isVisible(),false,'history is read-only and has no backup button');
 await page.locator('#categoryFuture').click();
 await page.locator('#saved').click();
 const json=JSON.parse(await download(page,'#saveProject'));
 assert.deepEqual(json.predictions['mayor:63000'].winners,before);
});

const counties=['台北市','新北市','桃园市','台中市','台南市','高雄市','基隆市','宜兰县','新竹县','新竹市','苗栗县','彰化县','南投县','云林县','嘉义县','嘉义市','屏东县','花莲县','台东县','澎湖县','金门县','连江县'];
async function missingLabels(page,selector='#regions [data-region]'){
 return page.evaluate(selector=>{const ids=new Set([...document.querySelectorAll('#labels [data-label]')].map(e=>e.dataset.label));return[...document.querySelectorAll(selector)].filter(p=>!ids.has(p.dataset.region)).map(e=>e.getAttribute('aria-label'))},selector);
}
test('Every council and regional legislative district is labelled in all 22 county views',async t=>{
 const page=await pageFor(t);await page.locator('#predictionOffice').selectOption('council');
 await page.locator('#county').selectOption({label:'台北市'});await page.waitForFunction(()=>document.querySelectorAll('#regions [data-region]').length===8);
 for(const county of counties){await page.locator('#county').selectOption({value:county});assert.deepEqual(await missingLabels(page),[],county+' council')}
 await page.locator('#categoryFuture').click();await page.locator('#legislativeLevel').click();
 await page.waitForFunction(()=>document.querySelector('#regions [data-region][data-electorate="regional"]'));
 for(const county of counties){await page.locator('#county').selectOption({value:county});assert.deepEqual(await missingLabels(page,'#regions [data-region][data-electorate="regional"]'),[],county+' legislative')}
});
async function assertAdministrativeKey(page){
 const r=await page.evaluate(()=>{
  const items=currentItems(),labels=[...document.querySelectorAll('#labels text[data-label]')];
  const rows=[...document.querySelectorAll('#mapNumberKeyRows tr')].map(tr=>({id:tr.dataset.region,number:tr.querySelector('th').textContent,name:tr.querySelector('td').textContent,unplaced:tr.dataset.unplacedLabel==='true',action:!!tr.querySelector('button')}));
  const bad=[];
  for(const el of labels){
   const f=items.find(f=>String(f.id)===el.dataset.label);if(!f)continue;
   if(el.dataset.numberKey){
    const row=rows.find(row=>row.number===el.dataset.numberKey);
    if(!row||!row.name.includes(window.XinhuaWording.normalize(f.name)))bad.push(f.name+' missing from key');
   }else if(el.textContent!==window.XinhuaWording.normalize(f.name))bad.push(f.name+' wrong name');
  }
  const key=document.querySelector('#mapNumberKey'),canvas=document.querySelector('#canvas');
   const k=key.getBoundingClientRect(),m=canvas.getBoundingClientRect();
   const overlap=(a,b)=>a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1;
   const obstacles=[...document.querySelectorAll('#labels [data-label],#mapFurniture [data-decoration],#legend > rect')];
   const blocked=!key.hidden&&obstacles.some(el=>overlap(k,el.getBoundingClientRect()));
   const labelIds=new Set(labels.map(el=>el.dataset.label)),omitted=rows.filter(row=>row.unplaced);
   for(const row of omitted){if(row.number!=='—'||labelIds.has(row.id)||!row.action||!items.some(f=>String(f.id)===row.id))bad.push('Invalid unplaced index entry: '+row.id)}
   const covered=new Set([...labelIds,...omitted.map(row=>row.id)]);
   for(const f of items)if(!covered.has(String(f.id)))bad.push('Missing map or index label: '+f.id);
   return{total:items.length,labelled:labels.length,numbers:labels.filter(el=>el.dataset.numberKey).length,omitted:omitted.length,covered:covered.size,
    rows:rows.length,bad,inside:key.hidden||(key.parentElement.id==='mapWithKey'&&k.top>=m.bottom-1&&k.left>=m.left-1&&k.right<=m.right+1),
    unblocked:!blocked};
  });
  assert.equal(r.covered,r.total);assert.deepEqual(r.bad,[]);assert.equal(r.rows,r.numbers+r.omitted);
  assert.ok(r.inside,'index must remain in normal flow below the map without covering geography');
  assert.ok(r.unblocked,'index must avoid all labels, legend and map furniture');
  return r;
}
test('Dense administrative names use a separate index without covering labels or furniture',async t=>{
 const page=await pageFor(t);await page.locator('#county').selectOption({label:'高雄市'});
 await page.locator('#predictionScale').selectOption('overlay');
 const r=await assertAdministrativeKey(page);assert.equal(r.total,38);assert.ok(r.numbers>0);
 const svg=await exportSvg(page);
 const exported=await page.evaluate(source=>{
  const doc=new DOMParser().parseFromString(source,'image/svg+xml');
  const normalize=value=>window.XinhuaWording.normalize(value||'').replace(/\s+/g,'');
  const labels=[...doc.querySelectorAll('text[data-label]')],numbered=labels.filter(el=>el.dataset.numberKey);
  const key=doc.querySelector('[data-map-number-key]');
  const keyTexts=[...key?.querySelectorAll('text')||[]].slice(1);
  const rows=new Map();
  for(let i=0;i<keyTexts.length;i+=2)rows.set(keyTexts[i].textContent,keyTexts[i+1]?.textContent);
  const coverage=[...doc.querySelectorAll('[data-export-label-coverage] text')].slice(1).map(el=>normalize(el.textContent));
  const items=currentItems(),bad=[];
  for(const f of items){
   const label=labels.find(el=>el.dataset.label===String(f.id)),name=normalize(f.name);
   if(label?.dataset.numberKey){
    if(!normalize(rows.get(label.dataset.numberKey)).includes(name))bad.push(f.name+' missing from export key');
   }else if(label){
    if(normalize(label.textContent)!==name)bad.push(f.name+' wrong export name');
   }else if(!coverage.some(value=>value.includes(name)))bad.push(f.name+' missing from export coverage');
  }
  return{key:doc.querySelectorAll('[data-map-number-key]').length,numbers:numbered.length,rows:rows.size,
   below:!!doc.querySelector('[data-export-legend-below-key]'),text:key?.textContent,bad,total:items.length};
 },svg);
 // Export typography and geometry are laid out at the final output scale, independently of the screen.
 // Require complete naming and one-to-one number/key coverage, not identical fallback counts.
 assert.equal(exported.key,1);assert.ok(exported.numbers>0);assert.equal(exported.numbers,exported.rows);
 assert.equal(exported.total,r.total);assert.deepEqual(exported.bad,[]);assert.equal(exported.below,true);
 assert.ok(exported.text.includes('行政区索引'));
});

test('Administrative index fits the responsive map layout with legible text',async t=>{
 const page=await pageFor(t);
 for(const width of [1280,390]){
  await page.setViewportSize({width,height:850});
  await page.locator('#county').selectOption({value:'高雄市'});
  await page.locator('#predictionScale').selectOption('overlay');
  const result=await page.evaluate(()=>{
   const panel=document.querySelector('#mapNumberKey'),box=panel.getBoundingClientRect();
   const svg=document.querySelector('#map'),spec=sceneSpec();
   const baseScale=Math.min(svg.getBoundingClientRect().width/spec.width,svg.getBoundingClientRect().height/spec.height);
   const source=Number(panel.dataset.referenceFont)||spec.font;
   const indexFont=parseFloat(getComputedStyle(document.querySelector('#mapNumberKeyRows button')).fontSize);
   const expected=Math.max(7.5,Math.min(11,source*baseScale));
   const legend=document.querySelector('#legend>rect')?.getBoundingClientRect();
   const north=document.querySelector('#mapFurniture [data-decoration="north-arrow"]')?.getBoundingClientRect();
   const overlap=(a,b)=>!!b&&a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1;
   return {width:box.width,height:box.height,indexFont,container:document.querySelector('#mapWithKey').getBoundingClientRect().width,scroll:document.querySelector('#mapNumberKey .map-number-key-scroll').clientHeight,legendOverlap:overlap(box,legend),northOverlap:overlap(box,north)};
  });
  assert.ok(result.width<=result.container+1,'index stays within map layout');
  assert.ok(result.width>=60,result.width+'px: index must remain usable');
  assert.ok(result.scroll<=360,'long reference list scrolls independently');
  assert.ok(result.indexFont>=10&&result.indexFont<=16,'index uses readable real HTML text');
  assert.equal(result.legendOverlap,false,'keep legend clear');
  assert.equal(result.northOverlap,false,'keep north arrow clear');
 }
});

test('Boundary trees retain identical paths and historical references retain expanded groups',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await page.locator('#categoryFuture').click();await page.locator('#councilLevel').click();await page.locator('#county').selectOption('台北市');
 await page.waitForFunction(()=>document.querySelector('#districtBorders path')&&document.querySelector('#townBorders path')&&document.querySelector('#mapLoadingStatus').hidden);
 const result=await page.evaluate(()=>{
  const roots=['borders','districtBorders','townBorders'].map(id=>document.getElementById(id));
  const before=roots.map(r=>[...r.querySelectorAll('path')]),geometry=before.map(ps=>ps.map(p=>p.getAttribute('d')));
  render();
  return {count:before.flat().length,unchanged:roots.every((r,i)=>[...r.querySelectorAll('path')].every((p,j)=>p===before[i][j]&&p.getAttribute('d')===geometry[i][j])&&r.querySelectorAll('path').length===before[i].length)};
 });
 assert.ok(result.count>0);assert.equal(result.unchanged,true);
 await openHistory2022Fixture(page);await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022&&document.querySelector('#historyLoadStatus').hidden);
 await page.locator('#historyOffice').selectOption('council');await page.waitForFunction(()=>History2022View.office()==='council'&&document.querySelector('#historyLoadStatus').hidden);
 await page.locator('#historyCounty').selectOption('');
 await page.waitForFunction(()=>document.querySelectorAll('#districtTableGroups details[data-reference-county]').length>1);
 const reference=await page.evaluate(()=>{
  const groups=document.querySelectorAll('#districtTableGroups details[data-reference-county]'),group=groups[1];
  group.open=true;render();
  return {same:document.querySelectorAll('#districtTableGroups details[data-reference-county]')[1]===group,open:group.open};
 });
 assert.deepEqual(reference,{same:true,open:true});
});

test('Map paths keep their identity and update predicted fill in the same scope',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await page.locator('#county').selectOption('台北市');
 const result=await page.evaluate(()=>{
  const path=document.querySelector('#regions path[data-region]'),d=predictionDistrictFor(currentItems()[0]),c=directoryCandidates(d)[0];
  const geometry=path.getAttribute('d'),before=path.getAttribute('fill');
  path.focus({preventScroll:true});
  state.predictions[d.id]={winners:[c.id],estimates:{},method:'manual'};
  render();
  const next=document.querySelector('#regions path[data-region]');
  window.__previousMapPath=next;
  return {same:next===path,geometry:next.getAttribute('d')===geometry,changed:next.getAttribute('fill')!==before,focus:document.activeElement===next,expected:next.getAttribute('fill')===predictionParty(c.party).color};
 });
 assert.deepEqual(result,{same:true,geometry:true,changed:true,focus:true,expected:true});
 await page.locator('#county').selectOption('高雄市');
 assert.equal(await page.evaluate(()=>!window.__previousMapPath.isConnected),true);
});

test('Map camera survives same-scope redraw and full export but resets on navigation or Fit',async t=>{
 const page=await pageFor(t,{width:1440,height:950},false);
 await page.locator('#county').selectOption('台北市');
 const initial=await page.locator('#map').getAttribute('viewBox');
 await page.locator('#zoomIn').click();
 await page.waitForFunction(old=>document.querySelector('#map').getAttribute('viewBox')!==old,initial);
 const result=await page.evaluate(()=>{
  view={...view,x:view.x+12,y:view.y+8};flushView();
  const before=document.querySelector('#map').getAttribute('viewBox'),option=document.querySelector('#county option');
  render();const after=document.querySelector('#map').getAttribute('viewBox');
  const sameOption=option===document.querySelector('#county option');
  const source=preparedExportSvg();
  return {before,after,afterExport:document.querySelector('#map').getAttribute('viewBox'),sameOption,exported:source.includes('<svg')};
 });
 assert.equal(result.after,result.before);assert.equal(result.afterExport,result.before);assert.equal(result.sameOption,true);assert.equal(result.exported,true);
 await page.locator('#fit').click();assert.equal(await page.locator('#map').getAttribute('viewBox'),initial);
 await page.locator('#zoomIn').click();await page.waitForFunction(old=>document.querySelector('#map').getAttribute('viewBox')!==old,initial);
 await page.locator('#county').selectOption('高雄市');
 assert.equal(await page.evaluate(()=>JSON.stringify(view)===JSON.stringify(baseView)),true);
});

test('Administrative index stays fixed in normal flow during map zoom and pan',async t=>{
 const page=await pageFor(t);await page.locator('#county').selectOption({value:'高雄市'});
 await page.locator('#predictionScale').selectOption('overlay');
 const measure=()=>page.evaluate(()=>{
  const el=document.querySelector('#mapNumberKey'),rect=el.getBoundingClientRect();
  const svg=document.querySelector('#map'),box=svg.getBoundingClientRect();
  return{left:rect.left,top:rect.top,width:rect.width,height:rect.height,
   view:{...view},svg:{width:box.width,height:box.height},
   style:getComputedStyle(el).transform};
 });
 const initial=await measure();
 assert.ok(initial.width>60,'reference index is readable');assert.equal(initial.style,'none');
 await page.locator('#zoomIn').click();await page.waitForFunction(w=>view.w<w,initial.view.w);
 const enlarged=await measure();assert.ok(enlarged.view.w<initial.view.w);
 for(const k of ['left','top','width','height'])assert.ok(Math.abs(enlarged[k]-initial[k])<2,'zoom preserves index '+k);
 await page.evaluate(()=>{view.x+=35;view.y+=50;flushView()});
 const shifted=await measure();assert.notEqual(shifted.view.x,enlarged.view.x);
 for(const k of ['left','top','width','height'])assert.ok(Math.abs(shifted[k]-initial[k])<2,'pan preserves index '+k);
 await page.locator('#fit').click();await page.waitForFunction(w=>Math.abs(view.w-w)<.01,initial.view.w);
 const restored=await measure();assert.equal(restored.style,'none');
 for(const k of ['left','top','width','height'])assert.ok(Math.abs(restored[k]-initial[k])<2,'fit preserves index '+k);
 const svg=await exportSvg(page);
 const exported=await page.evaluate(source=>{
  const doc=new DOMParser().parseFromString(source,'image/svg+xml');
  return{key:doc.querySelectorAll('[data-map-number-key]').length,side:!!doc.querySelector('[data-export-legend-below-key]')};
 },svg);
 assert.equal(exported.key,1,'export keeps exactly one index in the separate sidebar');
 assert.equal(exported.side,true);
});
test('Export sidebar stays outside the map and result table fills the right margin',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('mayor');
 // Historical mayor maps and local result tables use the same export geometry.
 const data=await page.evaluate(()=>{
  const rows=Array.from({length:22},(_,i)=>({
   historical:true,estimated:true,elected:true,
   district:'示例选区'+(i+1),number:i+1,name:'测试候选人',
   party:'中国国民党',color:'#000099',gender:'男',incumbent:'',
   votes:'123,456',share:'56.78%',logo:null
  }));
  const layout=exportPredictionTableLayout(rows);
  const wide=expandExportWinnerLayout(layout,layout.width+240);
  const group=svgEl('svg',{xmlns:NS});
  appendExportPredictionTable(group,rows,0,wide);
  const rect=group.querySelector('[data-export-winner-table] > rect');
  const first=group.querySelector('[data-export-winner-entry]');
  const last=group.querySelectorAll('[data-export-winner-header]');
  return{initialWidth:layout.width,stretchedWidth:Number(rect.getAttribute('width')),
   columns:wide.columns,entries:group.querySelectorAll('[data-export-winner-entry]').length,
   lastColumnX:Number(last[last.length-1]?.getAttribute('x')),
   firstEntry:!!first};
 });
 assert.equal(data.stretchedWidth,data.initialWidth+240,'winner card uses the full available export width');
 assert.equal(data.entries,22);
 assert.ok(data.lastColumnX>data.initialWidth*.5,'header columns expand into the new width');
 await page.locator('#historyCounty').selectOption({value:'高雄市'});
 await page.locator('#historyScale').selectOption('town');
 const svg=await exportSvg(page);
 const shape=await page.evaluate(source=>{
  const doc=new DOMParser().parseFromString(source,'image/svg+xml');
  const root=doc.documentElement,key=doc.querySelector('[data-map-number-key] > rect'),map=doc.querySelector('svg[x][y][viewBox]');
  const legend=doc.querySelector('[data-export-legend-below-key]');
  const w=Number(root.getAttribute('width'));
  const start=Number(key?.getAttribute('x'));
  return{width:w,keyX:start,keyFont:Number(doc.querySelector('[data-map-number-key] text:nth-of-type(2)')?.getAttribute('font-size')||0),
   hasLegend:!!legend,keyInsideMapRight:start<Number(map?.getAttribute('x')||40)+Number(map?.getAttribute('width')||0),
   tailMargin:w-(start+Number(key?.getAttribute('width')||0))};
 },svg);
 assert.equal(shape.keyInsideMapRight,false,'index stays entirely outside the fitted map');
 assert.ok(shape.tailMargin>=30,'export retains a safe right margin');
 assert.ok(shape.keyFont>=16,'exported index uses readable vector text');
 assert.ok(shape.hasLegend,'legend remains aligned beneath index');
 const source=await page.evaluate(()=>{
  const original=History2022View.exportRows;
  try{
   History2022View.exportRows=()=>Array.from({length:22},(_,i)=>({
    historical:true,estimated:true,elected:true,
    district:'选区'+(i+1),number:i+1,name:'测试候选人',gender:'男',
    party:'中国国民党',color:'#000099',logo:null,incumbent:'',
    votes:'123,456',share:'56.78%'
   }));
   return preparedExportSvg();
  }finally{History2022View.exportRows=original}
 });
 const table=await page.evaluate(source=>{
  const doc=new DOMParser().parseFromString(source,'image/svg+xml');
  const box=doc.querySelector('[data-export-winner-table] > rect');
  return{imageRight:Number(doc.documentElement.getAttribute('width')),tableRight:Number(box.getAttribute('x'))+Number(box.getAttribute('width'))};
 },source);
 assert.ok(Math.abs(table.imageRight-table.tableRight-40)<2,'exported result card ends at the same 40px right margin');
});
test('Export index and legend descend to the scale-bar bottom',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('mayor');
 for(const scenario of ['all','county']){
  if(scenario==='county'){
   await page.locator('#historyCounty').selectOption({value:'高雄市'});
   await page.locator('#historyScale').selectOption('town');
  }
  const source=await exportSvg(page);
  if(scenario==='all'){assert.doesNotMatch(source,/data-map-number-key=|data-export-legend-below-key=/);continue}
  const geo=await page.evaluate(source=>{
   const doc=new DOMParser().parseFromString(source,'image/svg+xml');
   const map=doc.querySelector('svg[x][y][viewBox]');
   const f=Number(map.getAttribute('width'))/Number(map.getAttribute('viewBox').split(/\s+/)[2]);
   const y0=Number(map.getAttribute('y'));
   const bars=[...doc.querySelectorAll('[data-decoration="scale-bar"] > rect')].slice(1);
   const scaleBottom=y0+Math.max(...bars.map(el=>Number(el.getAttribute('y'))+Number(el.getAttribute('height'))))*f;
   const wrapper=doc.querySelector('[data-export-legend-below-key]');
   const match=wrapper?.getAttribute('transform').match(/^translate\(([-+.\deE]+),([-+.\deE]+)\) scale\(([-+.\deE]+)\)$/);
   const rect=wrapper?.querySelector(':scope > g > rect');
   const legendTop=Number(match?.[2])+Number(rect?.getAttribute('y'))*Number(match?.[3]);
   const legendBottom=legendTop+Number(rect?.getAttribute('height'))*Number(match?.[3]);
   const key=doc.querySelector('[data-map-number-key] > rect');
   const keyTop=Number(key?.getAttribute('y'));
   const keyBottom=keyTop+Number(key?.getAttribute('height'));
   return{scaleBottom,legendTop,legendBottom,keyTop,keyBottom,mapY:y0};
  },source);
  assert.ok(Number.isFinite(geo.legendBottom)&&Number.isFinite(geo.scaleBottom),scenario+' has export geometry');
  assert.ok(Math.abs(geo.legendBottom-geo.scaleBottom)<1.5,
   scenario+' legend foot aligns to scale bar '+JSON.stringify(geo));
  assert.ok(geo.keyTop>=geo.mapY+10,scenario+' index clears the heading');
  assert.ok(geo.keyBottom+14<=geo.legendTop,scenario+' index remains above legend');
 }
});
test('Town label hover highlights the matching polygon and restores its prediction fill',async t=>{
 const page=await pageFor(t);
 await page.locator('#county').selectOption({label:'高雄市'});
 await page.locator('#predictionScale').selectOption('overlay');
 const labels=page.locator('#labels text[data-label]');
 const candidate=await labels.evaluateAll(nodes=>nodes.find(e=>e.dataset.placement==='inside')?.dataset.label);
 assert.ok(candidate,'Need an inside town label to test pointer hover');
 const label=page.locator('#labels text[data-label="'+candidate+'"]');
 const polygon=page.locator('#regions path[data-region="'+candidate+'"]');
 const baseline=await polygon.evaluate(e=>getComputedStyle(e).fill);
 await label.hover({force:true});
 await page.waitForFunction(({id,baseline})=>{
  const el=[...document.querySelectorAll('#regions path[data-region]')].find(x=>x.dataset.region===id);
  return el&&el.classList.contains('label-region-highlighted')&&getComputedStyle(el).fill!==baseline;
 },{id:candidate,baseline},{timeout:1500});
 const during=await polygon.evaluate(e=>({fill:getComputedStyle(e).fill,className:e.classList.contains('label-region-highlighted')}));
 assert.equal(during.className,true);
 assert.notEqual(during.fill,baseline,'Hover must visibly change the corresponding map polygon');
 const others=await page.locator('#regions path[data-region]').evaluateAll(els=>els.filter(e=>e.classList.contains('label-region-highlighted')).map(e=>e.dataset.region));
 assert.deepEqual(others,[candidate],'Hover must highlight only the name’s town');
 const tooltipReuse=await polygon.evaluate(path=>{
  const tip=document.querySelector('#tooltip'),rect=path.getBoundingClientRect();
  const move=offset=>path.dispatchEvent(new PointerEvent('pointermove',{clientX:rect.left+rect.width/2+offset,clientY:rect.top+rect.height/2,bubbles:true}));
  move(0);const initial=tip.firstElementChild,initialText=tip.textContent;
  move(1);const reused=initial!==null&&initial===tip.firstElementChild&&initialText===tip.textContent;
  path.dispatchEvent(new PointerEvent('pointerleave'));return reused;
 });
 assert.equal(tooltipReuse,true,'Moving within the same region reuses tooltip content');
 await page.mouse.move(2,2);
 await page.waitForFunction(({id,baseline})=>{
  const el=[...document.querySelectorAll('#regions path[data-region]')].find(x=>x.dataset.region===id);
  return el&&!el.classList.contains('label-region-highlighted')&&getComputedStyle(el).fill===baseline;
 },{id:candidate,baseline},{timeout:1500});
 assert.equal(await polygon.evaluate(e=>getComputedStyle(e).fill),baseline,'Leaving restores the exact election fill');
 await label.focus();
 assert.equal(await polygon.evaluate(e=>e.classList.contains('label-region-highlighted')),true);
 await label.blur();
 assert.equal(await polygon.evaluate(e=>e.classList.contains('label-region-highlighted')),false);
 await page.locator('#predictionOffice').selectOption('township');
 await page.locator('#county').selectOption({label:'宜兰县'});
 const next=await page.locator('#labels text[data-label]').first().getAttribute('data-label');
 const townLabel=page.locator('#labels text[data-label="'+next+'"]');
 const townShape=page.locator('#regions path[data-region="'+next+'"]');
 const initial=await townShape.evaluate(e=>getComputedStyle(e).fill);
 await townLabel.hover({force:true});
 await page.waitForFunction(({id,initial})=>{
  const el=[...document.querySelectorAll('#regions path[data-region]')].find(x=>x.dataset.region===id);
  return el&&el.classList.contains('label-region-highlighted')&&getComputedStyle(el).fill!==initial;
 },{id:next,initial},{timeout:1500});
 assert.notEqual(await townShape.evaluate(e=>getComputedStyle(e).fill),initial);
 await page.mouse.move(2,2);
 await page.waitForFunction(({id,initial})=>{
  const el=[...document.querySelectorAll('#regions path[data-region]')].find(x=>x.dataset.region===id);
  return el&&!el.classList.contains('label-region-highlighted')&&getComputedStyle(el).fill===initial;
 },{id:next,initial},{timeout:1500});
 assert.equal(await townShape.evaluate(e=>getComputedStyle(e).fill),initial);
});

test('All 22 mayoral township views keep every name or its matching number',async t=>{
 const page=await pageFor(t);await page.locator('#predictionScale').selectOption('overlay');
 for(const county of counties){
  await page.locator('#county').selectOption({value:county});await assertAdministrativeKey(page);
 }
});
test('Township-chief maps use the same name-or-number rule in every eligible county',async t=>{
 const page=await pageFor(t);await page.locator('#predictionOffice').selectOption('township');
 const eligible=await page.locator('#county option').evaluateAll(opts=>opts.filter(o=>o.value).map(o=>o.value));
 for(const value of eligible){await page.locator('#county').selectOption(value);await assertAdministrativeKey(page)}
});
test('National council overview labels counties while county views retain all official district labels',async t=>{
 const page=await pageFor(t);await page.locator('#predictionOffice').selectOption('council');
 await page.waitForFunction(()=>document.querySelectorAll('#regions [data-region]').length===22);
 assert.equal(await page.locator('#insetFrames [data-electorate]').count(),0);
 const national=()=>page.locator('#labels text[data-label]').evaluateAll(els=>els.map(e=>({text:e.textContent,official:e.dataset.placement==='district-number'})));
 for(const q of await national()){assert.equal(q.official,false);assert.match(q.text,/(?:[县市]|金门|马祖)$/)}
 await page.locator('#zoomIn').click();await page.locator('#fit').click();
 for(const q of await national())assert.match(q.text,/(?:[县市]|金门|马祖)$/);
 const saved=await page.evaluate(()=>JSON.stringify(state.predictions));
 // The bounding-box center of a concave SVG path may be outside its fill or covered by a label.
 // Locate a visible point that actually hit-tests to the same Kaohsiung path, then click it physically.
 const kaohsiung=page.locator('#regions path[aria-label^="高雄市"]');
 await kaohsiung.scrollIntoViewIfNeeded();
 const target=await kaohsiung.evaluate(path=>{
  const b=path.getBoundingClientRect(),left=Math.max(0,b.left),right=Math.min(innerWidth,b.right),top=Math.max(0,b.top),bottom=Math.min(innerHeight,b.bottom);
  if(right<=left||bottom<=top)return null;
  const points=[];
  for(let iy=0;iy<31;iy++)for(let ix=0;ix<31;ix++){
   const x=left+(ix+.5)*(right-left)/31,y=top+(iy+.5)*(bottom-top)/31;
   if(document.elementFromPoint(x,y)===path)points.push({x,y});
  }
  const cx=(b.left+b.right)/2,cy=(b.top+b.bottom)/2;
  return points.sort((a,z)=>(a.x-cx)**2+(a.y-cy)**2-((z.x-cx)**2+(z.y-cy)**2))[0]||null;
 });
 assert.ok(target,'Kaohsiung polygon must have a physically clickable point in the viewport');
 assert.equal(await kaohsiung.evaluate((path,point)=>document.elementFromPoint(point.x,point.y)===path,target),true);
 await page.mouse.click(target.x,target.y);
 await page.waitForFunction(()=>document.querySelector('#county')?.value==='高雄市');
 assert.equal(await page.locator('#county').inputValue(),'高雄市');
 assert.equal(await page.locator('#predictionDialog').isVisible(),false);
 assert.deepEqual(await missingLabels(page),[]);
 assert.equal(await page.locator('#returnTaiwanMap').isVisible(),true);
 await page.locator('#returnTaiwanMap').click();
 assert.equal(await page.locator('#county').inputValue(),'');
 assert.equal(await page.locator('#regions path[data-region]').count(),22);
 assert.equal(await page.evaluate(()=>JSON.stringify(state.predictions)),saved);
});
test('Mobile administrative keys remain accessible below the map without overlap',async t=>{
 const page=await pageFor(t,{width:390,height:844});
 await page.locator('#county').selectOption({label:'高雄市'});await page.locator('#predictionScale').selectOption('overlay');
 const r=await assertAdministrativeKey(page);assert.ok(r.numbers>0);
 assert.ok(await page.evaluate(()=>{
  const key=document.querySelector('#mapNumberKey').getBoundingClientRect();
  return key.left>=0&&key.right<=innerWidth&&document.documentElement.scrollWidth<=innerWidth;
 }));
});

test('Map and county selector use Xinhua display names without changing source keys',async t=>{
 const page=await pageFor(t);
 for(const [key,label] of [['金门县','金门'],['连江县','马祖']]){
  await page.waitForFunction(key=>!!document.querySelector('#county option[value="'+key+'"]'),key);
  const option=page.locator('#county option').filter({hasText:label}).first();
  assert.ok(await option.count(),label+' selectable');
  const values=await page.locator('#county option').evaluateAll(nodes=>nodes.filter(n=>n.value==='金门县'||n.value==='连江县').map(n=>({value:n.value,text:n.textContent.trim()})));
  assert.deepEqual(values.find(row=>row.value===key)?.text,label);
  await page.locator('#county').selectOption(key);
  await page.waitForFunction(key=>state.county===key,key);
  const title=await page.locator('#scopeTitle').textContent();
  assert.ok(title.includes(label),title);
  assert.doesNotMatch(title,/金门县|连江县|金門縣|連江縣/);
  const mapTexts=await page.locator('#labels').textContent();
  assert.doesNotMatch(mapTexts,/金门县|连江县|金門縣|連江縣/);
 }
 const exported=await exportSvg(page);
 const parsed=await page.evaluate(source=>{
  const doc=new DOMParser().parseFromString(source,'image/svg+xml');
  return {words:doc.documentElement.textContent,hasIndex:!!doc.querySelector('[data-map-number-key]')};
 },exported);
 assert.doesNotMatch(parsed.words,/金门县|连江县|金門縣|連江縣/);
});

test('Nationwide administrative labels keep mainland references outside island frames and centre offshore county titles at frame bottoms',async t=>{
 const page=await pageFor(t);
 const r=await page.evaluate(()=>{
  const frames=[...document.querySelectorAll('#insetFrames [data-inset]')].map(el=>({name:el.dataset.inset,box:el.getBoundingClientRect()}));
  const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
  const labels=[...document.querySelectorAll('#labels text[data-label]')];
  const hsinchu=labels.find(el=>el.dataset.label==='10018');
  return{hsinchu:!!hsinchu,clear:!!hsinchu&&frames.every(f=>!overlap(hsinchu.getBoundingClientRect(),f.box)),
   offshore:[['金门县','金门'],['连江县','马祖'],['澎湖县','澎湖']].map(([name,inset])=>{
    const el=labels.find(el=>el.textContent===window.XinhuaWording.normalize(name)),frame=frames.find(f=>f.name===inset)?.box,b=el?.getBoundingClientRect();
    return{name,number:el?.dataset.numberKey||'',placement:el?.dataset.placement,
     inside:!!b&&b.left>=frame.left&&b.right<=frame.right&&b.top>=frame.top&&b.bottom<=frame.bottom,
     centred:!!b&&Math.abs((b.left+b.right-frame.left-frame.right)/2)<2};
   })};
 });
 assert.equal(r.hsinchu,true);assert.equal(r.clear,true);
 for(const f of r.offshore){assert.equal(f.number,'');assert.equal(f.placement,'inset-bottom');assert.ok(f.inside&&f.centred,f.name)}
 const svg=await exportSvg(page);assert.equal((svg.match(/data-placement="inset-bottom"/g)||[]).length,3);
});
test('Offshore township maps retain the county inset frame and identify all townships with interior or nearby labels',async t=>{
 const page=await pageFor(t,undefined,false);
 let release;const pending=new Promise(resolve=>{release=resolve});
 await page.route(/\/assets\/election-2026\.js(\?|$)/,async route=>{await pending;await route.continue()});
 try{
  await page.evaluate(()=>{state.workspaceMode='prediction';state.fillMode='prediction';state.level='counties';syncInputs();render()});
  await page.locator('#predictionScale').selectOption('overlay');
  assert.equal(await page.evaluate(()=>candidateDatabase===null),true,'can choose a local scale before its roster loads');
 }finally{release()}
 await page.waitForFunction(()=>candidateDatabase&&directoryDistrictById.size>0);

 for(const county of ['金门县','连江县','澎湖县']){
  await page.locator('#county').selectOption({value:county});
  await assertAdministrativeKey(page);
  assert.equal(await page.locator('#insetFrames [data-inset]').count(),1,county+' must have one local island frame');
  assert.equal(await page.locator('#insetFrames [data-inset]').getAttribute('data-inset'),county);
  const near=await page.locator('#labels text[data-callout-lane="island-near"]').count();assert.ok(near>0,county+' uses nearby island names');
  const svg=await exportSvg(page);assert.equal((svg.match(/data-inset=/g)||[]).length,1);
 }
});

test('Administrative index supports bidirectional hover, keyboard focus and the same edit action as the map',async t=>{
 const page=await pageFor(t);await page.locator('#county').selectOption({label:'高雄市'});
 await page.locator('#predictionScale').selectOption('overlay');
 const row=page.locator('#mapNumberKeyRows tr').first(),id=await row.getAttribute('data-region');
 const polygon=page.locator('#regions path[data-region="'+id+'"]');
 await row.hover();assert.equal(await polygon.evaluate(el=>el.classList.contains('label-region-highlighted')),true);
 await page.mouse.move(1,1);assert.equal(await polygon.evaluate(el=>el.classList.contains('label-region-highlighted')),false);
 await polygon.scrollIntoViewIfNeeded();
 // The sticky masthead can cover a region when hover first scrolled to the index.
 await polygon.evaluate(el=>{const top=el.getBoundingClientRect().top,header=document.querySelector('header')?.getBoundingClientRect().bottom??0;if(top<header+12)window.scrollBy({top:top-header-12,behavior:'instant'})});
 const hit=await polygon.evaluate(el=>{const b=el.getBoundingClientRect();for(let y=1;y<20;y++)for(let x=1;x<20;x++){const px=b.left+b.width*x/20,py=b.top+b.height*y/20;if(document.elementFromPoint(px,py)?.closest('path')===el)return{x:px,y:py}}return null});assert.ok(hit,'a visible interior point of the map region must exist');await page.mouse.move(hit.x,hit.y);assert.equal(await row.evaluate(el=>el.classList.contains('number-key-highlighted')),true);
 await page.mouse.move(1,1);const button=row.locator('button');await button.focus();
 assert.equal(await polygon.evaluate(el=>el.classList.contains('label-region-highlighted')),true);
 await button.press('Enter');await page.locator('#localDialog').waitFor({state:'visible'});
});
test('Taitung and Pingtung island townships have centred full-name captions below the island in screen and export',async t=>{
 const page=await pageFor(t);await page.locator('#predictionScale').selectOption('overlay');
 for(const [county,names]of [['台东县',['绿岛乡','兰屿乡']],['屏东县',['琉球乡']]]){
  await page.locator('#county').selectOption({value:county});
  const metrics=await page.evaluate(names=>{
   const items=currentItems(),t=geometryLayout(items,true);
   return names.map(name=>{
    const f=items.find(f=>f.name===name),el=document.querySelector('#labels text[data-label="'+f.id+'"]');
    const b=el.getBBox();return{name,text:el.textContent,number:el.dataset.numberKey||'',placement:el.dataset.placement,
     centred:Math.abs(Number(el.getAttribute('x'))-((f.box[0]+f.box[2])/2*t.scale+t.tx))<.1,
     below:b.y>f.box[3]*t.scale+t.ty};
   });
  },names);
  for(const q of metrics){assert.equal(q.text,q.name);assert.equal(q.number,'');assert.equal(q.placement,'island-town-bottom');assert.ok(q.centred&&q.below)}
  const svg=await exportSvg(page);assert.equal((svg.match(/data-placement="island-town-bottom"/g)||[]).length,names.length);
 }
});

test('Township-chief maps show white for ineligible areas while retaining eligible municipal district elections and exports',async t=>{
 const page=await pageFor(t);await page.locator('#predictionOffice').selectOption('township');
 const county=page.locator('#county');
 const town=async name=>{
  const id=await page.evaluate(name=>data.towns.find(f=>f.county===state.county&&f.name===name).id,name);
  return {id,fill:await page.locator('#regions path[data-region="'+id+'"]').getAttribute('fill')};
 };
 await county.selectOption('桃园市');
 const urban=await town('桃园区'),included=await town('复兴区');
 await county.selectOption('台北市');
 const result={urban,included,excluded:await town('中正区'),legend:await page.locator('[data-no-township-election-legend]').textContent()};
 assert.equal(result.excluded.fill,'#ffffff');assert.equal(result.urban.fill,'#ffffff');
 assert.equal(result.included.fill,'#edf1e9');assert.equal(result.legend,'无乡镇市区长选举');
 const source=await exportSvg(page);
 const exported=await page.evaluate(({source,id})=>{
  const doc=new DOMParser().parseFromString(source,'image/svg+xml');
  return {fill:doc.querySelector('[data-region="'+id+'"]')?.getAttribute('fill'),legend:!!doc.querySelector('[data-no-township-election-legend]')};
 },{source,id:result.excluded.id});
 assert.equal(exported.fill,'#ffffff');assert.equal(exported.legend,true);
 await page.locator('#solidMode').click();
 assert.equal(await page.locator('#regions path[data-region="'+result.excluded.id+'"]').getAttribute('fill'),'#ffffff');
 await page.locator('#categoryFuture').click();
 await page.locator('#county').selectOption({label:'台北市'});
 assert.notEqual(await page.locator('#regions path[data-region="'+result.excluded.id+'"]').getAttribute('fill'),'#ffffff');
});

test('Township national map drills into a county without opening predictions and returns without changing data',async t=>{
 const page=await pageFor(t);await page.locator('#predictionOffice').selectOption('township');
 const before=await page.evaluate(()=>JSON.stringify({predictions:state.predictions,fills:state.fills}));
 const id=await page.evaluate(()=>data.counties.find(f=>f.name==='宜兰县').id);
 await page.locator('#regions path[data-region="'+id+'"]').click({force:true});
 assert.equal(await page.locator('#county').inputValue(),'宜兰县');
 assert.equal(await page.locator('#predictionDialog').isVisible(),false);
 assert.equal(await page.locator('#returnTaiwanMap').isVisible(),true);
 await page.locator('#returnTaiwanMap').click();assert.equal(await page.locator('#county').inputValue(),'');
 assert.equal(await page.locator('#returnTaiwanMap').isVisible(),false);
 assert.equal(await page.evaluate(()=>JSON.stringify({predictions:state.predictions,fills:state.fills})),before);
 // A county without any eligible township-chief election is still a valid map scope.
 await page.locator('#county').selectOption({label:'台北市'});
 assert.equal(await page.locator('#returnTaiwanMap').isVisible(),true);
 assert.ok(await page.locator('#regions path[data-region]').count()>0);
 assert.ok((await page.locator('#regions path[data-region]').evaluateAll(els=>els.map(el=>el.getAttribute('fill')))).every(fill=>fill==='#ffffff'));
 await page.locator('#returnTaiwanMap').click();assert.equal(await page.locator('#county').inputValue(),'');
});


test('Council forecasts only offer winners and county overview uses saved party seat leaders',async t=>{
 const page=await pageFor(t);await page.locator('#predictionOffice').selectOption('council');
 assert.deepEqual(await page.locator('#predictionDisplay option').evaluateAll(els=>els.map(e=>e.value)),['composition']);
 assert.equal(await page.locator('#predictionScaleBox').isVisible(),false);
 await page.locator('#county').selectOption({label:'台北市'});
 await page.locator('#editPrediction').click();
 assert.equal(await page.locator('#predictionVoteMetricBox').isVisible(),false);
 assert.equal(await page.locator('#predictionAutoTotal').isVisible(),false);
 assert.equal(await page.locator('#predictionRows input[type=number]:enabled').count(),0);
 await page.locator('#cancelPrediction').click();
 // Seed a valid partial choice through the same candidate and record schema used by the form.
 const expected=await page.evaluate(()=>{
  const d=predictionDistricts()[0],c=directoryCandidates(d)[0];
  state.predictions[d.id]={winners:[c.id],estimates:{},method:'manual'};
  ensurePredictionParties();render();persist();
  return{color:predictionParty(c.party).color,party:predictionParty(c.party).id};
 });
 await page.locator('#returnTaiwanMap').click();
 assert.equal(await page.locator('#regions path[aria-label^="台北市"]').getAttribute('fill'),expected.color);
 assert.match(await page.locator('#regions path[aria-label^="台北市"]').getAttribute('aria-label'),/1席/);
 const count=await page.evaluate(id=>predictionPartyCounts()[id],expected.party);assert.equal(count,1);
 const saved=await page.evaluate(()=>Object.fromEntries(Object.entries(state.predictions).map(([id,{winners,method,estimates}])=>[id,{winners,method,estimates}])));
 await page.reload();await page.locator('#regions path[data-region]').first().waitFor();
 assert.equal(await page.evaluate(()=>state.workspaceMode),'free');
 assert.deepEqual(await page.evaluate(()=>Object.fromEntries(Object.entries(state.predictions).map(([id,{winners,method,estimates}])=>[id,{winners,method,estimates}]))),saved);
 // Legacy rendering is tested explicitly, not by pretending its public route still exists.
 await page.evaluate(()=>{state.workspaceMode='prediction';state.fillMode='prediction';state.level='council';syncInputs();render()});
 assert.equal(await page.locator('#regions path[aria-label^="台北市"]').getAttribute('fill'),expected.color);
});


test('Council seat maps show one same-size symbol per seat across all counties, with grouped party emblems and grey fallback',async t=>{
 const page=await pageFor(t);await page.locator('#predictionOffice').selectOption('council');
 for(const county of counties){
  await page.locator('#county').selectOption({value:county});
  const r=await page.evaluate(()=>{
   const expected=predictionDistricts().map(d=>({id:d.id,seats:Number(d.seats)}));
   const groups=[...document.querySelectorAll('#labels [data-seat-district]')];
   const wrong=expected.filter(d=>groups.find(g=>g.dataset.seatDistrict===d.id)?.querySelectorAll('[data-seat-slot]').length!==d.seats);
   const area=sceneSpec();
   const clipped=groups.filter(g=>{const b=g.getBBox();return b.y+b.height>area.height-furnitureFooterHeight()||b.x<0||b.x+b.width>area.width}).map(g=>g.dataset.seatDistrict);
   const crossing=[];
   for(const panel of identityPanelLayouts())for(const f of panel.items){const g=groups.find(g=>g.dataset.seatRegion===f.id),frame=g?.querySelector('[data-seat-frame]');if(!frame)continue;const r=[Number(frame.getAttribute('x')),Number(frame.getAttribute('y')),Number(frame.getAttribute('x'))+Number(frame.getAttribute('width')),Number(frame.getAttribute('y'))+Number(frame.getAttribute('height'))];if(g.dataset.seatPlacement==='outside'){if(councilSeatRectTouchesLand(r,panel.items,panel.t))crossing.push(f.id);const d=predictionDistrictFor(f),dot=document.querySelector('[data-seat-anchor="'+d.id+'"]'),line=document.querySelector('[data-seat-leader="'+d.id+'"]');if(!dot||!line||!regionContains(f,Number(dot.getAttribute('cx')),Number(dot.getAttribute('cy')),panel.t))crossing.push(f.id+' missing interior anchor');if(dot&&!line?.getAttribute('d').startsWith('M'+dot.getAttribute('cx')+','+dot.getAttribute('cy')))crossing.push(f.id+' disconnected leader')}else{for(let y=r[1];y<=r[3];y+=6)for(let x=r[0];x<=r[2];x+=6)if(!regionContains(f,x,y,panel.t))crossing.push(f.id)}}
   return{wrong,clipped,crossing,count:groups.length,expected:expected.length};
  });
  assert.deepEqual(r.wrong,[],county);assert.deepEqual(r.crossing,[],county+' frames remain in own district or fully outside land');assert.deepEqual(r.clipped,[],county+' symbols fit canvas');assert.equal(r.count,r.expected);
 }
 await page.locator('#county').selectOption({label:'台北市'});
 const seeded=await page.evaluate(()=>{
  const d=predictionDistricts()[0],cs=directoryCandidates(d),major=cs.filter(c=>predictionParty(c.party).id==='blue').slice(0,2),other=cs.find(c=>c.party==='无党籍');
  state.predictions[d.id]={winners:[major[0].id,other.id,major[1].id],estimates:{}};render();
  const group=document.querySelector('[data-seat-district="'+d.id+'"]');
  const slots=[...group.querySelectorAll('[data-seat-status="predicted"]')];
  return{ids:slots.map(g=>g.dataset.seatParty),logos:group.querySelectorAll('[data-seat-logo]').length,grey:group.querySelectorAll('circle[fill="#91999f"]').length,empty:group.querySelectorAll('[data-seat-status="empty"]').length,seats:d.seats};
 });
 assert.deepEqual(seeded.ids,['blue','blue','gray']);assert.equal(seeded.logos,3);assert.equal(seeded.grey,0);assert.equal(seeded.empty,seeded.seats-3);
 await page.locator('#labels [data-seat-district]').first().click({force:true});assert.equal(await page.locator('#predictionDialog').isVisible(),true);await page.locator('#cancelPrediction').click();
 const svg=await exportSvg(page);assert.match(svg,/data-seat-slot/);assert.match(svg,/data-seat-logo/);
});


test('Hovering and keyboard-focusing a seat frame highlights only its matching map district',async t=>{
 const page=await pageFor(t);await page.locator('#predictionOffice').selectOption('council');await page.locator('#county').selectOption({label:'台北市'});
 const group=page.locator('#labels [data-seat-district]').first(),id=await group.getAttribute('data-seat-region');
 const polygon=page.locator('#regions path[data-region="'+id+'"]');
 const before=await polygon.evaluate(e=>getComputedStyle(e).fill);
 await group.locator('[data-seat-frame]').hover();
 await page.waitForFunction(({id,before})=>{const p=document.querySelector('#regions path[data-region="'+id+'"]');return p.classList.contains('label-region-highlighted')&&getComputedStyle(p).fill!==before},{id,before});
 assert.equal(await polygon.evaluate(e=>e.classList.contains('label-region-highlighted')),true);
 assert.notEqual(await polygon.evaluate(e=>getComputedStyle(e).fill),before);
 assert.equal(await page.locator('#regions .label-region-highlighted').count(),1);
 assert.equal(await group.evaluate(e=>e.classList.contains('seat-region-highlighted')),true);
 await page.mouse.move(2,2);
 await page.waitForFunction(({id,before})=>getComputedStyle(document.querySelector('#regions path[data-region="'+id+'"]')).fill===before,{id,before});
 assert.equal(await polygon.evaluate(e=>getComputedStyle(e).fill),before);
 await group.focus();assert.equal(await polygon.evaluate(e=>e.classList.contains('label-region-highlighted')),true);
 await group.blur();await page.waitForFunction(({id,before})=>getComputedStyle(document.querySelector('#regions path[data-region="'+id+'"]')).fill===before,{id,before});assert.equal(await polygon.evaluate(e=>getComputedStyle(e).fill),before);
});


test('All 2026 township candidates have complete, source-traced ballot numbers without changing mayor or council totals',async t=>{
 const page=await pageFor(t);
 const status=await page.evaluate(()=>{
  const db=window.ELECTION_2026_DATA,byId=new Map(db.candidates.map(c=>[c.id,c]));
  const township=db.candidates.filter(c=>c.type==='township');
  const failures=db.districts.filter(d=>d.type==='township').flatMap(d=>{
   const numbers=d.candidateIds.map(id=>byId.get(id)?.number).sort((a,b)=>a-b);
   return numbers.length!==d.candidateIds.length||numbers.some((x,i)=>!Number.isInteger(x)||x<1||(i>0&&x===numbers[i-1]))?[d.name]:[];
  });
  const sample=Object.fromEntries([
   'township:64000:64000370:001',
   'township:64000:64000370:002',
   'township:64000:64000370:003',
   'township:64000:64000370:004',
   'township:10005:10005130:001',
   'township:10005:10005130:003',
   'township:10013:10013180:001'
  ].map(id=>[id,{number:byId.get(id)?.number,source:byId.get(id)?.numberSource}]));
  return {asOf:db.asOf,summary:db.summary,updates:db.ballotNumberAudit?.updates.length,
   pending:db.ballotNumberAudit?.pendingAfter,unresolved:db.ballotNumberAudit?.unresolved.length,
   townshipCount:township.length,stillPending:township.filter(c=>c.number==='待补').length,
   recentSourceCount:township.filter(c=>c.numberCheckedAt==='2026-11-08'&&c.numberSource).length,
   failures,sample};
 });
 assert.match(status.asOf,/^2026-11-(?:08|[12]\d)$/);
 assert.equal(status.summary.township.numbered,475);
 assert.equal(status.summary.mayor.numbered,81);
 assert.equal(status.summary.council.numbered,1493);
 assert.equal(status.townshipCount,475);
 assert.equal(status.stillPending,0);
 assert.equal(status.pending,0);
 assert.equal(status.unresolved,0);
 assert.equal(status.updates,64);
 assert.ok(status.recentSourceCount<=64,'Later official checks may replace original number evidence dates');
 assert.deepEqual(status.failures,[],'Every included township candidate has a positive, unique ballot number; excluded candidates can leave gaps');
 assert.deepEqual([
  status.sample['township:64000:64000370:001'].number,
  status.sample['township:64000:64000370:002'].number,
  status.sample['township:64000:64000370:003'].number,
  status.sample['township:64000:64000370:004'].number
 ],[1,4,2,3],'Taoyuan indigenous-district name and candidate IDs retain correct ballot number mapping');
 assert.equal(status.sample['township:10005:10005130:001'].number,2);
 assert.equal(status.sample['township:10005:10005130:003'].number,3);
 assert.equal(status.sample['township:10013:10013180:001'].number,4);
 assert.ok(Object.values(status.sample).every(x=>x.source));
 for(const id of ['inspectElection','onlyPendingNumbers','ballotAuditStatus','downloadBallotAudit'])assert.equal(await page.locator('#'+id).count(),0);
});
test('Free-paint nationwide township map displays the same township edges as the 2026 map',async t=>{
 const page=await pageFor(t);
 await page.locator('#categoryFuture').click();
 await page.locator('#townLevel').click();
 const baseline=await page.evaluate(()=>({
  overview:freeCountyOverview(),
  regions:document.querySelectorAll('#regions path[data-region]').length,
  township:document.querySelector('#districtBorders path[data-shared-boundary="towns"]')?.getAttribute('d'),
  county:document.querySelector('#borders path[data-shared-boundary="counties"]')?.getAttribute('d'),
  innerStroke:document.querySelector('#districtBorders path[data-shared-boundary="towns"]')?.getAttribute('stroke'),
  outerStroke:document.querySelector('#borders path[data-shared-boundary="counties"]')?.getAttribute('stroke'),
  requestedInner:state.townBorderColor,requestedOuter:state.countyBorderColor
 }));
 assert.equal(baseline.overview,true);
 assert.equal(baseline.regions,22,'Keep the existing county-colour navigation overview');
 assert.ok(baseline.township?.length>1000,'Render full internal township borders on the nationwide map');
 assert.ok(baseline.county?.length>100,'Keep the complete inter-county border overlay');
 assert.notEqual(baseline.township,baseline.county);
 assert.equal(baseline.innerStroke,baseline.requestedInner);
 assert.equal(baseline.outerStroke,baseline.requestedOuter);
 // Township outlines must remain present after a real free-paint edit and return.
 await page.locator('#regions path[aria-label^="台北市"]').dispatchEvent('click');
 assert.equal(await page.locator('#county').inputValue(),'台北市');
 const id=await page.locator('#regions path[data-region]').first().getAttribute('data-region');
 await page.locator('#regions path[data-region="'+id+'"]').dispatchEvent('click');
 const painted=await page.evaluate(id=>state.fills.towns[id],id);
 assert.ok(painted);
 await page.locator('#returnTaiwanMap').click();
 assert.equal(await page.locator('#county').inputValue(),'');
 assert.equal(await page.locator('#regions path[data-region]').count(),22);
 assert.equal(await page.evaluate(()=>state.level),'towns','return preserves the township canvas');
 await page.locator('#townLevel').click();
 assert.equal(await page.locator('#districtBorders path[data-shared-boundary="towns"]').getAttribute('d'),baseline.township);
 assert.equal(await page.evaluate(id=>state.fills.towns[id],id),painted);
 const svg=await exportSvg(page);
 assert.match(svg,/data-shared-boundary="towns"/);
 assert.match(svg,/data-shared-boundary="counties"/);
 // Both views must use exactly the same geometry, not a simplified county subdivision.
 await page.evaluate(()=>enterPrediction('mayor'));
 await page.locator('#predictionScale').selectOption('overlay');
 await page.waitForFunction(()=>document.querySelectorAll('#regions path[data-region]').length>300);
 assert.equal(await page.locator('#districtBorders path[data-shared-boundary="towns"]').getAttribute('d'),baseline.township);
});
test('Free nationwide council is regional-only with county labels and drills into all identities; legislators retain independent districts',async t=>{
 const page=await pageFor(t);await page.locator('#categoryFuture').click();
 assert.equal(await page.locator('#freeLayerPicker button').count(),5);
 await page.locator('#townLevel').click();
 assert.equal(await page.locator('#regions path[data-region]').count(),22);
 await page.locator('#regions path[aria-label^="台北市"]').dispatchEvent('click');
 assert.equal(await page.locator('#county').inputValue(),'台北市');
 const town=await page.locator('#regions path[data-region]').first().getAttribute('data-region');
 await page.locator('#regions path[data-region="'+town+'"]').dispatchEvent('click');
 const townParty=await page.evaluate(id=>state.fills.towns[id],town);
 assert.ok(townParty);
 await page.locator('#returnTaiwanMap').click();
 assert.equal(await page.locator('#county').inputValue(),'');
 const countyOnlyLabels=async()=>{
  const facts=await page.evaluate(()=>({
   names:[...document.querySelectorAll('#labels text[data-label]')].map(el=>el.textContent.trim()),
   numbers:document.querySelectorAll('#labels [data-number-key],#labels [data-placement="district-number"]').length,
   leaders:document.querySelectorAll('#labels path[data-label-leader],#labels path[data-prominent-leader]').length,
    missingLeaders:[...document.querySelectorAll('#labels text[data-placement="outside"]')].filter(el=>
     !document.querySelector('#labels path[data-label-leader="'+el.dataset.label+'"]')).map(el=>el.textContent),
   numberedKey:!document.querySelector('#mapNumberKey').hidden
  }));
  assert.equal(facts.names.length,22,'National map must identify all 22 counties');
  assert.ok(facts.names.every(name=>/(?:[县市]|金门|马祖)$/.test(name)),JSON.stringify(facts.names));
  assert.equal(facts.numbers,0,'No district numbers on national map');
  assert.deepEqual(facts.missingLeaders,[],'Every external county name has its own connected leader');
  assert.equal(facts.numberedKey,false,'No numeric district key on national map');
 };
 await page.locator('#councilLevel').click();
 await page.waitForFunction(()=>data.council.length===161&&data.councilIndigenous.length===60&&document.querySelectorAll('#regions path[data-region]').length===161);
 assert.equal(await page.locator('#county').inputValue(),'');
 assert.equal(await page.locator('#regions g[data-electorate]').count(),0,'National council is one regional district layer, not three panels');
 assert.equal(await page.locator('#regions path[data-electorate="plains"],#regions path[data-electorate="mountain"]').count(),0);
 assert.equal(await page.evaluate(()=>districtTableRows().length),161,'National council reference table matches the visible regional scope');
 await countyOnlyLabels();
 const council=await page.evaluate(()=>data.council.filter(f=>f.county==='台北市').slice(0,2).map(f=>f.id));
 assert.equal(council.length,2);
 const councilBefore=await page.evaluate(id=>state.fills.council[id],council[0]);
 await page.locator('#regions path[data-region="'+council[0]+'"]').hover({force:true});
 assert.match(await page.locator('#tooltip').textContent(),/台北市/);
 assert.match(await page.locator('#tooltip').textContent(),/第1选区/);
 const nationalCouncilSvg=await exportSvg(page);
 assert.match(nationalCouncilSvg,/data-region="63000-01"/);
 assert.doesNotMatch(nationalCouncilSvg,/data-placement="district-number"|data-number-key=/);
 await page.locator('#regions path[data-region="'+council[0]+'"]').dispatchEvent('click');
 assert.equal(await page.locator('#county').inputValue(),'台北市','National council click opens the county, not a paint action');
 assert.equal(await page.evaluate(id=>state.fills.council[id],council[0]),councilBefore);
 const countyCouncil=await page.evaluate(()=>({
  count:currentItems().length,
  identities:[...new Set(currentItems().map(f=>featureElectorate(f)))].sort(),
  tables:districtTableRows().length
 }));
 assert.ok(countyCouncil.count>=8,'County view includes indigenous council districts');
 assert.deepEqual(countyCouncil.identities,['mountain','plains','regional']);
 assert.equal(await page.locator('#regions g[data-electorate]').count(),3);
 assert.ok(countyCouncil.tables>=8);
 await page.locator('.party-brush').nth(0).click();
 await page.locator('#regions path[data-region="'+council[0]+'"]').dispatchEvent('click');
 await page.locator('.party-brush').nth(1).click();
 await page.locator('#regions path[data-region="'+council[1]+'"]').dispatchEvent('click');
 const councilFills=await page.evaluate(ids=>ids.map(id=>({
  stored:state.fills.council[id],
  expected:paletteById(state.fills.council[id])?.color,
  color:document.querySelector('#regions path[data-region="'+id+'"]')?.getAttribute('fill')
 })),council);
 assert.ok(councilFills.every(x=>x.stored&&x.color===x.expected));
 assert.notEqual(councilFills[0].color,councilFills[1].color);
 await page.locator('#returnTaiwanMap').click();
 assert.equal(await page.evaluate(()=>state.level),'council');
 await page.locator('#councilLevel').click();
 assert.equal(await page.locator('#regions path[data-region]').count(),161);
 assert.equal(await page.locator('#regions path[data-region="'+council[0]+'"]').getAttribute('fill'),councilFills[0].color);
 assert.equal(await page.locator('#regions path[data-region="'+council[1]+'"]').getAttribute('fill'),councilFills[1].color);
 await countyOnlyLabels();

 await page.locator('#legislativeLevel').click();
 await page.waitForFunction(()=>data.legislative.length===73&&document.querySelectorAll('#regions path[data-region]').length===73);
 assert.equal(await page.locator('#regions g[data-electorate]').count(),0);
 await countyOnlyLabels();
 const legislative=await page.evaluate(()=>data.legislative.filter(f=>f.county==='台北市').slice(0,2).map(f=>f.id));
 assert.equal(legislative.length,2);
 await page.locator('#regions path[data-region="'+legislative[0]+'"]').hover({force:true});
 assert.match(await page.locator('#tooltip').textContent(),/台北市/);
 assert.match(await page.locator('#tooltip').textContent(),/第1选区/);
 const beforeLegislative=await page.evaluate(ids=>ids.map(id=>state.fills.legislative[id]||null),legislative);
 await page.locator('.party-brush').nth(0).click();
 await page.locator('#regions path[data-region="'+legislative[0]+'"]').dispatchEvent('click');
 assert.equal(await page.locator('#county').inputValue(),'台北市','Nationwide regional legislator map must open the county');
 assert.deepEqual(await page.evaluate(ids=>ids.map(id=>state.fills.legislative[id]||null),legislative),beforeLegislative,
  'Drilling into county must not paint any district');
 assert.equal(await page.locator('#regions path[data-region]').count(),8);
 assert.ok(await page.locator('#labels [data-placement="district-number"]').count()>0,'County map retains district numbers');
 await page.locator('#regions path[data-region="'+legislative[0]+'"]').dispatchEvent('click');
 await page.locator('.party-brush').nth(1).click();
 await page.locator('#regions path[data-region="'+legislative[1]+'"]').dispatchEvent('click');
 const legislativeFills=await page.evaluate(ids=>ids.map(id=>({
  stored:state.fills.legislative[id],
  expected:paletteById(state.fills.legislative[id])?.color,
  color:document.querySelector('#regions path[data-region="'+id+'"]')?.getAttribute('fill')
 })),legislative);
 assert.ok(legislativeFills.every(x=>x.stored&&x.color===x.expected));
 assert.notEqual(legislativeFills[0].color,legislativeFills[1].color);
 await page.locator('#returnTaiwanMap').click();
 assert.equal(await page.locator('#county').inputValue(),'');
 assert.equal(await page.evaluate(()=>state.level),'legislative');
 await page.locator('#legislativeLevel').click();
 assert.equal(await page.locator('#regions path[data-region="'+legislative[0]+'"]').getAttribute('fill'),legislativeFills[0].color);
 assert.equal(await page.locator('#regions path[data-region="'+legislative[1]+'"]').getAttribute('fill'),legislativeFills[1].color);
 const nationalLegislativeSvg=await exportSvg(page);
 assert.match(nationalLegislativeSvg,/data-region="63000-01"/);
 assert.doesNotMatch(nationalLegislativeSvg,/data-placement="district-number"|data-number-key=/);
 await page.locator('#regions path[data-region="'+legislative[1]+'"]').dispatchEvent('click');
 assert.equal(await page.locator('#county').inputValue(),'台北市','Clicking a second national district opens the county again');
 assert.equal(await page.locator('#regions path[data-region="'+legislative[1]+'"]').getAttribute('fill'),legislativeFills[1].color,
  'Reentering county must preserve its district fill');
 await page.locator('#returnTaiwanMap').click();
 await page.locator('#legislativeLevel').click();
 await countyOnlyLabels();
 await page.locator('#countyLevel').click();
 await page.locator('#regions path[aria-label^="台北市"]').dispatchEvent('click');
 assert.ok(await page.evaluate(()=>Object.keys(state.fills.counties).length));
 assert.equal(await page.evaluate(id=>state.fills.towns[id],town),townParty);
});
test('Free regional legislators use a single unframed regional-only map and show district totals in the legend',async t=>{
 const page=await pageFor(t);await page.locator('#categoryFuture').click();
 assert.deepEqual(await page.locator('#freeLayerPicker button').allTextContents(),['县市','乡镇市区','村里','议员','立法机构区域民代']);
 await page.locator('#legislativeLevel').click();
 await page.waitForFunction(()=>document.querySelector('#legend').textContent.includes('共 73 个选区'));
 await page.locator('#county').selectOption({label:'台北市'});
 assert.equal(await page.locator('#regions path[data-region]').count(),8);
 assert.equal(await page.locator('#regions path[data-electorate="plains"],#regions path[data-electorate="mountain"],#regions path[data-electorate="party"]').count(),0);
 assert.equal(await page.locator('#insetFrames rect,#insetFrames text').count(),0);
 assert.match(await page.locator('#legend').textContent(),/共 8 个选区/);
 assert.equal(await page.evaluate(()=>districtTableRows().every(d=>DistrictCore.identity(d)==='regional')),true);
 const svg=await exportSvg(page);assert.match(svg,/共 8 个选区/);assert.doesNotMatch(svg,/data-electorate="(?:plains|mountain|party)"/);
});


test('2022 council uses all historical district geometries and actual elected seat symbols',async t=>{
 const page=await pageFor(t);await openHistory2022Fixture(page);await page.locator('#historyOffice').selectOption('council');
 await page.waitForFunction(()=>document.querySelector('#historySummary').textContent.includes('910席'));
 await page.locator('#historyViewOverview').click();await page.waitForFunction(()=>document.querySelectorAll('.history-overview-card').length===9);
 assert.deepEqual(await page.locator('#historyOverviewCards .history-overview-card > span').allTextContents(),
  ['选举人数','投票人数','投票率','有效票','无效票','有效率','候选人数','当选人数','当选率']);
 assert.equal(await page.locator('#historyOverviewCharts .history-chart-card').count(),4);
 assert.deepEqual(await page.locator('#historyOverviewCharts .history-chart-card h4').allTextContents(),
  ['区域议员','平地少数民族议员','山地少数民族议员','候选与当选对比']);
 assert.equal(await page.locator('#historyOverviewCharts .history-chart-track').count(),6);
 assert.equal(await page.locator('#historyOverviewNote').isVisible(),true);
 assert.match(await page.locator('#historyOverviewNote').textContent(),/未跨类别去重.*分别统计，不合并/);
 assert.equal(await page.locator('#historyCompare').count(),0);
 await page.locator('#historyViewCandidates').click();assert.equal(await page.locator('#historyCandidatesPanel').isVisible(),true);assert.equal(await page.locator('#historyResultParty').count(),1);
 await page.locator('#historyViewCandidates').click();
 assert.equal(await page.locator('#historyCandidatesPanel').isVisible(),true);
 assert.equal(await page.locator('#districtReferenceNote').isVisible(),false);
 assert.equal(await page.locator('#districtReferenceSource').isVisible(),false);
 assert.doesNotMatch(await page.locator('#historyCoverage').textContent(),/资料来源：/);
 assert.equal(await page.locator('#regions path[data-region]').count(),66);
 const legalScope=JSON.parse(await readFile(new URL('../reports/council-category-scope-audit-20261211.json',import.meta.url),'utf8')).countyCategories['2022'];
 assert.equal(await page.evaluate(legalScope=>{
  const rows=History2022View.snapshot().rows,items=currentItems(),paths=new Map([...document.querySelectorAll('#regions path[data-region]')].map(p=>[p.dataset.region,p]));
  return items.every(f=>{
   const counts=new Map();for(const r of rows){if(r.type!=='council'||r.level!=='district'||!r.elected||simplify(r.county)!==f.county||HistoryCore.identity(r.electorate)!==f.electorate)continue;const p=simplify(r.party).startsWith('无党籍')?'无党籍':simplify(r.party);counts.set(p,(counts.get(p)||0)+1)}
   const ranked=[...counts].sort((a,b)=>b[1]-a[1]),fill=paths.get(String(f.id))?.getAttribute('fill');if(!ranked.length)return Array.isArray(legalScope[f.county])&&!legalScope[f.county].includes(f.electorate)&&fill==='#ffffff';
   const colors=[...new Set(ranked.filter(x=>x[1]===ranked[0][1]).map(x=>predictionParty(x[0]).color))];
   if(colors.length===1)return fill===colors[0];const pattern=document.getElementById(fill?.match(/^url\(#(.+)\)$/)?.[1]||'');return colors.every(c=>[...pattern?.children||[]].some(p=>p.getAttribute('fill')===c));
  });
 },legalScope),true,'all three national council panels reflect official seats within each ballot; verified absent ballots are white');
 const geometry=await page.evaluate(()=>({count:History2022View.features().length,seats:History2022View.features().reduce((n,f)=>n+f.seats,0),missing:History2022View.features().filter(f=>!f.d).length}));
 assert.deepEqual(geometry,{count:215,seats:910,missing:0});
 let total=0;
 for(const county of counties){
  await page.locator('#historyCounty').selectOption({value:county});
  const result=await page.evaluate(()=>({expected:currentItems().reduce((n,f)=>n+f.seats,0),elected:document.querySelectorAll('[data-seat-status="elected"]').length,empty:document.querySelectorAll('[data-seat-status="empty"]').length}));
  assert.equal(result.elected,result.expected,county);assert.equal(result.empty,0,county);total+=result.elected;
 }
 assert.equal(total,910);
 await page.locator('#historyCounty').selectOption({label:'新竹市'});
 assert.equal(await page.evaluate(()=>exportFilename()),'2022-县市议员-新竹市-当选席次');
 assert.match(await page.evaluate(()=>HistoryWorkspace.historyCsv(HistoryWorkspace.result(),HistoryWorkspace.selection())),/"县市","选区"/);
 assert.equal(await page.locator('#regions path[data-region]').count(),6);assert.equal(await page.locator('[data-seat-status="elected"]').count(),34);
 assert.equal(await page.locator('#historySeatBadges').count(),1);assert.equal(await page.locator('#historySeatBadgeLeaders').count(),1);
 assert.ok(await page.locator('[data-history-seat-badge]').count()>0);assert.equal(await page.locator('[data-history-seat-count]').evaluateAll(nodes=>nodes.every(node=>Number(node.dataset.historySeatCount)>0)),true);
 assert.equal(await page.locator('[data-seat-district]').evaluateAll(nodes=>nodes.every(node=>/席/.test(node.getAttribute('aria-label')||''))),true);
 assert.equal(await page.locator('#historyMetric option').count(),4);
  assert.equal(await page.locator('[data-history-seat-badge]').count(),34);
 assert.equal(await page.locator('#showDistrictNumbers').isChecked(),true);
 await page.locator('#showLabels').uncheck();
 assert.ok(await page.locator('#labels [data-placement="district-number"]').count()>0);
 await page.locator('#showDistrictNumbers').uncheck();
 assert.equal(await page.locator('#labels [data-placement="district-number"]').count(),0);
 assert.equal(await page.locator('[data-history-seat-badge]').count(),34,'elected emblems remain visible');
 await page.locator('#showLabels').check();await page.locator('#showDistrictNumbers').check();
  assert.equal(await page.locator('[data-history-seat-count]').evaluateAll(nodes=>nodes.every(node=>node.dataset.historySeatCount==='1')),true);
 await page.locator('[data-seat-district]').first().click();await page.locator('#historyResultDialog').waitFor({state:'visible'});
 assert.ok(await page.locator('#historyDialogRows tr').count()>0);assert.equal(await page.locator('#predictionDialog').isVisible(),false);
 await page.locator('#closeHistoryResult').click();
 const svg=await exportSvg(page);assert.match(svg,/data-seat-status="elected"/);assert.match(svg,/id="historySeatBadges"/);assert.match(svg,/data-history-seat-count/);assert.match(svg,/2022/);
 await page.locator('.export-menu summary').click();await page.locator('#returnTaiwanMap').click();assert.equal(await page.locator('#regions path[data-region]').count(),66,'return restores all three council ballot maps');
});
test('2022 township and mayor maps navigate by county with actual numeric results',async t=>{
 const page=await pageFor(t);await openHistory2022Fixture(page);await page.locator('#historyOffice').selectOption('township');
 await page.waitForFunction(()=>document.querySelector('#historySummary').textContent.includes('204席'));
 assert.equal(await page.locator('#regions path[data-region]').count(),368);
 assert.equal(await page.locator('#regions [data-region="63000010"]').getAttribute('fill'),'#ffffff');
 await page.locator('#historyCounty').selectOption({label:'屏东县'});assert.ok(await page.locator('#regions path[data-region]').count()>1);
 await page.locator('#returnTaiwanMap').click();assert.equal(await page.locator('#historyCounty').inputValue(),'');
 await page.locator('#historyOffice').selectOption('mayor');await page.locator('#historyScale').selectOption('district');
 await page.locator('#regions path[data-region]').first().dispatchEvent('click');await page.locator('#historyResultDialog').waitFor({state:'visible'});assert.equal(await page.locator('#historyDialogDrilldown').isVisible(),true);
 await page.locator('#historyDialogDrilldown').click();assert.equal(await page.locator('#historyScale').inputValue(),'town');assert.notEqual(await page.locator('#historyCounty').inputValue(),'');
 await page.locator('#returnTaiwanMap').click();await page.locator('#historyScale').selectOption('town');
 assert.equal(await page.locator('#regions path[data-region]').count(),368);
 assert.notEqual(await page.locator('#regions [data-region="63000010"]').getAttribute('fill'),'#edf1e9');
 await page.locator('#historyCounty').selectOption({label:'台北市'});
 assert.equal(await page.locator('#regions path[data-region]').count(),12);
 await openHistoryMapSettings(page);await page.locator('#historyMetric').selectOption('share');assert.equal(await page.locator('#historyCandidateScope').isVisible(),true);
  assert.equal(await page.locator('#historyVoteUnit').count(),0);
 const gradients=page.locator('#legend [data-history-gradient-party]');
 assert.deepEqual((await gradients.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-history-gradient-party')))).sort(),['中国国民党','民主进步党']);
 const gradientAudit=await page.evaluate(()=>{
  const frame=Number(document.querySelector('#legend > rect').getAttribute('width'));
  return [...document.querySelectorAll('#legend [data-history-gradient-party]')].map(group=>{
   const party=group.getAttribute('data-history-gradient-party'),bar=group.querySelector('[data-history-gradient-bar]');
   const stops=[...group.querySelectorAll('[data-band]')].map(node=>node.getAttribute('fill'));
   const palette=predictionParty(party).color;
   return{party,width:Number(bar?.getAttribute('width')),frame,stops,
    low:ElectionCore.shade(palette,0,0,100),high:ElectionCore.shade(palette,100,0,100),
    rates:[...group.querySelectorAll('[data-history-rate-tick]')].map(node=>node.textContent),
    votes:[...group.querySelectorAll('[data-history-vote-tick]')].map(node=>node.textContent)};
  });
 });
 for(const row of gradientAudit){
  assert.ok(row.width/row.frame>.85,'2022 legend uses a nearly full-width color bar: '+row.party);
  assert.equal(row.stops.length,11,'Taipei single-election share bands use 5 percentage-point cuts through 45%: '+row.party);
  assert.equal(row.stops[0],row.low,'Low-end color equals 2026 gradient: '+row.party);
  assert.equal(row.stops.at(-1),row.high,'High-end color equals 2026 gradient: '+row.party);
  assert.equal(new Set(row.stops).size,11,'Gradient has distinguishable shade steps: '+row.party);
  assert.equal(row.rates.length,row.stops.length,'Each color has its own percentage label: '+row.party);
  assert.equal(row.votes.length,0,'Do not mix vote-count labels into percentage mode: '+row.party);
  assert.deepEqual(row.rates,['0%','＜5','≥5','≥10','≥15','≥20','≥25','≥30','≥35','≥40','≥45'],'Visible Taipei mayor data determines a shared 5-point scale for all parties');
 }

 const compactLegend=await page.locator('#legend').textContent();
 assert.match(compactLegend,/乡镇市区最高票候选人.*共\s*12个乡镇市区领先/);
 assert.doesNotMatch(compactLegend,/按得票率着色|按得票数着色|按实际当选人统计/);
 assert.match(await exportSvg(page),/data-history-gradient-party="中国国民党"/);
 await page.locator('#historyCandidateScope').selectOption('candidate');assert.equal(await page.locator('#historyCandidate').isVisible(),true);
 await page.locator('#labels [data-label]').first().click();await page.locator('#historyResultDialog').waitFor({state:'visible'});
 assert.match(await page.locator('#historyDialogRows').textContent(),/蒋万安/);
});


test('2022 vote percentage and absolute-count maps have distinct color ranges and export labels',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('mayor');
 await page.locator('#historyCounty').selectOption({label:'台北市'});
 await page.locator('#historyScale').selectOption('town');
 assert.deepEqual(await page.locator('#historyMetric option').allTextContents(),
  ['各乡镇市区最高票候选人','得票率','得票数']);
 await openHistoryMapSettings(page);await page.locator('#historyMetric').selectOption('share');
 const share=await page.evaluate(()=>{
  const group=document.querySelector('#legend [data-history-gradient-party]');
  const rates=[...group.querySelectorAll('[data-history-rate-tick]')].map(x=>x.textContent);
  const votes=[...group.querySelectorAll('[data-history-vote-tick]')].map(x=>x.textContent);
  return{rates,votes,fill:document.querySelector('#regions [data-region="63000010"]')?.getAttribute('fill'),
   summary:document.querySelector('#historySummary').textContent,
   legend:document.querySelector('#legend').textContent,
   exportName:exportFilename(),
   range:document.querySelector('[data-history-rate-tick="1"]')?.textContent,
   stops:[...group.querySelectorAll('[data-band]')].map(node=>node.getAttribute('fill'))};
 });
 assert.equal(share.rates.length,11);
 assert.equal(share.votes.length,0);
 assert.deepEqual(share.rates,['0%','＜5','≥5','≥10','≥15','≥20','≥25','≥30','≥35','≥40','≥45']);
 assert.match(share.summary,/得票率分级/);
 assert.doesNotMatch(share.legend,/按得票率着色|按得票数着色/);
 assert.doesNotMatch(share.legend,/参考|中位数换算/);
 assert.match(share.exportName,/得票率/);
 assert.notEqual(share.fill,'#edf1e9');
 assert.equal(share.stops.length,share.rates.length);
 const shareExport=await exportSvg(page);
 assert.match(shareExport,/得票率/);
 assert.match(shareExport,/data-band="≥45%"/,'Export retains the actual dynamic upper band');
 assert.doesNotMatch(shareExport,/data-export-history-metadata|资料来源：|行政区边界版本：|历史数据架构版本：|按得票率着色/);
 await openHistoryMapSettings(page);await page.locator('#historyMetric').selectOption('votes');
 const votes=await page.evaluate(()=>{
  const group=document.querySelector('#legend [data-history-gradient-party]');
  const rates=[...group.querySelectorAll('[data-history-rate-tick]')].map(x=>x.textContent);
  const voteTicks=[...group.querySelectorAll('[data-history-vote-tick]')].map(x=>x.textContent);
  return{rates,voteTicks,fill:document.querySelector('#regions [data-region="63000010"]')?.getAttribute('fill'),
   summary:document.querySelector('#historySummary').textContent,legend:document.querySelector('#legend').textContent,
   exportName:exportFilename(),stops:[...group.querySelectorAll('[data-band]')].map(node=>node.getAttribute('fill'))};
 });
 assert.equal(votes.rates.length,0,'Vote-count map must not show a percentage axis');
 assert.equal(votes.voteTicks.length,6,'Vote-count legend uses absolute vote ticks');
 assert.equal(votes.voteTicks[0],'0票');
 assert.ok(votes.voteTicks.some(t=>Number(t.replace(/[^0-9]/g,''))>1000));
 assert.match(votes.summary,/得票数分级/);
 assert.doesNotMatch(votes.legend,/按得票率着色|按得票数着色/);
 assert.doesNotMatch(votes.legend,/参考|中位数换算/);
 assert.match(votes.legend,/蒋万安｜中国国民党\s*✓\s*当选（42\.29%）/,'A candidate summary keeps its verified overall share without adding a percent axis');
 assert.match(votes.exportName,/得票数/);
 assert.equal(votes.stops.length,6);
 assert.notEqual(votes.fill,'#edf1e9');
 assert.notEqual(share.fill,votes.fill,'Different vote bases must shade the same region differently');
 assert.notEqual(share.range,votes.voteTicks.at(-1));
 const voteExport=await exportSvg(page);
 assert.match(voteExport,/得票数/);
 assert.doesNotMatch(voteExport,/data-export-history-metadata|资料来源：|行政区边界版本：|历史数据架构版本：|按得票数着色/);
 assert.match(voteExport,/data-history-vote-tick/);
 assert.doesNotMatch(voteExport,/data-history-rate-tick/);
 assert.equal(await page.locator('#historyVoteUnit').count(),0);
});

test('Root URL opens the 2026 atlas directly without exposing a canvas or changing the URL',async t=>{
 const page=await pageFor(t);
 await page.addInitScript(()=>{
  if(location.hash)return;
  window.__firstVisibleMap=null;
  const observe=()=>{if(window.__firstVisibleMap)return;const map=document.querySelector('#mapWithKey'),regions=document.querySelector('#regions path[data-region]');
   if(map&&regions&&getComputedStyle(map).visibility==='visible')window.__firstVisibleMap={title:document.querySelector('#scopeTitle')?.textContent,history:document.querySelector('#categoryHistory')?.getAttribute('aria-selected')};};
  new MutationObserver(observe).observe(document,{subtree:true,childList:true,attributes:true});
 });
 await page.goto(base);
 await page.waitForFunction(()=>!document.documentElement.classList.contains('atlas-boot')&&window.History2022View?.routeReady({office:'mayor',year:2026}),null,{timeout:90000});
 assert.equal(new URL(page.url()).hash,'');
 assert.deepEqual(await page.evaluate(()=>({year:History2022View.year(),office:History2022View.office(),county:History2022View.routeSelection().county,level:History2022View.routeSelection().level,metric:History2022View.routeSelection().metric})),{year:2026,office:'mayor',county:'',level:'county',metric:'party'});
 assert.equal(await page.locator('#regions path[data-region]').count(),22);
 assert.equal(await page.locator('#categoryHistory').getAttribute('aria-selected'),'true');
 assert.equal(await page.locator('#mapSettings').isVisible(),false);
 assert.match(await page.evaluate(()=>window.__firstVisibleMap?.title||document.querySelector('#scopeTitle').textContent),/2026/);
 assert.equal(await page.locator('#insetFrames [data-inset="金门"] path').count(),1);
 for(const name of ['马祖','澎湖','乌坵'])assert.equal(await page.locator('#insetFrames [data-inset="'+name+'"] rect').count(),1);
});
test('A fresh visitor can open history and loads its resources only when needed',async t=>{
 const page=await pageFor(t);
 const loaded=()=>page.evaluate(()=>[...new Set(performance.getEntriesByType('resource').filter(entry=>/\/history-(?:2022\.js|legislative\.css)$/.test(new URL(entry.name).pathname)).map(entry=>entry.name))].length);
 assert.equal(await loaded(),0);
 await page.locator('#categoryHistory').click();
 await page.waitForFunction(()=>window.History2022View?.routeReady({office:'mayor',year:2026})&&!document.querySelector('#categoryHistory').hasAttribute('aria-busy'),null,{timeout:90000});
 const initial=await page.evaluate(()=>History2022View.routeSelection());
 assert.equal(initial.year,2026);assert.equal(initial.office,'mayor');assert.equal(initial.county,'');assert.equal(initial.level,'county');assert.equal(initial.view,'map');
 assert.equal(await page.locator('#historyYear').inputValue(),'2026');
 assert.equal(await page.locator('#regions path[data-region]').count(),22);
 assert.match(await page.locator('#scopeTitle').textContent(),/2026/);
 assert.equal(await page.locator('#categoryHistory').getAttribute('aria-selected'),'true');
 assert.equal(await page.locator('#historyControls').isVisible(),true);
 assert.equal(await loaded(),2);
 for(const asset of ['history-2022.js','history-legislative.css'])assert.equal(await page.locator('[data-history-asset="'+asset+'"][data-loaded="true"]').count(),1);
 await page.locator('#categoryFuture').click();
 assert.equal(await page.locator('#historyControls').isVisible(),false);
 assert.equal(await page.locator('#siteAbout').isVisible(),true);
 assert.equal(await page.locator('#siteAbout').evaluate(el=>el.tagName),'SECTION');
 assert.match(await page.locator('#siteAbout .about-credits').innerText(),/网页开发\s+Alex Wei\s+测试和推广\s+星夜长街/);
 assert.match(await page.locator('#siteAbout .about-sources').innerText(),/数据来源/);
 assert.equal(await page.locator('#siteUpdatedAt').count(),1);
 // Explicit old links must not be overridden by the default.
 await page.goto(base+'#/history/mayor/2022/台北市');
 await page.waitForFunction(()=>window.History2022View?.routeReady({office:'mayor',year:2022})&&History2022View.routeSelection().county==='台北市',null,{timeout:90000});
 await page.locator('#categoryFuture').click();
 await page.locator('#categoryHistory').click();
 await page.waitForFunction(()=>window.History2022View?.routeReady({office:'mayor',year:2022})&&History2022View.routeSelection().county==='台北市'&&!document.querySelector('#categoryHistory').hasAttribute('aria-busy'));
});
test('Nationwide council prediction uses a county picker and filters multi-seat candidates',async t=>{
 const page=await pageFor(t,{width:1440,height:920});
 await page.locator('#predictionOffice').selectOption('council');
 assert.ok((await page.locator('#canvas').boundingBox()).height>=900);
 assert.equal(await page.locator('#predictionCountyPicker option').count(),22);
 assert.equal(await page.evaluate(()=>{
  const county=document.getElementById('predictionCountyPicker'),district=document.getElementById('predictionRegion');
  return [...county.options].map(option=>option.value).reduce((sum,value)=>{
   county.value=value;county.dispatchEvent(new Event('change'));return sum+district.options.length;
  },0);
 }),221);
 await page.locator('#predictionCountyPicker').selectOption({label:'台北市'});
 assert.equal(await page.locator('#county').inputValue(),'');
 assert.ok(await page.locator('#predictionRegion option').count()<30);
 const target=await page.evaluate(()=>candidateDatabase.districts.find(d=>d.county==='台北市'&&d.type==='council'&&d.seats>4).id);
 await page.locator('#predictionRegion').selectOption(target);
 const picks=page.locator('#predictionRows input[type=checkbox]');
 await picks.first().focus();
 await page.keyboard.press('Space');
 assert.equal(await page.locator('#predictionRows input:focus').count(),1);
 assert.match(await page.locator('#predictionSelectionStatus').innerText(),/已选 1/);
 await page.locator('#predictionStatusFilter').selectOption('selected');
 assert.equal(await picks.count(),1);
 await page.locator('#predictionCandidateSearch').fill('无匹配字符串');
 assert.equal(await picks.count(),0);
 assert.match(await page.locator('#predictionSelectionStatus').innerText(),/无匹配候选人/);
 await page.keyboard.press('Escape');
 assert.equal(await page.locator('#predictionDialog').isVisible(),false);
});
test('All exported image titles and filenames preserve the office even with a custom title',async t=>{
 const page=await pageFor(t);
 const result=await page.evaluate(()=>{
  const results=[];state.title='我的判断';
  for(const office of ['mayor','council','township']){state.workspaceMode='prediction';state.predictionOffice=office;results.push({office,title:exportMapTitle(),file:exportFilename()})}
  for(const level of ['council','legislative','towns']){state.workspaceMode='free';state.level=level;results.push({level,title:exportMapTitle(),file:exportFilename()})}
  return results;
 });
 for(const row of result){const type={mayor:'县市长',council:'议员',township:'乡镇市区长',legislative:'立法机构区域民代',towns:'乡镇市区'}[row.office||row.level];assert.ok(row.title.includes(type));assert.ok(row.file.includes(type));assert.ok(row.title.includes('我的判断'))}
});
test('Image export candidate range switches between elected and all historical candidates',async t=>{
 const page=await pageFor(t);await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022&&document.querySelector('#historyLoadStatus').hidden);
 await openExportPreview(page);
 const winners=await page.evaluate(()=>History2022View.exportRows());
 assert.ok(winners.length>0&&winners.every(r=>r.elected));
 await page.locator('#previewCandidateScope').selectOption('all');
 const all=await page.evaluate(()=>History2022View.exportRows());
 assert.ok(all.length>winners.length&&all.some(r=>!r.elected));
 const fullSvg=await page.evaluate(()=>preparedExportSvg());
 const count=await page.evaluate(s=>new DOMParser().parseFromString(s,'image/svg+xml').querySelectorAll('[data-export-winner-entry]').length,fullSvg);
 assert.equal(count,all.length);
 await page.locator('#previewCandidateScope').selectOption('winners');
 const shortSvg=await page.evaluate(()=>preparedExportSvg());
 const selectedCount=await page.evaluate(s=>new DOMParser().parseFromString(s,'image/svg+xml').querySelectorAll('[data-export-winner-entry]').length,shortSvg);
 assert.equal(selectedCount,winners.length);
 await page.locator('#previewWinnerTable').uncheck();
 assert.equal(await page.locator('#previewCandidateScope').isDisabled(),true);
 const none=await page.evaluate(()=>preparedExportSvg());
 assert.doesNotMatch(none,/data-export-winner-entry/);
});
test('Candidate export range is persisted and full forecast roster includes candidates not predicted yet',async t=>{
 const page=await pageFor(t);
 await page.locator('#county').selectOption({value:'台北市'});
 await openExportPreview(page);
 await page.locator('#previewCandidateScope').selectOption('all');
 const data=await page.evaluate(()=>{
  const result=exportPredictionWinnerRows();
  return {count:result.length,withElection:result.filter(r=>r.allCandidates).length};
 });
 assert.ok(data.count>1&&data.count===data.withElection);
 const full=await download(page,'#previewExportSvg');
 assert.equal((full.match(/data-export-winner-entry=/g)||[]).length,data.count);
 await page.reload();
 await page.locator('#regions path[data-region]').first().waitFor();
 assert.equal(await page.evaluate(()=>state.exportSettings.candidateScope),'all');
});
test('Presidential deputy and lead names stay on one line in compact SVG table, at both candidate ranges',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('president');
 await page.waitForFunction(()=>History2022View.year()===2024);
 const years=['2020','2024'];
 for(const year of years){
  await page.locator('#historyYear').selectOption(year);
  await page.waitForFunction(y=>History2022View.year()===Number(y)&&History2022View.exportRows().length>0,year);
  for(const scope of ['all','winners']){
   const data=await page.evaluate(scope=>{
    state.exportSettings.candidateScope=scope;
    const rows=History2022View.exportRows(),pre=exportPredictionTableLayout(rows);
    const svg=preparedExportSvg();
    const doc=new DOMParser().parseFromString(svg,'image/svg+xml');
    const items=[...doc.querySelectorAll('[data-export-presidential-ticket]')];
    const ticketNames=items.map(el=>{
     const title=el.querySelector('[data-export-field="name"]');
     return{value:title?.textContent,spans:title?.querySelectorAll('tspan').length||0,
      badge:!!el.querySelector('[data-export-incumbent]')};
    });
    const full=doc.querySelector('[data-export-winner-table]>rect');
    const cols=pre.columns;
    return{count:rows.length,expected:rows.map(r=>r.name),ticketNames,
      columns:cols,compactHeight:Number(full?.getAttribute('height')),
      preHeight:pre.height,preRows:Math.max(...pre.columnEntries.map(column=>column.length)),font:pre.font,headerHeight:pre.tableHeaderHeight,
      width:Number(full?.getAttribute('width'))};
   },scope);
   assert.ok(data.count>=3,year+' '+scope+' has election candidates');
   assert.equal(data.ticketNames.length,data.count,year+' all entries are presidential tickets');
   assert.deepEqual(data.ticketNames.map(x=>x.value).sort(),data.expected.slice().sort(),year+' all names are preserved with vertical column ordering');
   assert.ok(data.ticketNames.every(x=>x.spans===1),year+' '+scope+' never splits lead and deputy names');
   assert.ok(data.ticketNames.every(x=>x.value.includes(' & ')),year+' keeps both candidates');
   assert.ok(data.headerHeight<=38&&data.font>=15,year+' table header is compact but legible');
   assert.ok(data.compactHeight<=data.preHeight,year+' final layout does not add unused height');
   assert.ok(data.compactHeight<80*data.preRows+80,year+' grouped columns remain compact without excessive padding');
  }
 }
});
test('Candidate export distinguishes constituency groups with sharper larger labels and tight columns',async t=>{
 const page=await pageFor(t);
 const layout=await page.evaluate(()=>{
  const districts=['台北市','台北市','台北市','新北市','新北市','新北市','高雄市','高雄市'];
  const rows=districts.map((district,i)=>({district,name:'候选人'+i,party:'中国国民党',
   gender:i%2?'男':'女',number:i+1,color:'#000099',incumbent:i===0?'现任':''}));
  const layout=exportPredictionTableLayout(rows),svg=svgEl('g');
  appendExportPredictionTable(svg,rows,0,layout);
  const dividers=[...svg.querySelectorAll('[data-export-district-divider]')];
  const accents=[...svg.querySelectorAll('[data-export-district-accent]')];
  const districtLabels=[...svg.querySelectorAll('[data-export-field="district"]')];
  const names=[...svg.querySelectorAll('[data-export-field="name"]')];
  const partyLabels=[...svg.querySelectorAll('[data-export-field="party"]')];
  const columnDistricts=layout.columnEntries.map(column=>column.map(entry=>entry.row.district));
  const independentHeight=layout.headingHeight+layout.tableHeaderHeight+Math.max(...layout.columnHeights)+11;
  const expectedDividers=columnDistricts.reduce((total,col)=>total+col
   .slice(1).filter((district,i)=>district!==col[i]).length,0);
  const intactConstituencies=[...new Set(districts)].every(district=>
   columnDistricts.filter(col=>col.includes(district)).length===1);
  return{gap:layout.gap,font:layout.font,dividers:dividers.length,accents:accents.length,
   expectedDividers,intactConstituencies,tableHeight:layout.height,independentHeight,
   dividerCoords:dividers.map(line=>[Number(line.getAttribute('x1')),Number(line.getAttribute('x2'))]),
   labels:districtLabels.map(el=>Number(el.getAttribute('font-size'))),
   names:names.map(el=>Number(el.getAttribute('font-size'))),
   parties:partyLabels.map(el=>Number(el.getAttribute('font-size'))),
   count:svg.querySelectorAll('[data-export-winner-entry]').length};
 });
 assert.equal(layout.count,8);
 assert.equal(layout.dividers,layout.expectedDividers,'one divider for each constituency transition in a column');
 assert.equal(layout.accents,layout.expectedDividers);
 assert.equal(layout.intactConstituencies,true,'same-district candidates stay in a single column');
 assert.equal(layout.tableHeight,layout.independentHeight,'height tracks the tallest independent column');
 assert.ok(layout.dividerCoords.every(([x1,x2])=>x2>x1+30));
 assert.ok(layout.font>=16&&layout.labels.every(v=>v>=15)&&layout.parties.every(v=>v>=15));
 assert.ok(layout.names.every(v=>v>=16));
 assert.ok(layout.gap<=5,'adjacent columns are closely spaced');
});
test('Council and township winner tables use the mayor design without losing long lists or numeric data',async t=>{
 const page=await pageFor(t);
 const result=await page.evaluate(()=>{
  const rows=Array.from({length:910},(_,i)=>({district:'第'+(i+1)+'选区',name:'测试候选人',party:'中国国民党',number:String(i+1),gender:i%2?'女':'男',color:'#000099',logo:logoFor(predictionParty('中国国民党')),incumbent:i%2?'现任':''}));
  return [rows.slice(0,65),rows.slice(0,204),rows,rows.slice(0,32).map(r=>({...r,local:true,estimated:true,votes:'12345',share:'45%',status:'预测领先'}))].map(rs=>{
   const root=svgEl('g'),layout=exportPredictionTableLayout(rs);appendExportPredictionTable(root,rs,0);
   return{rows:rs.length,polished:layout.polished,entries:root.querySelectorAll('[data-export-winner-entry]').length,height:layout.height,meta:root.querySelectorAll('[data-export-field="candidate-meta"]').length,headers:layout.headers,metrics:root.querySelectorAll('[data-export-field="votes"]').length};
  });
 });
 for(const r of result){assert.equal(r.polished,true);assert.equal(r.entries,r.rows);assert.equal(r.meta,r.rows);assert.ok(r.height<14000)}
 assert.ok(result[3].headers.includes('预测得票率'));assert.equal(result[3].metrics,32);
});

test('2022 council result filters, regional search and historical export',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>document.querySelector('#historySummary').textContent.includes('22席'));
 await page.locator('#historyOffice').selectOption('council');
 await page.locator('#historyCounty').selectOption({label:'台北市'});
 await openHistoryMapSettings(page);await page.locator('#historyMetric').selectOption('seats');
 assert.equal(await page.locator('#historyParty').isVisible(),true);
 await openHistoryMapSettings(page);await page.locator('#historyMetric').selectOption('share');
 await page.locator('#historyCandidateScope').selectOption('candidate');
 assert.ok(await page.locator('#historyCandidate option').count()>1);
 await page.locator('#historyViewCandidates').click();
 await page.locator('#historySearch').fill('王世坚');
 assert.equal(await page.locator('#historyResults tbody tr').count(),2);
  assert.equal(await page.locator('#historyResults tr.history-district-divider').count(),1);
 await openHistoryMapSettings(page);await page.locator('#historyMetric').selectOption('party');
 const svg=await exportSvg(page);
 assert.match(svg,/得票率/);
 assert.match(svg,/王世坚/);
 assert.equal((svg.match(/data-export-elected-mark="true"/g)||[]).length,61);
 const rows=await page.evaluate(()=>History2022View.exportRows().map(row=>({
  district:Number(row.district.match(/第(\d+)选举区/)[1]),votes:Number(row.votes.replaceAll(',',''))
 })));
 assert.equal(rows.length,61);
 assert.deepEqual([...new Set(rows.map(r=>r.district))],[1,2,3,4,5,6,7,8]);
 for(let i=1;i<rows.length;i++){
  const previous=rows[i-1],current=rows[i];
  assert.ok(previous.district<current.district||(previous.district===current.district&&previous.votes>=current.votes));
 }

});

test('2022 council constituency lists and CSV use 1, 2, 3 numeric ordering',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('council');
 await page.locator('#historyCounty').selectOption({label:'台北市'});
 await page.locator('#historyElectorate').selectOption('regional');
 await page.locator('#historyViewCandidates').click();
 const groups=await page.locator('#historyResults tr.history-district-divider th').allTextContents();
 const ids=groups.map(title=>Number((title.match(/第\s*0*(\d+)\s*选(?:举)?区/)||[])[1]));
 assert.ok(ids.length>2,'more than two constituency sections');
 assert.ok(ids.every(Number.isFinite),'all group headings have numbered constituencies');
 assert.equal(ids[0],1);
 assert.deepEqual(ids,[...ids].sort((a,b)=>a-b),'numeric order on candidate result table');
 const csvData=await page.evaluate(()=>HistoryWorkspace.historyCsv(HistoryWorkspace.result(),HistoryWorkspace.selection()));
 const csvDistricts=csvData.split('\r\n').slice(1).map(line=>Number((line.match(/"第\s*0*(\d+)\s*选(?:举)?区"/)||[])[1])).filter(Number.isFinite);
 assert.ok(csvDistricts.length>10);
 assert.equal(csvDistricts[0],1);
 assert.deepEqual(csvDistricts,[...csvDistricts].sort((a,b)=>a-b),'numeric order in CSV');
});

test('Historical office comes before year, and town-level mayor results mark the county-wide winner',async t=>{
  const page=await pageFor(t);await openHistory2022Fixture(page);
  assert.deepEqual(await page.locator('#historyOffice option').evaluateAll(nodes=>nodes.map(node=>node.value)),['president','legislative','mayor','council','township','governor','provincial-council','national-assembly']);
  assert.equal(await page.locator('#historyOffice').inputValue(),'mayor','explicit 2022 fixture remains selected');
  await page.locator('#historyOffice').selectOption('mayor');
  await page.waitForFunction(()=>History2022View.office()==='mayor'&&History2022View.year()===2022);
  const controls=await page.locator('#historyControls').evaluate(el=>[...el.querySelectorAll('select')].map(item=>item.id));
  assert.ok(controls.indexOf('historyOffice')<controls.indexOf('historyYear'));
  await page.locator('#historyCounty').selectOption({label:'台北市'});
  await page.locator('#historyScale').selectOption('town');
  await page.locator('#historyViewCandidates').click();
  await page.locator('#historySearch').fill('蒋万安');
  assert.ok(await page.locator('#historyResults img[alt="当选"]').count()>1);
  await page.locator('#historySearch').fill('');
  assert.ok(await page.locator('#historyResults tr.history-district-divider').count()>1);
  await page.locator('#historyViewOverview').click();
  const labels=await page.locator('#historyOverviewCards .history-overview-card span').allTextContents();
  for(const label of ['选举人数','投票率','有效率'])assert.ok(labels.includes(label),label);
  for(const label of ['选举时现任','女性候选人','女性当选人'])assert.equal(labels.includes(label),false,label);
});

test('2022 actual result overview has responsive metrics and turnout visualizations',async t=>{
 const page=await pageFor(t,{width:390,height:844});
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('mayor');
 await page.waitForFunction(()=>History2022View.office()==='mayor'&&History2022View.year()===2022);
 await page.locator('#historyCounty').selectOption({label:'台北市'});
 await page.locator('#historyViewOverview').click();
 await page.waitForFunction(()=>document.querySelectorAll('#historyOverviewCards .history-overview-card').length===9);
 const labels=await page.locator('#historyOverviewCards .history-overview-card > span').allTextContents();
 assert.deepEqual(labels,['选举人数','投票人数','投票率','有效票','无效票','有效率','候选人数','当选人数','当选率']);
 assert.equal(await page.locator('#historyOverviewCharts .history-chart-card').count(),3);
 assert.deepEqual(await page.locator('#historyOverviewCharts .history-chart-card h4').allTextContents(),
  ['投票参与','选票有效情况','候选与当选对比']);
 assert.equal(await page.locator('#historyOverviewCharts .history-chart-track').count(),2);
 assert.equal(await page.locator('#historyOverviewNote').isVisible(),false);
 const summary=await page.locator('#historyOverviewCards .history-overview-card > strong').allTextContents();
 assert.notEqual(summary[0],'暂无资料');
 assert.notEqual(summary[1],'暂无资料');
 assert.match(summary[2],/\d+\.\d{2}%/);
 assert.equal(summary[8],(100*Number(summary[7].replaceAll(',',''))/Number(summary[6].replaceAll(',',''))).toFixed(2)+'%');
 const layout=await page.evaluate(()=>{
  const visuals=document.querySelector('#historyOverviewCharts');
  const cards=[...visuals.querySelectorAll('.history-chart-card')];
  const r=visuals.getBoundingClientRect();
  return {width:r.width,childWidths:cards.map(c=>c.getBoundingClientRect().width),overflow:visuals.scrollWidth-visuals.clientWidth,
   cardsOnOneColumn:cards.every(c=>Math.abs(c.getBoundingClientRect().width-r.width)<2)};
 });
 assert.ok(layout.cardsOnOneColumn,'charts should stack on a narrow screen');
 assert.ok(layout.overflow<=2,'chart grid should not overflow horizontally');
});

test('Mobile historical results show candidate, party, votes and election mark before expanding details',async t=>{
 const page=await pageFor(t,{width:390,height:844});
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>document.querySelector('#historySummary').textContent.includes('22席'));
 await page.locator('#historyCounty').selectOption({label:'台北市'});
 await page.locator('#historyViewCandidates').click();
 const list=page.locator('#historyResults table');
 assert.deepEqual(await list.locator('thead th:visible').allTextContents(),['候选人','政党','得票数','当选','详情']);
 await list.locator('tbody details summary').first().click();
 assert.match(await list.locator('tbody details[open]').innerText(),/得票率/);

 await page.locator('#regions [data-region="63000"]').press('Enter');
 const dialog=page.locator('#historyResultDialog');
 assert.match(await dialog.locator('h2').textContent(),/台北市 · 2022年 市长选举结果/);
 const headers=dialog.locator('thead th:visible');
 assert.deepEqual(await headers.allTextContents(),['候选人','政党','得票数','当选','详情']);
 const row=dialog.locator('.history-elected-row');
 assert.equal(await row.locator('td:visible').first().textContent(),'蒋万安');
 const mark=row.getByRole('img',{name:'当选',exact:true});
 await mark.evaluate(el=>el.decode());
 assert.equal(await mark.isVisible(),true);
 const wrap=dialog.locator('.history-table-wrap');
 assert.ok(await wrap.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 await row.locator('details summary').click();
 const details=row.locator('details[open]');
 assert.equal(await details.isVisible(),true);
 assert.deepEqual(await details.locator('dt').allTextContents(),['号次','性别','选举时现任','得票率']);
 assert.equal(await details.locator('dd').nth(1).textContent(),'男');
});

test('Map supports skipping and has one tab stop with directional navigation',async t=>{
 const page=await pageFor(t);
 const entry=page.locator('#regions [tabindex="0"]');
 assert.equal(await entry.count(),1);
 await entry.focus();
 const before=await entry.getAttribute('data-region');
 await page.keyboard.press('ArrowDown');
 assert.notEqual(await entry.getAttribute('data-region'),before);
 assert.equal(await entry.count(),1);
 assert.equal(await entry.evaluate(el=>el===document.activeElement),true);
 await page.keyboard.press('Tab');
 assert.equal(await page.locator('#regions :focus').count(),0);
 await page.locator('#skipMap').focus();
 await page.keyboard.press('Enter');
 assert.equal(await page.locator('#afterMap').evaluate(el=>el===document.activeElement),true);
});

test('Historical result windows share prediction drag and resize controls',async t=>{
 const page=await pageFor(t,{width:1200,height:950});
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>document.querySelector('#historySummary').textContent.includes('22席'));
 await page.locator('#regions [data-region="63000"]').press("Enter");
 const dialog=page.locator('#historyResultDialog');
 const before=await dialog.boundingBox();
 const move=dialog.locator('.floating-dialog-move');
 await move.press('ArrowRight');
 assert.equal((await dialog.boundingBox()).x,before.x+10);
 assert.equal(await dialog.locator('[data-dialog-resize]').count(),4);
 await dialog.locator('[data-dialog-resize="se"]').press('ArrowRight');
 assert.equal((await dialog.boundingBox()).width,before.width+10);
 await dialog.getByRole('button',{name:'关闭历史结果'}).click();
 assert.equal(await dialog.isVisible(),false);
});


test('Presidential history loads real 2024 and 1996 shards, navigates historical county geometry and restores 2022',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('president');
 await page.waitForFunction(()=>window.History2022View?.office()==='president'&&
  window.History2022View?.year()===2024&&
  document.querySelector('#historySummary').textContent.includes('22个'),{timeout:30000});
 assert.equal(await page.locator('#historyYear option').count(),8);
 assert.equal(await page.locator('#historyYear').inputValue(),'2024');
 assert.equal(await page.locator('#historyCounty option').count(),23);
 assert.equal(await page.locator('#regions path[data-region]').count(),22);
 await openHistoryMapSettings(page);await page.locator('#historyMetric').selectOption('share');
 await page.locator('#historyCandidateScope').selectOption('candidate');
 assert.equal(await page.locator('#historyCandidate option').count(),3,'One presidential ticket per candidate, not one per county');
 await page.locator('#historyYear').selectOption('1996');
 await page.waitForFunction(()=>window.History2022View?.office()==='president'&&window.History2022View?.year()===1996&&
  document.querySelector('#historySummary').textContent.includes('25个'),{timeout:30000});
 assert.equal(await page.locator('#historyCounty option').count(),26);
 await page.locator('#historyScale').selectOption('town');
 await page.locator('#historyCounty').selectOption({label:'台南市'});
 await page.waitForFunction(()=>History2022View.items().some(f=>f.name==='中区、西区（合并）'));
 assert.match(await page.locator('#historySummary').textContent(),/6个乡镇市区 · 24条候选人记录/);
 await openHistoryMapSettings(page);await page.locator('#historyMetric').selectOption('share');
 const normalized=await page.evaluate(()=>HistoryWorkspace.selection());
 assert.equal(normalized.year,1996);
 assert.equal(normalized.office,'president');
 assert.equal(normalized.level,'town');
 assert.equal(normalized.metric,'share');
 const csv=await download(page,'#historyExportCsv');
 assert.match(csv,/中区/);assert.match(csv,/西区/);
 assert.match(csv,/台湾地区领导人/);
 assert.match(csv,/正职性别/);
 assert.match(csv,/副职性别/);
 assert.match(csv,/王清峰/);
 await page.locator('#historyCounty').selectOption('');
 await page.locator('#historyScale').selectOption('district');
 const historicalSvg=await exportSvg(page);
 assert.match(historicalSvg,/1996 台湾地区领导人选举结果/);
 assert.match(historicalSvg,/李登辉 &amp; 连战/);
 assert.doesNotMatch(historicalSvg,/2022 实际选举结果/);
 const historicalTable=await page.evaluate(source=>{
  const doc=new DOMParser().parseFromString(source,'image/svg+xml');
  const content=doc.querySelector('[data-export-winner-table]')?.textContent||'';
  return {name:content.includes('李登辉 & 连战'),sex:content.includes('男 / 男'),repeat:content.includes('2022 实际选举结果')};
 },historicalSvg);
 assert.equal(historicalTable.name,true);
 assert.equal(historicalTable.sex,true);
 assert.equal(historicalTable.repeat,false);
 await page.locator('#historyOffice').selectOption('mayor');
 await page.waitForFunction(()=>History2022View.office()==='mayor'&&History2022View.year()===2022&&
  History2022View.items().length===22);
 assert.match(await page.locator('#historySummary').textContent(),/22个县市/);
 assert.deepEqual(await page.locator('#historyYear option').allTextContents(),[...(await page.evaluate(()=>window.HISTORY_2026_RESULTS_AVAILABLE===true)?['2026']:[]),'2022','2018','2014','2009/2010','2005/2006','2001/2002','1997/1998','1993/1994','1989']);
 assert.equal(await page.locator('#historyYear').inputValue(),'2022');
});


test('Historical county selectors exclude every neighboring district and draw only pre-merger county borders',async t=>{
 const page=await pageFor(t,{width:1440,height:920});
 const officeOptions=await page.locator('#historyOffice option').allTextContents();
 assert.equal(officeOptions[0],'台湾地区领导人','presidential office goes first');
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('president');
 await page.locator('#historyYear').selectOption('2008');
 await page.waitForFunction(()=>History2022View.office()==='president'&&History2022View.year()===2008&&History2022View.items()?.length===25);
 assert.equal(await page.locator('#historyCounty option').count(),26);
 const expectedCounts={'台中市':8,'台中县':21,'台南市':6,'台南县':31,'高雄市':11,'高雄县':27};
 const seen={};
 for(const [name,count] of Object.entries(expectedCounts)){
  await page.locator('#historyCounty').selectOption({label:name});
  const countyMap=await page.evaluate(()=>{
   const items=History2022View.items(),scope=document.querySelector('#historyCounty').value;
   const paths=[...document.querySelectorAll('#regions path[data-region]')];
   const borders=[...document.querySelectorAll('#districtBorders path[data-shared-boundary="counties"]')];
   // An isolated county uses its closed outline; the township view below uses the shared mesh.
   const expected=History2022View.historicalCountyFeatures().find(f=>(f.county||f.name)===scope)?.d;
   const own=History2022View.historicTownFeatures().filter(f=>f.county===scope);
   const sourceIds=own.map(f=>f.sourceId);
   return{county:scope,shapes:items.length,pathIds:paths.map(p=>p.getAttribute('data-region')),
    itemIds:items.map(f=>f.id),memberCount:items[0]?.memberCount,
    sources:sourceIds,uniqueSources:new Set(sourceIds).size,
    actualBorder:borders.length===1?borders[0].getAttribute('d'):null,expectedBorder:expected||null};
  });
  assert.equal(countyMap.county,name);
  assert.equal(countyMap.shapes,1,'one historical county polygon should appear: '+name);
  assert.deepEqual(countyMap.pathIds,countyMap.itemIds,'no modern county or neighbor polygon is present');
  assert.equal(countyMap.memberCount,count,name+' historical district count');
  assert.equal(countyMap.sources.length,count,name+' source district count');
  assert.equal(countyMap.uniqueSources,count,name+' each district used once');
  assert.ok(countyMap.actualBorder?.length>100,name+' has visible boundary outline');
  assert.equal(countyMap.actualBorder,countyMap.expectedBorder,name+' border must be derived from historical county, not modern merged county');
  seen[name]=new Set(countyMap.sources);
  await page.locator('#historyScale').selectOption('town');
  const townMap=await page.evaluate(()=>{
   const scope=document.querySelector('#historyCounty').value;
   const items=History2022View.items();
   const ids=[...document.querySelectorAll('#regions path[data-region]')].map(p=>p.dataset.region);
   const border=document.querySelector('#borders path[data-shared-boundary="counties"]')?.getAttribute('d');
   return{count:items.length,foreign:items.filter(f=>f.county!==scope).map(f=>f.name),
    ids,expectedIds:items.map(f=>f.id),boundary:border,
    expectedBoundary:sharedBoundaryGeometry(History2022View.historicTownFeatures(),true,true).byCounty[scope]};
  });
  assert.equal(townMap.count,count,'only '+name+' townships should be visible');
  assert.deepEqual(townMap.foreign,[],'no outside district is in '+name+' map');
  assert.deepEqual(townMap.ids,townMap.expectedIds,'DOM shows exactly the selected county towns');
  assert.equal(townMap.boundary,townMap.expectedBoundary,'township map county outline matches historical county');
  await page.locator('#historyScale').selectOption('district');
 }
 for(const name of ['台中','台南','高雄']){
  const city=seen[name+'市'],county=seen[name+'县'];
  assert.ok([...city].every(id=>!county.has(id)),name+' old city must exclude every old county township');
 }
 await page.locator('#historyCounty').selectOption({label:'台中市'});
 await page.locator('#historyScale').selectOption('town');
 const extent=await page.evaluate(()=>{
  const historic=geometryLayout(History2022View.items(),true).scale;
  const merged=geometryLayout(data.counties.filter(f=>f.name==='台中市'),true).scale;
  return{historic,merged};
 });
 assert.ok(extent.historic>extent.merged*2,'old city map must fit to old city extent, not large modern Taichung');
});

test('Presidential map legends identify president and running mate in screen and exported SVG',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('president');
 await page.waitForFunction(()=>History2022View.office()==='president'&&History2022View.year()===2024&&document.querySelector('#legend').textContent.includes('赖清德 & 萧美琴'));
 let legend=await page.locator('#legend').textContent();
 assert.match(legend,/赖清德 & 萧美琴｜民主进步党/);
 assert.match(legend,/侯友宜 & 赵少康｜中国国民党/);
 const svg=await exportSvg(page);
 assert.match(svg,/赖清德 &amp; 萧美琴｜民主进步党/);
 await page.locator('#historyYear').selectOption('1996');
 await page.waitForFunction(()=>History2022View.year()===1996&&document.querySelector('#legend').textContent.includes('李登辉 & 连战'));
 legend=await page.locator('#legend').textContent();
 assert.match(legend,/李登辉 & 连战｜中国国民党/);
 await openHistoryMapSettings(page);await page.locator('#historyMetric').selectOption('share');
 const gradient=page.locator('#legend [data-history-gradient-party]');
 assert.ok(await gradient.count()>0);
 assert.ok((await gradient.allTextContents()).some(text=>text.includes(' & ')),'vote-gradient legend also uses presidential ticket names');
 const votesSvg=await exportSvg(page);
 assert.match(votesSvg,/李登辉 &amp; 连战/);
});

test('2022 mayor legend shows candidate name only in a specific county and stays in SVG exports',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('mayor');
 assert.doesNotMatch(await page.locator('#legend').textContent(),/蒋万安/,'nationwide county mayor party map remains party-only');
 await page.locator('#historyCounty').selectOption({label:'台北市'});
 let legend=await page.locator('#legend').textContent();
 assert.match(legend,/蒋万安｜中国国民党\s*✓\s*当选\s*1席\s*·\s*42\.29%/);
 assert.match(await exportSvg(page),/蒋万安｜中国国民党/);
 await openHistoryMapSettings(page);await page.locator('#historyMetric').selectOption('share');
 legend=await page.locator('#legend').textContent();
 assert.match(legend,/蒋万安｜中国国民党/);
 assert.match(await exportSvg(page),/蒋万安｜中国国民党/);
 await page.locator('#historyScale').selectOption('town');
 assert.ok((await page.locator('#legend').textContent()).includes('｜'),'township-leading candidate names are shown when county selected');
 await page.locator('#historyCounty').selectOption({label:'新北市'});
 assert.ok((await page.locator('#legend').textContent()).includes('｜'),'name remains after selecting a different county');
 await page.locator('#historyCounty').selectOption('');
 await page.locator('#historyScale').selectOption('district');
 assert.doesNotMatch(await page.locator('#legend').textContent(),/｜/,'nationwide county mayor legend returns to party only');
});


test('County, township and constituency boundaries maintain visual hierarchy across map modules and export',async t=>{
 const page=await pageFor(t,{width:1440,height:920});
 const inspect=async selector=>page.locator(selector).first().evaluate(path=>({
  color:path.getAttribute('stroke'),width:Number(path.getAttribute('stroke-width'))
 }));
 const expected={
  county:{color:'#B6C5BE',width:1.2},
  district:{color:'#A7B8B1',width:0.9},
  town:{color:'#CAD5CF',width:0.6}
 };
 // County-only maps show the bold county tier, including coastlines in one-county mode.
 assert.equal(await page.evaluate(()=>state.level),'counties');
 assert.deepEqual(await inspect('#districtBorders path'),expected.county);
 assert.equal(await page.locator('#countyBoundaryColor').inputValue(),expected.county.color.toLowerCase());
 assert.equal(await page.locator('#countyBoundaryWidth').inputValue(),'1.2');
 await page.locator('#showCountyBoundaries').uncheck();assert.equal((await inspect('#districtBorders path')).width,0);
 await page.locator('#showCountyBoundaries').check();assert.deepEqual(await inspect('#districtBorders path'),expected.county);
 await page.locator('#county').selectOption({label:'台北市'});
 assert.deepEqual(await inspect('#districtBorders path'),expected.county);
 // Township maps use finer internal outlines and retain a stronger parent county line.
 await page.locator('#predictionScale').selectOption('overlay');
 assert.equal(await page.evaluate(()=>state.level),'towns');
 assert.deepEqual(await inspect('#districtBorders path'),expected.town);
 assert.deepEqual(await inspect('#borders path'),expected.county);
 assert.equal(await page.locator('#townBoundaryColor').inputValue(),expected.town.color.toLowerCase());
 assert.equal(await page.locator('#townBoundaryWidth').inputValue(),'0.6');
 await page.locator('#showTownBoundaries').uncheck();assert.equal((await inspect('#districtBorders path')).width,0);assert.deepEqual(await inspect('#borders path'),expected.county);
 await page.locator('#showTownBoundaries').check();assert.deepEqual(await inspect('#districtBorders path'),expected.town);
 const source=await exportSvg(page);
 const exported=await page.evaluate(source=>{
  const doc=new DOMParser().parseFromString(source,'image/svg+xml');
  const line=selector=>{
   const path=doc.querySelector(selector);
   return path?{color:path.getAttribute('stroke'),width:Number(path.getAttribute('stroke-width'))}:null;
  };
  return{town:line('[data-shared-boundary="towns"]'),county:line('[data-shared-boundary="counties"]')};
 },source);
 assert.deepEqual(exported,{town:expected.town,county:expected.county},'exported vector must retain screen stroke colors and widths');
 // Electorate maps use the intermediate tier; their county boundaries remain prominent.
 await page.locator('#predictionOffice').selectOption('council');
 await page.locator('#county').selectOption({label:'台北市'});
 assert.equal(await page.evaluate(()=>state.level),'council');
 assert.deepEqual(await inspect('#districtBorders path'),expected.district);
 assert.deepEqual(await inspect('#borders path'),expected.county);
 assert.equal(await page.locator('#boundaryWidth').inputValue(),'0.9');
 await page.locator('#showDistrictBoundaries').uncheck();assert.equal((await inspect('#districtBorders path')).width,0);assert.deepEqual(await inspect('#borders path'),expected.county);
 await page.locator('#showDistrictBoundaries').check();assert.deepEqual(await inspect('#districtBorders path'),expected.district);
 // A manually changed township style never changes the county tier.
 await page.locator('#predictionOffice').selectOption('mayor');
 await page.locator('#predictionScale').selectOption('overlay');
 await page.locator('#townBoundaryColor').evaluate(input=>{
  input.value='#849f91';input.dispatchEvent(new Event('input',{bubbles:true}));
 });
 assert.equal(await page.evaluate(()=>state.townBorderColor),'#849f91');
 assert.equal(await page.evaluate(()=>state.countyBorderColor),expected.county.color);
 assert.equal((await inspect('#districtBorders path')).color,'#849f91');
 // The free-coloring workspace uses the same outline settings.
 await page.locator('#categoryFuture').click();
 await page.locator('#townLevel').click();
 await page.locator('#county').selectOption({label:'台北市'});
 assert.deepEqual(await inspect('#borders path'),expected.county);
 assert.equal((await inspect('#districtBorders path')).color,'#849f91');
 // Historical county-only maps reuse the county line, including pre-2010 boundaries.
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('president');
 await page.locator('#historyYear').selectOption('2008');
 await page.waitForFunction(()=>History2022View.office()==='president'&&History2022View.year()===2008&&History2022View.items()?.length===25);
 await page.locator('#historyCounty').selectOption({label:'台中县'});
 assert.deepEqual(await inspect('#districtBorders path[data-historical-county-outline="true"]'),expected.county);
 await page.locator('#historyScale').selectOption('town');
 assert.equal((await inspect('#districtBorders path')).color,'#849f91');
 assert.deepEqual(await inspect('#borders path'),expected.county);
});


test('2502 wording policy covers live UI, SVG image export and 2026/2022 CSV downloads',async t=>{
 const page=await pageFor(t,{width:1440,height:920});
 const source=await page.locator('#siteAbout .about-sources').textContent();
 assert.match(source,/台湾地区选举事务主管机构/);
 assert.doesNotMatch(source,/中选会/);
 await page.locator('#categoryFuture').click();
 await page.waitForFunction(()=>document.querySelector('#palette')?.textContent.includes('“时代力量”'));
 assert.equal(await page.evaluate(()=>partyMatch('“时代力量”')?.id),'npp');
 await page.waitForFunction(()=>document.querySelector('#palette')?.textContent.includes('“台湾团结联盟”'));
 assert.equal(await page.evaluate(()=>partyMatch('“台湾团结联盟”')?.id),'tsu');
 assert.equal(await page.evaluate(()=>partyMatch('“台联党”')?.id),'tsu');
 assert.equal(await page.evaluate(()=>PARTY_PRESETS.find(p=>p.id==='tsu')?.name),'台湾团结联盟');
 assert.equal(await page.evaluate(()=>PARTY_PRESETS.find(p=>p.id==='npp')?.name),'时代力量','source identity remains unchanged');
 await page.evaluate(()=>document.querySelector('#directoryDialog').showModal());
 await page.locator('#directoryOffice').selectOption('council');
 await page.locator('#directoryCounty').selectOption({label:'台北市'});
 const directory=await download(page,'#downloadCandidateData');
 assert.match(directory,/少数民族/,'directory CSV has normalized electorate scope');
 assert.doesNotMatch(directory,/原住民|中选会|总统|全国/,'directory CSV contains no unnormalized election terminology');
 await page.locator('#closeDirectory').click();
 // Validate SVG/PNG serialization path, including user-provided image captions.
 await page.evaluate(()=>{
  state.title='中选会总统选举';
  state.exportSettings.note='平地原住民、时代力量及全台 · 含离岛';
  render();
 });
 const svg=await exportSvg(page);
 const svgText=await page.evaluate(svg=>new DOMParser().parseFromString(svg,'image/svg+xml').documentElement.textContent,svg);
 assert.match(svgText,/台湾地区选举事务主管机构台湾地区领导人选举/);
 assert.match(svgText,/“时代力量”/);
 assert.doesNotMatch(svgText,/原住民|中选会|总统|全台 · 含离岛/);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('council');
 await page.waitForFunction(()=>History2022View.office()==='council'&&document.querySelector('#historySummary')?.textContent.includes('个'));
 const historical=await download(page,'#historyExportCsv');
 assert.match(historical,/"县市","选区"/);
 assert.doesNotMatch(historical,/原住民|中选会|总统|全国/,'historical CSV uses normalized labels while source remains archived');
});


test('Historical council overview switches all regions, counties and individual districts',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('council');
 await page.locator('#historyCounty').selectOption({label:'高雄市'});
 await page.locator('#historyViewOverview').click();
 const scope=page.locator('#historyOverviewScope'),county=page.locator('#historyOverviewCounty'),area=page.locator('#historyOverviewContest');
 assert.deepEqual(await scope.locator('option').allTextContents(),['所有县市','县市','议员选区','乡镇市区']);
 assert.equal(await scope.inputValue(),'county');
 assert.equal(await county.inputValue(),'高雄市');
 assert.equal(await area.isVisible(),false);
 let data=await page.evaluate(()=>({count:HistoryWorkspace.result().contests.length,title:document.querySelector('#historyOverviewTitle').textContent}));
 assert.ok(data.count>1);assert.match(data.title,/高雄市/);
 await scope.selectOption('district');
 assert.equal(await area.isVisible(),true);
 const first=area.locator('option').first();
 const contestId=await first.getAttribute('value'),label=await first.innerText();
 assert.ok(contestId&&label.includes('高雄市'));
 await area.selectOption(contestId);
 const scoped=await page.evaluate(()=>({
  title:document.querySelector('#historyOverviewTitle').textContent,
  detail:document.querySelector('#historyOverviewDescription').textContent,
  contests:HistoryWorkspace.result().contests,
  overview:HistoryWorkspace.overview(),
  selected:HistoryWorkspace.selectedOverviewContest(),
  metrics:[...document.querySelectorAll('#historyOverviewCards strong')].map(n=>n.textContent)
 }));
 assert.equal(scoped.selected,contestId);
 assert.equal(scoped.contests.length,1);
 assert.ok(scoped.title.includes(scoped.contests[0].district_name),scoped.title);
 assert.match(scoped.detail,/当前统计范围：高雄市/);
 assert.equal(scoped.overview.registeredVoters,scoped.contests[0].registered_voters);
 assert.equal(scoped.overview.ballotsCast,scoped.contests[0].ballots_cast);
 assert.ok(scoped.metrics.slice(0,6).every(value=>!value.includes('暂无资料')));
 await scope.selectOption('all');
 const all=await page.evaluate(()=>({
  title:document.querySelector('#historyOverviewTitle').textContent,
  counties:[...new Set(HistoryWorkspace.result().contests.map(c=>c.county_name))],
  records:HistoryWorkspace.result().contests.length
 }));
 assert.match(all.title,/所有县市/);
 assert.ok(all.counties.includes('金门县')&&all.counties.includes('连江县'));
 assert.ok(all.records>100);
 assert.equal(await county.isVisible(),false);
 assert.equal(await area.isVisible(),false);
});
test('Council headline figures sum separate electorates but charts preserve three groups',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('council');
 await page.locator('#historyViewOverview').click();
 const numbers=await page.evaluate(()=>{
  const overview=HistoryWorkspace.overview();
  const sum=key=>overview.turnoutGroups.reduce((a,b)=>a+b[key],0);
  return{groups:overview.turnoutGroups.map(g=>g.electorate),
   registered:overview.registeredVoters,expectedRegistered:sum('registeredVoters'),
   ballots:overview.ballotsCast,expectedBallots:sum('ballotsCast'),
   valid:overview.validVotes,expectedValid:sum('validVotes'),
   invalid:overview.invalidVotes,expectedInvalid:sum('invalidVotes'),
   rate:overview.turnout,expectedRate:sum('ballotsCast')/sum('registeredVoters')*100,
   cards:[...document.querySelectorAll('#historyOverviewCards strong')].map(x=>x.textContent),
   charts:[...document.querySelectorAll('#historyOverviewCharts h4')].map(x=>x.textContent),
   note:document.querySelector('#historyOverviewNote')?.textContent};
 });
 assert.deepEqual(numbers.groups,['regional','plains','mountain']);
 for(const pair of [['registered','expectedRegistered'],['ballots','expectedBallots'],
  ['valid','expectedValid'],['invalid','expectedInvalid']])assert.equal(numbers[pair[0]],numbers[pair[1]]);
 assert.equal(numbers.rate.toFixed(6),numbers.expectedRate.toFixed(6));
 assert.ok(numbers.cards.slice(0,6).every(value=>value!=='按类别分别统计'&&value!=='暂无资料'));
 assert.deepEqual(numbers.charts,['区域议员','平地少数民族议员','山地少数民族议员','候选与当选对比']);
 assert.match(numbers.note,/未跨类别去重.*可能被重复计入.*分别统计，不合并/);
});
test('2024 presidential county overview fills voter turnout from reconciled county records',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('president');
 await page.waitForFunction(()=>History2022View.year()===2024&&HistoryWorkspace.result()?.contests?.length===22);
 await page.locator('#historyCounty').selectOption({label:'台北市'});
 await page.locator('#historyViewOverview').click();
 const scoped=await page.evaluate(()=>({
  title:document.querySelector('#historyOverviewTitle').textContent,
  rows:HistoryWorkspace.result().contests.length,
  data:HistoryWorkspace.overview(),
  metrics:[...document.querySelectorAll('#historyOverviewCards strong')].map(e=>e.textContent)
 }));
 assert.match(scoped.title,/2024年.*台北市/);
 assert.equal(scoped.rows,1);
 assert.equal(scoped.data.registeredVoters,2090062);
 assert.equal(scoped.data.ballotsCast,1552592);
 assert.equal(scoped.data.invalidVotes,10581);
 assert.ok(scoped.metrics.slice(0,6).every(value=>!value.includes('暂无资料')));
});


test('Presidential, mayor and township overviews expose all/county/town levels without guessed local turnout',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 for(const office of ['president','mayor','township']){
  await page.locator('#historyOffice').selectOption(office);
  await page.waitForFunction(office=>History2022View.office()===office,office);
  if(await page.locator('#historyOverviewPanel').isHidden())await page.locator('#historyViewOverview').click();
  const scope=page.locator('#historyOverviewScope'),county=page.locator('#historyOverviewCounty'),area=page.locator('#historyOverviewContest');
  assert.deepEqual(await scope.locator('option').evaluateAll(opts=>opts.map(o=>o.value)),['all','county','town']);
  await scope.selectOption('all');
  const all=await page.evaluate(()=>({
   counties:[...new Set(HistoryWorkspace.result().contests.map(c=>c.county_name))],
   count:HistoryWorkspace.result().contests.length}));
  assert.ok(all.count>1);
  if(office!=='township')assert.ok(all.counties.includes('金门县')&&all.counties.includes('连江县'));
  await scope.selectOption('county');
  const countyLabel=office==='township'?'金门县':'台北市';
  // UI wording may show "金门"/"马祖", but option values retain the
  // canonical election county IDs; select by value rather than visible label.
  const countyOptions=await county.locator('option').evaluateAll(nodes=>nodes.map(x=>x.value));
  assert.ok(countyOptions.includes(countyLabel),office+' missing '+countyLabel+
   ' scope values: '+JSON.stringify(countyOptions.slice(0,25)));
  await county.selectOption(countyLabel);
  assert.equal(await page.evaluate(()=>new Set(HistoryWorkspace.result().contests.map(c=>c.county_name)).size),1);
  await scope.selectOption('town');
  assert.equal(await area.isVisible(),true);
  const choicesCount=await area.locator('option').count();
  const detail=await page.evaluate(()=>({
   scope:HistoryWorkspace.selectedOverviewScope(),
   historyOffice:History2022View.office(),
   items:History2022View.allTowns?.().slice(0,2),
   countyOptions:[...document.querySelector('#historyOverviewCounty').options].map(x=>x.value).slice(0,6),
   resultCount:HistoryWorkspace.result()?.contests?.length
  }));
  assert.ok(choicesCount>0,office+' has no town options: '+JSON.stringify(detail));
  const local=await page.evaluate(()=>({
   selection:HistoryWorkspace.selectedOverviewScope(),
   data:HistoryWorkspace.overview(),
   contests:HistoryWorkspace.result().contests.length,
   title:document.querySelector('#historyOverviewTitle').textContent}));
  assert.equal(local.selection.scope,'town');
  assert.match(local.title,office==='township'?/金门(?:县)?/:/台北市/);
  assert.ok(local.contests>=1);
  if(office==='president'){
   // Newly sourced, CEC-reconciled presidential township figures are now
   // available instead of the previous deliberately unfilled placeholders.
   assert.ok(Number.isInteger(local.data.registeredVoters)&&local.data.registeredVoters>0,
    'presidential local registered voters come from validated CEC profiles');
   assert.ok(Number.isInteger(local.data.ballotsCast)&&local.data.ballotsCast>0);
   assert.ok(Number.isInteger(local.data.invalidVotes)&&local.data.invalidVotes>=0);
   assert.equal(local.data.validVotes+local.data.invalidVotes,local.data.ballotsCast);
  }else if(office==='mayor'){
   // All 366 regular 2022 mayoral wards now have official CEC elprof
   // voter/ballot totals; only the separate Chiayi rerun retains nulls.
   assert.ok(Number.isInteger(local.data.registeredVoters)&&local.data.registeredVoters>0);
   assert.ok(Number.isInteger(local.data.ballotsCast)&&local.data.ballotsCast>0);
   assert.ok(Number.isInteger(local.data.invalidVotes)&&local.data.invalidVotes>=0);
   assert.equal(local.data.validVotes+local.data.invalidVotes,local.data.ballotsCast);
   assert.ok(local.data.validVotes>0);
  }else{
   assert.ok(Number.isInteger(local.data.registeredVoters));
   assert.ok(Number.isInteger(local.data.ballotsCast));
  }
  await scope.selectOption('all');
  // Switching office preserves its loaded snapshot but resets geographic controls.
 }
});


test('Ten legislative history years expose data and real historical electoral maps',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('legislative');
 await page.waitForFunction(()=>History2022View.office()==='legislative'&&History2022View.year()===2024&&History2022View.snapshot()?.rows?.length>0,{timeout:20000});
 assert.ok(await page.evaluate(()=>History2022View.items().length>=22),'nationwide county map renders');
 await page.locator('#historyElectorate').selectOption('party');
 await page.waitForFunction(()=>document.querySelector('#historyScale').value==='county');
 assert.ok(await page.evaluate(()=>History2022View.items().some(f=>f.county==='金门县')&&History2022View.items().some(f=>f.county==='连江县')),'outer islands are available');
 await page.locator('#historyYear').selectOption('2004');
 await page.waitForFunction(()=>History2022View.year()===2004&&History2022View.snapshot()?.year===2004,{timeout:20000});
 assert.ok((await page.locator('#historyElectorate option').allTextContents()).includes('不分区民代'));
 await page.locator('#historyElectorate').selectOption('regional');
 await page.waitForFunction(()=>History2022View.items().length>20);
 await openHistoryMapSettings(page);await page.locator('#historyMetric').selectOption('seats');
 assert.equal(await page.locator('#historyMetric').inputValue(),'seats','older multi-member races retain party seat maps');
 await page.locator('#historyYear').selectOption('1992');
 await page.waitForFunction(()=>History2022View.year()===1992&&History2022View.snapshot()?.year===1992,{timeout:20000});
 await page.locator('#historyElectorate').selectOption('party');
 assert.equal(await page.locator('#historyScale').inputValue(),'county','1992 derived party votes have an all-area county map');
 assert.ok(await page.evaluate(()=>History2022View.items().length>=22));
 await page.locator('#historyOffice').selectOption('mayor');
 await page.waitForFunction(()=>History2022View.office()==='mayor'&&History2022View.year()===2022);
 const officialOrder=['台北市','新北市','桃园市','台中市','台南市','高雄市','新竹县','苗栗县','彰化县','南投县','云林县','嘉义县','屏东县','宜兰县','花莲县','台东县','澎湖县','基隆市','新竹市','嘉义市','金门县','连江县'];
 assert.deepEqual(await page.locator('#historyCounty option').evaluateAll(options=>options.slice(1).map(option=>option.value)),officialOrder);
});


test('Verified historical proper names survive map UI, candidate search and CSV exports',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('legislative');
 await page.waitForFunction(()=>History2022View.office()==='legislative'&&History2022View.year()===2024);
 await page.locator('#historyYear').selectOption('1992');
 await page.waitForFunction(()=>History2022View.year()===1992&&History2022View.snapshot()?.year===1992);
 await page.locator('#historyViewCandidates').click();
 await page.locator('#historySearch').fill('王建煊');
 assert.match(await page.locator('#historyResults').innerText(),/王建煊/);
 await page.locator('#historySearch').fill('魏耀乾');
 assert.match(await page.locator('#historyResults').innerText(),/魏耀乾/);
 assert.doesNotMatch(await page.locator('#historyResults').innerText(),/魏耀干/);
 const firstCsv=await page.evaluate(()=>HistoryWorkspace.historyCsv(HistoryWorkspace.result(),HistoryWorkspace.selection()));
 assert.match(firstCsv,/王建煊/);
 assert.match(firstCsv,/魏耀乾/);
 assert.doesNotMatch(firstCsv,/王建火宣|魏耀干/);
 await page.locator('#historyYear').selectOption('2024');
 await page.waitForFunction(()=>History2022View.year()===2024&&History2022View.snapshot()?.year===2024);
 await page.locator('#historyElectorate').selectOption('minority');
 const secondCsv=await page.evaluate(()=>HistoryWorkspace.historyCsv(HistoryWorkspace.result(),HistoryWorkspace.selection()));
 assert.match(secondCsv,/米甘幹．理佛克/);
 assert.doesNotMatch(secondCsv,/米甘干．理佛克/);
});


test('Legislative redesign: one national map with county names, county drilldown and no nationwide district numbers',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('legislative');
 await page.waitForFunction(()=>History2022View.office()==='legislative'&&!!History2022View.snapshot()?.elections?.some(e=>e.office==='legislative'));await page.locator('#historyElectorate').selectOption('regional');
 await page.waitForFunction(()=>History2022View.office()==='legislative'&&History2022View.snapshot()?.year===2024);
 assert.deepEqual(await page.locator('#historyScale option').evaluateAll(a=>a.map(o=>o.value)),['county','district','town','village']);
 const official=['台北市','新北市','桃园市','台中市','台南市','高雄市','新竹县','苗栗县','彰化县','南投县','云林县','嘉义县','屏东县','宜兰县','花莲县','台东县','澎湖县','基隆市','新竹市','嘉义市','金门县','连江县'];
 assert.deepEqual(await page.locator('#historyCounty option').evaluateAll(a=>a.slice(1).map(o=>o.value)),official);
 assert.equal(await page.locator('#historyCounty option').first().getAttribute('value'),'');

 assert.equal(await page.locator('#historyScale').inputValue(),'county');
 assert.equal(await page.locator('#regions path[data-region]').count(),official.length,'county overview has one region per county');
 assert.ok(await page.evaluate(()=>document.querySelectorAll('#labels text[data-label]').length>=20));
 assert.equal(await page.locator('#labels [data-placement="district-number"]').count(),0);
 assert.equal(await page.locator('#labels [data-number-key]').count(),0);
 assert.equal(await page.locator('#regions > g[data-electorate]').count(),0,'no parallel nationality panels');
 await page.locator('#historyCounty').selectOption('台北市');
 await page.locator('#historyScale').selectOption('district');
 assert.equal(await page.locator('#regions path[data-region]').count(),8,'Taipei drilldown includes all eight districts');
 assert.equal(await page.locator('#labels [data-placement="district-number"]').count()>0,true,'district view shows district numbers');
 assert.equal(await page.locator('#showDistrictNumbers').isVisible(),true);
 assert.equal(await page.locator('#showDistrictNumbers').isChecked(),true);
 await page.locator('#showLabels').uncheck();
 assert.ok(await page.locator('#labels [data-placement="district-number"]').count()>0,'official number remains when area names are hidden');
 await page.locator('#showDistrictNumbers').uncheck();
 assert.equal(await page.locator('#labels [data-placement="district-number"]').count(),0);
 await page.locator('#showLabels').check();
 assert.equal(await page.locator('#labels [data-placement="district-number"]').count(),0);
 await page.locator('#showDistrictNumbers').check();
 assert.ok(await page.locator('#labels [data-placement="district-number"]').count()>0);
 assert.equal(await page.locator('#historyFocusBox').isVisible(),true);
 const choices=await page.locator('#historyFocus option').allTextContents();
 assert.ok(choices.length>=2);
 await page.locator('#historyFocus').selectOption({index:1});
 assert.equal(await page.locator('#regions path[data-region]').count(),1,'focus a single district');
});

test('Historical regional districts at all-area scope stay nationwide and respect single/multiple seats',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('legislative');
 await page.waitForFunction(()=>History2022View.office()==='legislative'&&!!History2022View.snapshot()?.elections?.some(e=>e.office==='legislative'));await page.locator('#historyElectorate').selectOption('regional');
 await page.waitForFunction(()=>History2022View.office()==='legislative'&&History2022View.year()===2024&&History2022View.snapshot()?.year===2024);
 await page.locator('#historyScale').selectOption('district');
 const nationwide=await page.evaluate(()=>{
  const features=History2022View.legislativeFeatures(),paths=new Map([...document.querySelectorAll('#regions path[data-region]')].map(p=>[p.dataset.region,p]));
  const colored=features.filter(f=>{
   const winner=History2022View.legislativeSeatRows(f)[0];
   return winner&&paths.get(f.id)?.getAttribute('fill')===predictionParty(winner.party).color;
  }).length;
  return {county:document.querySelector('#historyCounty').value,scale:History2022View.legislativeScale(),
   mapCount:currentItems().length,total:features.length,colored};
 });
 assert.equal(nationwide.county,'','selecting district level must not jump to Taipei');
 assert.equal(nationwide.scale,'district');
 assert.equal(nationwide.mapCount,nationwide.total,'map shows every regional constituency');
 assert.equal(nationwide.total,73,'2024 has 73 regional districts');
 assert.equal(nationwide.colored,73,'every district uses its own winner party color');
 await page.locator('#historyCounty').selectOption('台北市');
 await page.locator('#historyScale').selectOption('district');
 await page.locator('#historyCounty').selectOption('');
 assert.equal(await page.locator('#historyScale').inputValue(),'district','clearing county keeps district layer');
 assert.equal(await page.locator('#regions path[data-region]').count(),73);
 await page.locator('#historyYear').selectOption('2004');
 await page.waitForFunction(()=>History2022View.year()===2004&&History2022View.snapshot()?.year===2004);
 assert.equal(await page.locator('#historyCounty').inputValue(),'');
 assert.equal(await page.locator('#historyScale').inputValue(),'district');
 const old=await page.evaluate(()=>({districts:currentItems().length,expected:History2022View.legislativeFeatures().length,
  badged:document.querySelectorAll('#labels [data-history-seat-district]').length,
  partyLogos:document.querySelectorAll('#labels [data-historical-party-logo]').length}));
 assert.equal(old.districts,old.expected,'old regional districts are all present on all-area map');
 assert.ok(old.badged>0&&old.partyLogos>0,'old multi-member all-area district map shows elected emblems');
});
test('Removed forecast archive/review no longer loads UI or scripts',async t=>{
 const page=await pageFor(t);
 assert.equal(await page.locator('#forecastArchive').count(),0);
 assert.equal(await page.evaluate(()=>typeof window.ForecastArchiveUI),'undefined');
 assert.equal(await page.evaluate(()=>typeof window.ForecastArchiveCore),'undefined');
});

test('Legislative redraw: pre-2008 winners use emblems instead of colored party regions',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('legislative');
 await page.waitForFunction(()=>History2022View.office()==='legislative'&&!!History2022View.snapshot()?.elections?.some(e=>e.office==='legislative'));await page.locator('#historyElectorate').selectOption('regional');
 await page.locator('#historyYear').selectOption('2004');
 await page.waitForFunction(()=>History2022View.snapshot()?.year===2004);
 assert.equal(await page.locator('#historyScale').inputValue(),'county');
 assert.equal(await page.locator('#labels [data-placement="district-number"]').count(),0);
 assert.equal(await page.locator('#labels [data-history-seat-district]').count(),0,'2004 nationwide map must show county names only, without party emblems');
 await page.locator('#historyCounty').selectOption('台北市');
 assert.ok(await page.locator('#labels [data-history-seat-district]').count()>=2,'county detail should display each actual winning party emblem');
 assert.ok(await page.locator('#labels [data-history-seat-card] [data-historical-seat-frame]').count()>=2,
  'multi-member constituency emblems are grouped in translucent frames');
 assert.equal(await page.locator('#labels [data-history-seat-number]').first().getAttribute('font-size'),'24',
  'historical constituency numbers match council seat cards');
 assert.ok(await page.locator('#labels [data-seat-grid-rows]').evaluateAll(cards=>
  cards.some(card=>Number(card.getAttribute('data-seat-grid-rows'))>1)),
  'winning party logos wrap into several rows');
 assert.equal(await page.locator('#labels [data-history-legislative-seat-layer]').getAttribute('data-seat-style'),'council',
  'regional legislative seats reuse council visual language');
 assert.ok(await page.locator('#labels [data-history-seat-card] [data-seat-slot][data-seat-status="elected"]').count()>5,
  'one council-style circular badge is drawn for each elected person');
 assert.ok(await page.locator('#labels [data-historical-seat-frame]').evaluateAll(frames=>
  frames.every(frame=>frame.getAttribute('rx')==='9')),
  'historical frames have the same corner radius as council frames');
 assert.ok(await page.locator('#labels [data-history-seat-card] [data-seat-slot] circle').evaluateAll(circles=>
  circles.every(circle=>Number(circle.getAttribute('r'))===16)),
  'legislative emblems share the council 32px circular seat size');
 assert.equal(await page.locator('#labels [data-history-seat-card] rect[fill="#ffffff55"]').count()+
                    await page.locator('#labels [data-history-seat-card] rect[fill="#ffffffed"]').count(),
              await page.locator('#labels [data-history-seat-card]').count(),
              'each seat frame uses exactly the council inside/outside translucency');

 await page.locator('#historyViewCandidates').click();
 assert.ok(await page.locator('#historyLegislativeSummary').innerText().then(t=>t.includes('当选党派席次')));
 assert.equal(await page.locator('#historyResults table[data-ballot="regional"]').count(),1);
 assert.ok(await page.locator('#historyResults tr.history-elected-row').count()>0);
});

test('2008–2024 party votes map all 368 actual townships, support party-specific shares and town drilldown',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('legislative');
 await page.locator('#historyElectorate').selectOption('party');
 for(const year of [2008,2012,2016,2020,2024]){
  await page.locator('#historyYear').selectOption(String(year));
  await page.waitForFunction(y=>History2022View.snapshot()?.year===y&&History2022View.year()===y,year);
  await page.locator('#historyScale').selectOption('town');
  assert.equal(await page.locator('#historyCounty').inputValue(),'',year+' nationwide town layer must not force a county');
  assert.equal(await page.locator('#historyScale').inputValue(),'town');
  const map=await page.evaluate(()=>{
   const items=History2022View.items(),rows=History2022View.snapshot().rows.filter(r=>r.electorate==='party');
   return{features:items.length,counties:new Set(items.map(x=>x.county)).size,
    votes:rows.filter(x=>x.level==='town').reduce((a,b)=>a+b.votes,0),
    national:rows.filter(x=>x.level==='national').reduce((a,b)=>a+b.votes,0),
    townNames:items.filter(x=>x.county==='台北市').map(x=>x.name)};
  });
  assert.equal(map.features,368,year+' displays all real town polygons');
  assert.equal(map.votes,map.national,year+' reconciles real town vote records with national total');
  assert.ok(map.townNames.includes('北投区'));
  assert.equal(await page.locator('#regions path[data-region]').count(),368,'one county polygon must not replace town map');
 }
 await openHistoryMapSettings(page);await page.locator('#historyMetric').selectOption('share');
 await page.locator('#historyCandidateScope').selectOption('candidate');
 assert.equal(await page.locator('label[for="historyCandidate"]').innerText(),'政党');
 assert.equal(await page.locator('#historyCandidate option').count(),16,'party selector contains each party exactly once');
 await page.locator('#historyCandidate').selectOption({label:'民主进步党'});
 const crossTown=await page.evaluate(()=>{
  const rows=History2022View.snapshot().rows.filter(r=>r.electorate==='party'&&r.level==='town'&&r.party==='民主进步党');
  return{townCount:new Set(rows.map(r=>r.county+'|'+r.town)).size,
   mapCount:History2022View.items().length,
   chosen:document.querySelector('#historyCandidate').selectedOptions[0]?.textContent};
 });
 assert.deepEqual(crossTown,{townCount:368,mapCount:368,chosen:'民主进步党'});
 await page.locator('#historyCounty').selectOption('台北市');
 assert.equal(await page.locator('#historyScale').inputValue(),'town','choosing a county keeps the fine geographic level');
 assert.equal(await page.evaluate(()=>History2022View.items().length),12);
 await page.locator('#returnParentMap').click();
 assert.equal(await page.locator('#historyCounty').inputValue(),'台北市','parent remains within the selected county');
 assert.equal(await page.locator('#historyScale').inputValue(),'county');
 await page.locator('#returnTaiwanMap').click();
 assert.equal(await page.locator('#historyCounty').inputValue(),'');
 assert.equal(await page.locator('#historyScale').inputValue(),'county','return all restores the nationwide county overview');
 assert.equal(await page.evaluate(()=>History2022View.items().length),22);
 await page.locator('#historyScale').selectOption('town');
 assert.equal(await page.evaluate(()=>History2022View.items().length),368);
 await page.locator('#regions path[data-region="legislative-area:2024:台北市|北投区"]').click({force:true});
 assert.equal(await page.locator('#historyCounty').inputValue(),'台北市');
 assert.equal(await page.locator('#historyScale').inputValue(),'town');
 assert.equal(await page.locator('#historyResultDialog').isVisible(),false,'nationwide township click drills into the county only');
 await page.locator('#regions path[data-region="legislative-area:2024:台北市|北投区"]').click({force:true});
 assert.ok(await page.locator('#historyResultDialog').isVisible(),'county township click opens its own party tally');
 const expected=await page.evaluate(()=>History2022View.snapshot().rows.find(r=>
  r.electorate==='party'&&r.level==='town'&&r.county==='台北市'&&r.town==='北投区'&&r.party==='民主进步党')?.votes);
 assert.ok(await page.locator('#historyDialogRows').innerText().then(t=>t.includes(expected.toLocaleString('zh-CN'))));
});

test('Legislative indigenous and party ballots have geography-appropriate levels and non-candidate result tables',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('legislative');
 await page.locator('#historyElectorate').selectOption('party');
 assert.deepEqual(await page.locator('#historyScale option').evaluateAll(a=>a.map(o=>o.value)),['county','town','village']);
 assert.equal(await page.locator('#labels [data-placement="district-number"]').count(),0);
 await page.locator('#historyViewCandidates').click();
 const results=page.locator('#historyResults table[data-ballot="party"]');
 assert.deepEqual(await results.locator('thead th').allTextContents(),['政党','得票数','得票率']);
 assert.ok((await results.locator('.history-district-divider th').first().innerText()).trim());
 await page.locator('#historyCounty').selectOption('金门县');
 await page.locator('#historyScale').selectOption('town');
 assert.ok(await page.locator('#regions path[data-region]').count()>0);
 await page.locator('#historyElectorate').selectOption('minority');
 assert.equal(await page.locator('#historyScale').inputValue(),'town','the combined minority ballot supports township results');
 await page.locator('#historyYear').selectOption('1992');
 await page.waitForFunction(()=>History2022View.snapshot()?.year===1992);
 assert.deepEqual(await page.locator('#historyScale option').evaluateAll(a=>a.map(o=>o.value)),['county','town','village']);
 await page.locator('#historyCounty').selectOption('台东县');
 await page.locator('#historyScale').selectOption('town');
 assert.match(await page.locator('#historyLegislativeMapHint').innerText(),/乡镇市区查看得票分布/);
});


test('2004 Kaohsiung districts preserve their former city boundaries',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('legislative');
 await page.waitForFunction(()=>History2022View.office()==='legislative'&&!!History2022View.snapshot()?.elections?.some(e=>e.office==='legislative'));await page.locator('#historyElectorate').selectOption('regional');
 await page.locator('#historyYear').selectOption('2004');
 await page.waitForFunction(()=>History2022View.snapshot()?.year===2004);
 await page.locator('#historyCounty').selectOption('高雄市');
 const result=await page.evaluate(()=>{
  const districts=currentItems().filter(f=>f.county==='高雄市');
  return districts.map(f=>({number:f.number,box:f.box,partySeats:History2022View.legislativeSeatRows(f).length,
   frame:!!document.querySelector('#labels [data-history-seat-district="'+CSS.escape(f.id)+'"]')}));
 });
 assert.equal(result.length,2);
 const first=result.find(x=>x.number===1),second=result.find(x=>x.number===2);
 assert.ok(first&&second);
 assert.ok(first.box[1]>440,'former Kaohsiung County Sanmin township must never enter urban constituency 1');
 assert.ok(first.box[2]<190);
 assert.deepEqual([first.partySeats,second.partySeats],[6,5]);
 assert.equal(first.frame,true);assert.equal(second.frame,true);
});
test('Historic legislative nationwide maps label counties instead of constituency numbers',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('legislative');
 await page.waitForFunction(()=>History2022View.office()==='legislative'&&!!History2022View.snapshot()?.elections?.some(e=>e.office==='legislative'));await page.locator('#historyElectorate').selectOption('regional');
 await page.waitForFunction(()=>History2022View.office()==='legislative'&&History2022View.year()===2024&&History2022View.snapshot()?.rows?.length>0);
 assert.deepEqual(await page.locator('#historyScale option').allTextContents(),['县市','选举区','乡镇市区','村里']);
 await page.waitForFunction(()=>[...document.querySelectorAll('#labels [data-label]')].some(node=>node.textContent.includes('台北')),{timeout:10000});
 const labels=await page.locator('#labels [data-label]').allTextContents();
 assert.ok(labels.some(name=>name.includes('台北')),'nationwide regional map has county labels');
 assert.equal(await page.locator('#labels [data-placement="district-number"]').count(),0,'no constituency numbers in nationwide view');
 const svg=await exportSvg(page);
 assert.match(svg,/>台北市<\/text>/,'historic national SVG includes the Taipei label');
 await page.locator('#historyYear').selectOption('2004');
 await page.waitForFunction(()=>History2022View.year()===2004&&History2022View.snapshot()?.year===2004);
 assert.equal(await page.locator('#labels [data-placement="district-number"]').count(),0);
 assert.equal(await page.locator('#labels [data-history-seat-district]').count(),0,'old multi-seat nationwide map never draws emblems');
 await page.locator('#historyCounty').selectOption('台北市');
 assert.equal(await page.locator('#historyScale').inputValue(),'county');
 assert.ok(await page.locator('#labels [data-label]').count()>0);
 assert.ok(await page.locator('#labels [data-history-seat-district]').count()>0,'old multi-seat county map draws party emblems');
 await page.locator('#historyElectorate').selectOption('party');
 assert.deepEqual(await page.locator('#historyScale option').allTextContents(),['县市','乡镇市区','村里']);
 await page.locator('#historyElectorate').selectOption('minority');
 assert.deepEqual(await page.locator('#historyScale option').allTextContents(),['县市','乡镇市区','村里']);
});

test('Overview statistical region controls change the corresponding historical map geography',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('council');
 await page.locator('#historyViewOverview').click();
 const scope=page.locator('#historyOverviewScope'),county=page.locator('#historyOverviewCounty'),area=page.locator('#historyOverviewContest');
 assert.equal(await page.locator('#historyCounty').inputValue(),'');
 assert.equal(await page.locator('#regions path[data-region]').count(),66,'national council overview uses 22 counties in each of three ballot panels');
 await scope.selectOption('county');
 await county.selectOption('高雄市');
 assert.equal(await page.locator('#historyCounty').inputValue(),'高雄市');
 assert.ok(await page.locator('#regions path[data-region]').count()>2,'county seat view displays district polygons');
 await scope.selectOption('district');
 await area.selectOption({index:0});
 assert.equal(await page.locator('#regions .history-overview-focused-region').count(),1,
  'selected council district is highlighted on the geographic map');
 await scope.selectOption('all');
 assert.equal(await page.locator('#historyCounty').inputValue(),'');
 assert.equal(await page.locator('#regions path[data-region]').count(),66);
 await page.locator('#historyOffice').selectOption('legislative');
 await page.waitForFunction(()=>History2022View.office()==='legislative'&&!!History2022View.snapshot()?.elections?.some(e=>e.office==='legislative'));await page.locator('#historyElectorate').selectOption('regional');
 await page.locator('#historyYear').selectOption('2004');
 await page.waitForFunction(()=>History2022View.snapshot()?.year===2004);
 if(await page.locator('#historyOverviewPanel').isHidden())await page.locator('#historyViewOverview').click();
 await page.locator('#historyOverviewScope').selectOption('county');
 await page.locator('#historyOverviewCounty').selectOption('高雄市');
 assert.equal(await page.locator('#historyScale').inputValue(),'county');
 assert.equal(await page.locator('#regions path[data-region]').count(),2);
 await page.locator('#historyOverviewScope').selectOption('district');
 assert.equal(await page.locator('#historyScale').inputValue(),'district');
 assert.equal(await page.locator('#regions path[data-region]').count(),1);
 await page.locator('#historyOverviewScope').selectOption('all');
 assert.equal(await page.locator('#historyScale').inputValue(),'county');
 assert.ok(await page.locator('#regions path[data-region]').count()>=22);
});
test('Council and historic multi-member legislative nationwide maps use plurality of actual county seats',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('council');
 await page.waitForFunction(()=>History2022View.snapshot()?.year===2022&&History2022View.countySeatLeader('台北市').seats>0);
 await page.locator('#historyElectorate').selectOption('regional');
 const check=await page.evaluate(()=>{const f=currentItems().find(f=>f.name==='台北市'),counts=History2022View.countySeatLeader('台北市'),el=document.querySelector('#regions path[data-region="'+f.id+'"]');return{leader:counts,fill:el.getAttribute('fill'),districts:currentItems().length}});
 assert.equal(check.districts,22);assert.ok(check.leader.party&&check.leader.seats>0);
 assert.equal(check.fill,await page.evaluate(party=>predictionParty(party).color,check.leader.party));
 await page.locator('#historyOffice').selectOption('legislative');
 await page.waitForFunction(()=>History2022View.office()==='legislative'&&!!History2022View.snapshot()?.elections?.some(e=>e.office==='legislative'));await page.locator('#historyElectorate').selectOption('regional');
 await page.locator('#historyYear').selectOption('2004');
 await page.waitForFunction(()=>History2022View.snapshot()?.year===2004);
 const historical=await page.evaluate(()=>{
  const counties=currentItems(),f=counties.find(f=>f.county==='高雄市'),dominant=History2022View.countySeatLeader('高雄市'),
  el=[...document.querySelectorAll('#regions path[data-region]')].find(p=>p.dataset.region===f?.id);
  return{count:counties.length,isCounty:counties.every(f=>f.name===f.county),seat:dominant,
   fill:el?.getAttribute('fill'),expected:dominant.party?predictionParty(dominant.party).color:dominant.tied?'#aebdb4':'#edf1e9',
   logos:document.querySelectorAll('#labels [data-history-seat-card]').length};
 });
 assert.ok(historical.count>=22);
 assert.equal(historical.isCounty,true);
 assert.equal(historical.fill,historical.expected);
 assert.equal(historical.logos,0,'regional county overview has no seat cards');
});

test('2020/2024 legislative overviews show CEC-verified constituency and township turnout',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('legislative');
 await page.waitForFunction(()=>History2022View.office()==='legislative'&&!!History2022View.snapshot()?.elections?.some(e=>e.office==='legislative'));await page.locator('#historyElectorate').selectOption('regional');
 for(const year of ['2020','2024']){
  await page.locator('#historyYear').selectOption(year);
  await page.waitForFunction(year=>History2022View.snapshot()?.year===Number(year),year);
  await page.locator('#historyViewOverview').click();
  if(await page.locator('#historyOverviewPanel').isHidden())await page.locator('#historyViewOverview').click();
  await page.locator('#historyOverviewScope').selectOption('district');
  await page.locator('#historyOverviewCounty').selectOption('台北市');
  const regional=await page.evaluate(()=>HistoryWorkspace.overview());
  assert.ok(Number.isInteger(regional.registeredVoters)&&regional.registeredVoters>0,year+' regional constituency registered electors');
  assert.ok(Number.isInteger(regional.invalidVotes)&&regional.invalidVotes>=0,year+' regional constituency invalid ballots');
  assert.equal(regional.validVotes+regional.invalidVotes,regional.ballotsCast);
  await page.locator('#historyElectorate').selectOption('party');
  await page.locator('#historyViewOverview').click();
  if(await page.locator('#historyOverviewPanel').isHidden())await page.locator('#historyViewOverview').click();
  await page.locator('#historyOverviewScope').selectOption('town');
  await page.locator('#historyOverviewCounty').selectOption('台北市');
  const partyTown=await page.evaluate(()=>HistoryWorkspace.overview());
  assert.ok(Number.isInteger(partyTown.registeredVoters)&&partyTown.registeredVoters>0,year+' party township registered electors');
  assert.ok(Number.isInteger(partyTown.invalidVotes),year+' party township invalid ballots');
  assert.equal(partyTown.validVotes+partyTown.invalidVotes,partyTown.ballotsCast);
  await page.locator('#historyElectorate').selectOption('regional');
 }
});


test('History sidebar office, year, electorate, county and selected focus update the overview without undoing reverse map sync',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('council');
 await page.locator('#historyViewOverview').click();
 const scope=page.locator('#historyOverviewScope'),county=page.locator('#historyOverviewCounty');
 assert.equal(await scope.inputValue(),'all');
 await page.locator('#historyCounty').selectOption('台北市');
 assert.equal(await scope.inputValue(),'county');
 assert.equal(await county.inputValue(),'台北市');
 assert.match(await page.locator('#historyOverviewTitle').textContent(),/台北市/);
 await page.locator('#historyElectorate').selectOption('regional');
 assert.equal(await scope.inputValue(),'county');
 assert.equal(await county.inputValue(),'台北市');
 assert.match(await page.locator('#historyOverviewTitle').textContent(),/台北市/);
 await page.locator('#historyCounty').selectOption('');
 assert.equal(await scope.inputValue(),'all');

 await page.locator('#historyOffice').selectOption('legislative');
 await page.locator('#historyYear').selectOption('2004');
 await page.waitForFunction(()=>History2022View.year()===2004&&HistoryWorkspace.result()?.contests?.length>0);
 assert.equal(await scope.inputValue(),'all');
 await page.locator('#historyCounty').selectOption('高雄市');
 assert.equal(await scope.inputValue(),'county');
 assert.equal(await county.inputValue(),'高雄市');
 const focus=page.locator('#historyFocus');
 await page.locator('#historyScale').selectOption('district');
 const options=await focus.locator('option').evaluateAll(items=>items.filter(x=>x.value).map(x=>({value:x.value,label:x.textContent})));
 assert.ok(options.length>=2,'historical city has two constituency focus choices');
 await focus.selectOption(options[1].value);
 await page.waitForFunction(()=>HistoryWorkspace.selectedOverviewScope().scope==='district');
 const selected=await page.evaluate(()=>({
  overview:HistoryWorkspace.selectedOverviewScope(),result:HistoryWorkspace.result(),
  title:document.querySelector('#historyOverviewTitle').textContent,
  mapFocus:document.querySelector('#historyFocus').value
 }));
 assert.equal(selected.overview.county,'高雄市');
 assert.equal(selected.result.contests.length,1);
 assert.equal(selected.mapFocus,options[1].value);
 assert.match(selected.title,/选区/);

 await scope.selectOption('all');
 assert.equal(await scope.inputValue(),'all');
 assert.equal(await page.locator('#historyCounty').inputValue(),'');
 assert.equal(await page.locator('#historyScale').inputValue(),'county');
 await scope.selectOption('county');
 await county.selectOption('台北市');
 assert.equal(await scope.inputValue(),'county');
 assert.equal(await page.locator('#historyCounty').inputValue(),'台北市');
 assert.equal(await county.inputValue(),'台北市');
});


test('Newly sourced historic political party logos are correctly linked to their party identity',async t=>{
 const page=await pageFor(t);
 const data=await page.evaluate(()=>{
  const list=['中华统一促进党','安定力量','台澎国际法法理建国党','台湾动物保护党','喜乐岛联盟','台澎党'];
  return list.map(name=>{
   const p=predictionParty(name),logo=logoFor(p),known=partyMatch(name)?.id||null;
   return{name,known,id:p.id,loaded:logo.startsWith('data:image/png;base64,'),length:logo.length}
  })
 });
 assert.ok(data.every(x=>x.loaded&&x.length>300),
  'every added official/Commons party emblem is available in PNG exports: '+JSON.stringify(data));
 assert.equal(data.find(x=>x.name==='台澎国际法法理建国党').known,'ssfpp');
 assert.equal(data.find(x=>x.name==='台湾动物保护党').known,'tapp');
 const none=await page.evaluate(()=>logoFor(predictionParty('从未登记的未知党')));
 assert.equal(none,'','unknown parties are never assigned fake logos');
});

test('Historic candidate results use exactly one vertical scrollbar and quote Taiwan Statebuilding Party only in visible/export text',async t=>{
 const page=await pageFor(t,{width:1290,height:880});
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('legislative');
 await page.waitForFunction(()=>History2022View.office()==='legislative'&&History2022View.year()===2024);
 await page.locator('#historyElectorate').selectOption('party');
 await page.locator('#historyCounty').selectOption('台北市');
 await page.locator('#historyViewCandidates').click();
 await page.waitForFunction(()=>document.querySelector('#historyResults .history-table-wrap')&&
  document.querySelector('#historyResults')?.textContent.includes('“台湾基进”'));
 const result=await page.evaluate(()=>{
  const outer=document.querySelector('#historyResults'),inner=outer.querySelector('.history-table-wrap');
  const outerStyle=getComputedStyle(outer),innerStyle=getComputedStyle(inner);
  return{
   outerOverflow:outerStyle.overflowY,innerOverflow:innerStyle.overflowY,
   outerHeight:outer.clientHeight,innerHeight:inner.clientHeight,innerScrollHeight:inner.scrollHeight,
   partyText:outer.textContent,partyMatch:partyMatch('“台湾基进”')?.id,
   rawParty:PARTY_PRESETS.find(p=>p.id==='tsp')?.name,
   frozenHeader:getComputedStyle(inner.querySelector('thead th')).position
  }
 });
 assert.equal(result.outerOverflow,'visible','remove the redundant outer result-list scrollbar');
 assert.equal(result.innerOverflow,'auto','retain the sole table scrollbar');
 assert.ok(result.innerScrollHeight>result.innerHeight,'table remains vertically scrollable');
 assert.equal(result.frozenHeader,'sticky','table header remains sticky');
 assert.match(result.partyText,/“台湾基进”/);
 assert.equal(result.partyMatch,'tsp');
 assert.equal(result.rawParty,'台湾基进','display changes do not modify the party data');
 const csv=await download(page,'#historyExportCsv');
 assert.match(csv,/“台湾基进”/,'CSV has consistent presentation quoting');
 assert.doesNotMatch(csv,/““台湾基进””/,'no duplicate quotation marks');
 await page.locator('#historyOffice').selectOption('council');
 await page.locator('#historyViewCandidates').click();
 if(await page.locator('#historyCandidatesPanel').isHidden())await page.locator('#historyViewCandidates').click();
 assert.equal(await page.locator('#historyResults').evaluate(el=>getComputedStyle(el).overflowY),'visible',
  'council result lists also have only one scroll viewport');
});

test('2024 presidential township overview shows CEC-verified electors, ballots and invalid votes',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('president');
 await page.waitForFunction(()=>History2022View.office()==='president'&&History2022View.year()===2024);
 await page.locator('#historyCounty').selectOption('台北市');
 await page.locator('#historyScale').selectOption('town');
 await page.locator('#historyViewOverview').click();
 if(await page.locator('#historyOverviewPanel').isHidden())await page.locator('#historyViewOverview').click();
 await page.locator('#historyOverviewScope').selectOption('town');
 await page.locator('#historyOverviewCounty').selectOption('台北市');
 const overview=await page.evaluate(()=>{
  const o=HistoryWorkspace.overview();
  return{registered:o?.registeredVoters,cast:o?.ballotsCast,valid:o?.validVotes,invalid:o?.invalidVotes,
   area:HistoryWorkspace.selectedOverviewScope().area};
 });
 assert.ok(overview.area);
 assert.ok(Number.isInteger(overview.registered)&&overview.registered>0);
 assert.ok(Number.isInteger(overview.invalid)&&overview.invalid>=0);
 assert.equal(overview.cast,overview.valid+overview.invalid);
 assert.ok(overview.cast<=overview.registered);
});


test('Historical presidential maps show county-local winning tickets and keep their actual year boundaries',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('legislative');
 await page.waitForFunction(()=>History2022View.office()==='legislative'&&History2022View.snapshot()?.year===2024);
 await page.locator('#historyOffice').selectOption('president');
 await page.waitForFunction(()=>History2022View.office()==='president'&&History2022View.snapshot()?.year===2024);
 assert.equal(await page.locator('#historyScale').inputValue(),'district');
 for(const year of ['1996','2000','2004','2008','2012','2016','2020','2024']){
  await page.locator('#historyYear').selectOption(year);
  await page.waitForFunction(y=>History2022View.year()===Number(y)&&History2022View.snapshot()?.year===Number(y),year);
  const result=await page.evaluate(()=>{
   const f=History2022View.items(),paths=[...document.querySelectorAll('#regions path[data-region]')],records=History2022View.snapshot().rows;
   const expected=party=>party==='连署'||party==='无党籍'?'#000000':predictionParty(party).color;
   const wrong=f.filter(feature=>{
    const best=records.filter(r=>r.level==='county'&&r.county===feature.county).sort((a,b)=>b.votes-a.votes)[0];
    const p=paths.find(node=>node.dataset.region===feature.id);
    return !best||!p||p.getAttribute('fill')!==expected(best.party);
   }).map(x=>x.name);
   const border=document.querySelector('#districtBorders path[data-shared-boundary="counties"]');
   const sample=f.slice(0,4).map(feature=>{
    const best=records.filter(r=>r.level==='county'&&r.county===feature.county).sort((a,b)=>b.votes-a.votes)[0];
    const path=paths.find(p=>p.dataset.region===feature.id);
    return{county:feature.county,best:best?.name,party:best?.party,expected:best?expected(best.party):null,
     actual:path?.getAttribute('fill')};
   });
   return{count:f.length,paths:paths.length,wrong,sample,outline:border?.getAttribute('d')?.length||0,
    stroke:border?.getAttribute('stroke'),level:document.querySelector('#historyScale').value};
  });
  assert.equal(result.count,Number(year)<=2008?25:22,year+' historical counties');
  assert.equal(result.paths,result.count,year+' regions');
  assert.deepEqual(result.wrong,[],year+' local winner color: '+JSON.stringify(result.sample));
  assert.ok(result.outline>100&&result.stroke!=='none',year+' full historical county border');
  assert.equal(result.level,'district',year+' county scale');
 }
 await page.locator('#historyYear').selectOption('2000');
 await page.waitForFunction(()=>History2022View.year()===2000);
 assert.match(await exportSvg(page),/data-shared-boundary="counties"/);
});
test('Historic legislative national maps render complete administrative boundaries and include them in exports',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('legislative');
 await page.waitForFunction(()=>History2022View.office()==='legislative'&&!!History2022View.snapshot()?.elections?.some(e=>e.office==='legislative'));await page.locator('#historyElectorate').selectOption('regional');
 await page.waitForFunction(()=>History2022View.office()==='legislative');
 for(const year of ['1992','2004','2008','2012','2024']){
  await page.locator('#historyYear').selectOption(year);
  await page.waitForFunction(y=>History2022View.year()===Number(y)&&History2022View.snapshot()?.year===Number(y),year);
  const result=await page.evaluate(()=>{
   const shapes=History2022View.items(),paths=[...document.querySelectorAll('#regions path[data-region]')];
   const border=document.querySelector('#districtBorders path[data-shared-boundary]');
   const complete=border?.hasAttribute('data-historical-plurality-outline')&&
    border.getAttribute('d')===shapes.map(f=>f.d).join(' ');
   const activeOutline=border?.getAttribute('d');
   return{count:shapes.length,paths:paths.length,outline:border?.getAttribute('d')?.length||0,
    stroke:border?.getAttribute('stroke'),complete:!!complete,activeOutline};
  });
  assert.equal(result.count,result.paths,year+' county coverage');
  assert.ok(result.outline>100&&result.stroke!=='none',year+' visible administrative outlines');
  assert.equal(result.complete,true,year+' complete outer perimeters including coasts');
  const svg=await exportSvg(page);
  const svgOutline=await page.evaluate(source=>new DOMParser().parseFromString(source,'image/svg+xml')
   .querySelector('[data-historical-plurality-outline][data-shared-boundary="counties"]')?.getAttribute('d'),svg);
  assert.ok(svgOutline===result.activeOutline,year+' SVG preserves the visible historic county perimeters');
  await page.locator('#historyScale').selectOption('district');
  const districtGeometry=await page.evaluate(()=>{
   const shapes=History2022View.legislativeFeatures();
   const paths=document.querySelectorAll('#regions path[data-region]').length;
   const outline=document.querySelector('#districtBorders path[data-shared-boundary="legislative"]')?.getAttribute('d');
   return {count:shapes.length,paths,complete:outline===sharedBoundaryGeometry(shapes,true).all};
  });
  assert.equal(districtGeometry.paths,districtGeometry.count,year+' constituency coverage');
  assert.equal(districtGeometry.complete,true,year+' complete constituency perimeters');
  await page.locator('#historyScale').selectOption('county');
 }
});

test('Election-period legislative maps have no missing winners, all county names and Wuqiu town geometry',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('legislative');
 await page.waitForFunction(()=>History2022View.office()==='legislative'&&!!History2022View.snapshot()?.elections?.some(e=>e.office==='legislative'));await page.locator('#historyElectorate').selectOption('regional');
 await page.waitForFunction(()=>History2022View.office()==='legislative'&&History2022View.year()===2024);
 for(const year of ['2008','2012','2016','2020','2024']){
  await page.locator('#historyYear').selectOption(year);
  await page.waitForFunction(y=>History2022View.year()===Number(y)&&History2022View.snapshot()?.year===Number(y),year);
   await page.locator('#historyScale').selectOption('district');
  const r=await page.evaluate(()=>{
   const features=History2022View.items(),county=History2022View.legislativeCountyFeatures(),regions=[...document.querySelectorAll('#regions path[data-region]')],
    labels=[...document.querySelectorAll('#labels text[data-label]')],layer=document.querySelector('#labels');
   const neutral=regions.filter(x=>['','#edf1e9','none','#ffffff','#fff'].includes((x.getAttribute('fill')||'').toLowerCase())).map(x=>x.getAttribute('aria-label')?.slice(0,60));
   const missing=county.filter(x=>!labels.some(y=>y.dataset.label===x.id)).map(x=>x.name);
   const outside=labels.filter(x=>x.dataset.placement==='outside');
   const withoutLead=outside.filter(x=>!layer.querySelector('path[data-label-leader="'+x.dataset.label+'"]')).map(x=>x.textContent);
   return{n:features.length,regions:regions.length,labels:labels.length,missing,neutral,withoutLead,sourceCountyCount:county.length,periods:features.filter(f=>f.geometryPeriod==='2008–2016').length};
  });
  assert.equal(r.n,73,year+' full constituency count');
  if(Number(year)<2020)assert.equal(r.periods,73,year+' must draw 2008–2016-period districts, not 2024 geometry');
  assert.equal(r.regions,73,year+' all constituency polygons');
  assert.deepEqual(r.neutral,[],year+' should never leave a valid constituency blank');
  assert.deepEqual(r.missing,[],year+' all historical counties labelled');
  assert.deepEqual(r.withoutLead,[],year+' all outside names connected with visible leader lines');
 }
 await page.locator('#historyYear').selectOption('2012');
 await page.waitForFunction(()=>History2022View.year()===2012);
 await page.locator('#historyElectorate').selectOption('party');
 await page.locator('#historyCounty').selectOption('金门县');
 await page.locator('#historyScale').selectOption('town');
 const wu=await page.evaluate(()=>{
  const item=History2022View.items().find(f=>f.name==='乌坵乡');
  const path=item&&document.querySelector('#regions path[data-region="'+item.id+'"]');
  const label=item&&document.querySelector('#labels text[data-label="'+item.id+'"]');
  return{hasTown:!!item,region:!!path,visibleLabel:!!label,hasGeometry:!!item?.d};
 });
 assert.equal(wu.hasTown,true,'historic Kinmen has Wuqiu township');
 assert.equal(wu.region,true,'Wuqiu appears as a map polygon');
 assert.equal(wu.hasGeometry,true,'Wuqiu has nonempty geometry');
 assert.equal(wu.visibleLabel,true,'Wuqiu township receives a visible label');
});


test('Official Kaohsiung 2008–2016 village splits fill exactly one historic constituency and town outlines toggle',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('legislative');
 await page.waitForFunction(()=>History2022View.office()==='legislative'&&!!History2022View.snapshot()?.elections?.some(e=>e.office==='legislative'));await page.locator('#historyElectorate').selectOption('regional');
 await page.waitForFunction(()=>History2022View.office()==='legislative'&&History2022View.year()===2024);
 for(const year of [2008,2012,2016]){
  await page.locator('#historyYear').selectOption(String(year));
  await page.waitForFunction(y=>History2022View.year()===y&&History2022View.legislativeFeatures().length===73,year);
  await page.locator('#historyCounty').selectOption('高雄市');
  await page.locator('#historyScale').selectOption('district');
  await page.locator('#regions path[data-region^="legislative-'+year+'-高雄市|"]').first().waitFor();
  const result=await page.evaluate(async y=>{
   const villages=await HistoryLegislative.loadKaohsiungVillages(y);
   const north8=new Set(['复国里','竹中里','竹北里','兴东里','竹西里','竹东里','竹内里','竹南里']);
   const west41=new Set(['川东里','德西里','裕民里','力行里','丰裕里','千秋里','千北里','立德里','千岁里','凤南里','兴德里','凤北里','德北里','十全里','十美里','安邦里','安宜里','安泰里','民享里','精华里','德行里','德东里','立诚里','立业里','安生里','安和里','安东里','达明里','达德里','达仁里','达勇里','德智里','德仁里','同德里','建东里','港西里','长明里','港东里','港新里','博爱里','博惠里']);
   const numbers=y===2008?{前镇区:[4,5],三民区:[2,3]}:{前镇区:[7,9],三民区:[5,6]};
   const misses=[];
   for(const v of villages){
    if(!['前镇区','三民区'].includes(v.town))continue;
    const n=numbers[v.town],paths=n.map(num=>document.querySelector('#regions path[data-region="legislative-'+y+'-高雄市|'+num+'"]'));
    if(paths.some(p=>!p)){misses.push(v.name+':missing district');continue}
    const anchor=v.labelAnchor||v.center||[(v.box[0]+v.box[2])/2,(v.box[1]+v.box[3])/2];
    const point=new DOMPoint(anchor[0],anchor[1]),inside=paths.map(p=>p.isPointInFill(point));
    const selected=(v.town==='前镇区'?north8:west41).has(v.name)?0:1;
    if(!inside[selected]||inside[1-selected])misses.push(v.town+v.name+':'+JSON.stringify(inside));
   }
   const town=document.querySelector('#townBorders path[data-shared-boundary="towns"]');
   const start={exists:!!town,length:town?.getAttribute('d')?.length||0,visible:document.querySelector('#townBorders').style.display!=='none',stroke:town?.getAttribute('stroke')};
   const check=document.getElementById('showTownBoundaries');
   const available=!!check&&document.getElementById('townBoundarySettings')?.hidden===false;
   const before=check?.checked;
   if(!before){check.checked=true;check.dispatchEvent(new Event('change',{bubbles:true}));}
   const shown=Number(town.getAttribute('stroke-width'))>0;
   check.checked=false;check.dispatchEvent(new Event('change',{bubbles:true}));
   const hidden=Number(town.getAttribute('stroke-width'))===0;
   check.checked=true;check.dispatchEvent(new Event('change',{bubbles:true}));
   return{year:y,misses,scanned:villages.length,town:start,toggleVisible:available,shown,hidden,restored:Number(town.getAttribute('stroke-width'))>0};
  },year);
  assert.deepEqual(result.misses,[],year+' official Kaohsiung village-split fills must be disjoint and exhaustive');
  assert.ok(result.scanned>120,year+' village polygons are loaded');
  assert.ok(result.town.exists&&result.town.length>1000,year+' historical township boundary paths exist');
  assert.equal(result.toggleVisible,true,year+' historical township overlay toggle is visible in sidebar');
  assert.equal(result.shown,true,year+' township overlay visible when enabled');
  assert.equal(result.hidden,true,year+' township overlay hides when disabled');
  assert.equal(result.restored,true,year+' township overlay restores without reloading');
 }
});


test('Candidate directory keeps all candidates and marks missing numbers without obsolete controls',async t=>{
 const page=await pageFor(t);
 const result=await page.evaluate(()=>{
  const district=candidateDatabase.districts.find(d=>d.type==='mayor'&&d.candidateIds.length>=3);
  district.candidateIds.forEach((id,i)=>{candidateById.get(id).number=i===0?'':i===1?'待补':String(i+1)});
  document.getElementById('directoryOffice').value='mayor';
  document.getElementById('directoryCounty').value=district.county;
  populateDirectoryDistricts();
  document.getElementById('directoryDistrict').value=district.id;
  renderCandidateDirectory();
  const card=document.querySelector('#directoryResults .district-card');
  return {stat:card.querySelector('.district-stats').textContent,count:card.querySelectorAll('.candidate-table tbody tr').length,pending:card.querySelectorAll('.pending-number').length,expected:district.candidateIds.length,total:document.getElementById('directoryCount').textContent};
 });
 assert.match(result.stat,/候选人数/);
 assert.equal(result.count,result.expected);
 assert.equal(result.pending,2);
 assert.ok(result.total.includes(result.expected+' 名候选人'));
 for(const id of ['inspectElection','onlyPendingNumbers','ballotAuditStatus','downloadBallotAudit'])assert.equal(await page.locator('#'+id).count(),0);
});

test('Local 2026 results remain hidden until an official fully reconciled data release is published',async t=>{
 const page=await pageFor(t);
 await page.route('**/assets/history-2026-availability.json*',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({schemaVersion:1,year:2026,status:'awaiting_results'})}));
 await page.locator('#categoryHistory').click();
 await page.locator('#historyOffice').selectOption('mayor');
 assert.equal(await page.locator('#historyYear option[value="2026"]').count(),0);
 assert.equal(await page.locator('#historyYear').inputValue(),'2022');
 assert.equal(await page.evaluate(()=>window.HISTORY_2026_RESULTS_AVAILABLE===true),false);
 const manifest=await page.evaluate(async()=>await (await fetch('assets/history-2026-availability.json')).json());
 assert.equal(manifest.status,'awaiting_results');
});


test('Published-only 2026 results can load in history, switch offices and return to 2022 without entering predictions',async t=>{
 const context=await browser.newContext({viewport:{width:1200,height:850}});
 t.after(()=>context.close());
 const page=await context.newPage(),errors=[];
 page.on('pageerror',err=>errors.push(err.message));
 await page.route('**/assets/history-2026-availability.json*',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({schemaVersion:1,year:2026,status:'awaiting_results'})}));
 await page.goto(base+'#/free/county');
 await page.locator('#regions path[data-region]').first().waitFor();
 await page.locator('#categoryHistory').click();
 // Snapshot creation precedes the asynchronous atlas route transition.
 await page.waitForFunction(()=>window.History2022View?.routeReady({office:'mayor',year:2022})&&!document.querySelector('#categoryHistory').hasAttribute('aria-busy'));
 assert.equal(await page.locator('#historyRefresh2026,#historyRetry').count(),0);
 await page.evaluate(()=>History2022View.check2026Availability());
 assert.equal(await page.evaluate(()=>History2022View.publicationCheckStatus()),'awaiting');
 assert.equal(await page.locator('#historyYear').inputValue(),'2022');
 assert.equal(await page.evaluate(()=>candidateDatabase===null),true,'an unpublished archive does not load the roster');
 // Only the test fixture generator needs the reference roster at this point.
 await page.evaluate(()=>ensureCandidateDatabase().then(()=>undefined));
 const fake=await page.evaluate(()=>{
  const ds=candidateDatabase.districts,cs=candidateDatabase.candidates,byDistrict=new Map(ds.map(d=>[d.id,d]));
  const elections=['mayor','council','township'].map(office=>({
   election_id:'2026-'+office,year:2026,office,source_url:'https://web.cec.gov.tw/central',
   source_name:'TEST FIXTURE ONLY',boundary_version:'2026'
  }));
  const contests=ds.map(d=>({
   contest_id:d.id,election_id:'2026-'+d.type,county_id:d.county,county_name:d.county,
   district_name:d.type==='township'?(d.town||(d.name.startsWith(d.county)?d.name.slice(d.county.length):d.name)):d.name,
   electorate:HistoryCore.identity(d.electorate),seats:d.seats||1,reserved_seats:d.womenReserved||0,
   registered_voters:null,ballots_cast:null,valid_votes:ds.find(x=>x.id===d.id).candidateIds.reduce((n,id)=>n+1000+Number(cs.find(c=>c.id===id).number||0),0),invalid_votes:null
  }));
  const candidacies=cs.map(c=>{
   const d=byDistrict.get(c.districtId);return{
    candidacy_id:c.id,candidate_id:c.id,contest_id:d.id,ballot_number:String(c.number),
    candidate_name:c.nameSimplified||c.name||c.nameOriginal,party_name:c.party||'无党籍',
    votes:1000+Number(c.number||0),elected_official:d.candidateIds.slice(0,d.seats||1).includes(c.id)
   }
  });
  const rows=cs.map(c=>{
   const d=byDistrict.get(c.districtId);
   return{type:c.type,level:c.type==='mayor'?'county':c.type==='council'?'district':'town',
    electorate:HistoryCore.identity(d.electorate),county:c.county,
    district:c.type==='council'?d.name:'',town:c.type==='township'?(d.town||(d.name.startsWith(d.county)?d.name.slice(d.county.length):d.name)):'',
    name:c.nameSimplified||c.name||c.nameOriginal,party:c.party||'无党籍',number:String(c.number),gender:c.gender,candidateId:c.id,
    votes:1000+Number(c.number||0),elected:d.candidateIds.slice(0,d.seats||1).includes(c.id)}
  });
  return{schemaVersion:2,year:2026,completeness:'full',publicationStatus:'provisional',
   elections,contests,candidacies,rows};
 });
 assert.equal(fake.contests.length,447);
 assert.equal(fake.candidacies.length,2049);
 const body=JSON.stringify(fake),sha256=(await import('node:crypto')).createHash('sha256').update(body).digest('hex');
 await page.unroute('**/assets/history-2026-availability.json*');
 await page.route('**/assets/history-2026-availability.json*',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({
  schemaVersion:1,year:2026,status:'published',resultStatus:'provisional',file:'assets/history-2026.json',candidateCount:2049,districtCount:447,sha256
 })}));
 await page.evaluate(()=>History2022View.check2026Availability());
 assert.equal(await page.evaluate(()=>History2022View.publicationCheckStatus()),'published');
 assert.equal(await page.locator('#historyYear').inputValue(),'2022');
 assert.equal(await page.locator('#historyYear option[value="2026"]').count(),1);
 // Same open page: publish a manifest but temporarily return a mismatched file.
 await page.route('**/assets/history-2026.json*',route=>route.fulfill({contentType:'application/json',body:body+' '}));
 assert.equal(await page.locator('#latestElectionLink, #historyElectionCatalogOpen').count(),0);
 await page.locator('#siteSearchOpen').click();
 await page.locator('#searchLatestElection').click();
 await page.waitForFunction(()=>document.querySelector('#historyLoadStatus').textContent.includes('2026年官方结果载入失败'));
 assert.equal(await page.evaluate(()=>History2022View.snapshot()?.year),2022);
 // The corrected release uses a new digest; retry must fetch the current manifest.
 const revisedBody=JSON.stringify({...fake,revision:'TEST FIXTURE ONLY'}),revisedHash=(await import('node:crypto')).createHash('sha256').update(revisedBody).digest('hex');
 await page.unroute('**/assets/history-2026-availability.json*');
 await page.route('**/assets/history-2026-availability.json*',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({
  schemaVersion:1,year:2026,status:'published',resultStatus:'provisional',file:'assets/history-2026.json',candidateCount:2049,districtCount:447,sha256:revisedHash
 })}));
 await page.unroute('**/assets/history-2026.json*');
 await page.route('**/assets/history-2026.json*',route=>route.fulfill({contentType:'application/json',body:revisedBody}));
 await page.locator('#historyYear').selectOption('2026');
 await page.waitForFunction(()=>History2022View.year()===2026&&History2022View.snapshot()?.year===2026);
 assert.equal(await page.evaluate(()=>window.HISTORY_2026_RESULT_VERSION),revisedHash);
 assert.match(await page.locator('#scopeTitle').textContent(),/2026/);
 assert.doesNotMatch(await page.locator('#scopeTitle').textContent(),/尚待正式公告/);
 assert.match(await page.evaluate(()=>exportMapTitle()),/2026/);
 assert.doesNotMatch(await page.evaluate(()=>exportMapTitle()),/尚待正式公告|正式公告结果/);
 assert.match(await page.evaluate(()=>exportFilename()),/2026/);
 assert.doesNotMatch(await page.evaluate(()=>exportFilename()),/尚待正式公告/);
 assert.equal(await page.evaluate(()=>History2022View.exportMetadata().some(line=>line.includes('taiwanvotes.tw'))),false);
 assert.ok(await page.locator('#regions path[data-region]').count()>0);
 assert.equal(await page.locator('#historyYear').inputValue(),'2026');
 await page.locator('#historyOffice').selectOption('council');
 assert.equal(await page.locator('#historyYear').inputValue(),'2026');
 // The workspace result index is available before the council map has finished loading.
 await page.waitForFunction(()=>document.querySelector('#historyLoadStatus').hidden&&
  History2022View.snapshot()?.year===2026&&History2022View.snapshot()?.councilTownData);
 await page.locator('#historyCounty').selectOption('台北市');
 await page.waitForFunction(()=>{
  const result=HistoryWorkspace.result();
  return result?.contests.length>0&&result.contests.every(x=>x.county_name==='台北市')&&
   document.querySelectorAll('#regions path[data-region]').length>0;
 });
 const filtered=await page.evaluate(()=>({
  year:HistoryWorkspace.result().index.snapshot.year,
  counties:[...new Set(HistoryWorkspace.result().contests.map(x=>x.county_name))],
  rows:HistoryWorkspace.result().candidacies.length,
  mapRegions:document.querySelectorAll('#regions path[data-region]').length
 }));
 assert.equal(filtered.year,2026);
 assert.deepEqual(filtered.counties,['台北市']);
 assert.ok(filtered.rows>0&&filtered.mapRegions>0,'Published 2026 council results display on scoped map');
 // A new certified manifest alone must not relabel the verified provisional snapshot.
 const certifiedBody=JSON.stringify({...fake,publicationStatus:'certified'});
 const certifiedHash=(await import('node:crypto')).createHash('sha256').update(certifiedBody).digest('hex');
 await page.unroute('**/assets/history-2026-availability.json*');
 await page.route('**/assets/history-2026-availability.json*',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({
  schemaVersion:1,year:2026,status:'published',resultStatus:'certified',file:'assets/history-2026.json',candidateCount:2049,districtCount:447,sha256:certifiedHash
 })}));
 await page.evaluate(()=>History2022View.check2026Availability());
 assert.equal(await page.evaluate(()=>History2022View.publicationCheckStatus()),'published');
 assert.equal(await page.evaluate(()=>History2022View.publicationLabel()),'');
 assert.equal(await page.evaluate(()=>History2022View.snapshot().publicationStatus),'provisional');
 assert.match(await page.evaluate(()=>exportMapTitle()),/2026/);
 assert.doesNotMatch(await page.evaluate(()=>exportMapTitle()),/尚待正式公告|正式公告结果/);
 await page.locator('#historyYear').selectOption('2022');
 await page.waitForFunction(()=>History2022View.year()===2022&&History2022View.snapshot()?.year===2022);
 assert.deepEqual(errors,[],'Switching historic snapshots raises no JS exceptions');
});



test('Historical national township maps colour every elected township, including Wuqiu, and drill down by county',async t=>{
 const page=await pageFor(t,{width:1440,height:960});
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 await page.locator('#historyOffice').selectOption('township');
 for(const year of [1998,2002,2005,2009,2014,2018,2022]){
  await page.locator('#historyYear').selectOption(String(year));
  await page.waitForFunction(y=>History2022View.office()==='township'&&History2022View.year()===y,year);
  const result=await page.evaluate(()=>{
   const results=History2022View.snapshot().rows.filter(r=>r.type==='township'&&r.level==='town'&&r.elected);
   const items=new Map(History2022View.items().map(f=>[f.county+'|'+f.name,f]));
   const paths=new Map([...document.querySelectorAll('#regions path[data-region]')].map(p=>[p.dataset.region,p.getAttribute('fill')]));
   return {
    winners:results.length,
    missing:results.filter(r=>{
     const id=items.get(simplify(r.county)+'|'+simplify(r.town))?.id;
     const party=simplify(r.party);
     return !id||paths.get(id)!==predictionParty(party.startsWith('无党籍')?'无党籍':party).color;
    }).map(r=>[r.county,r.town]),
    taipei:paths.get([...items.values()].find(f=>f.county==='台北市'&&f.name==='松山区').id)
   };
  });
  assert.ok(result.winners>=200);
  assert.deepEqual(result.missing,[],String(year));
  assert.equal(result.taipei,'#ffffff',String(year));
 }
 const kinmen=page.locator('#regions path[data-region="09020010"]');
 await kinmen.focus();
 await kinmen.press('Enter');
 assert.equal(await page.locator('#historyCounty').inputValue(),'金门县');
 await page.locator('#returnTaiwanMap').click();
 assert.equal(await page.locator('#historyCounty').inputValue(),'');
 await page.locator('#historyScale').selectOption('town');
 assert.notEqual(await kinmen.getAttribute('fill'),'#edf1e9');
});

test('Recovered historical Hsinchu council districts show official results and seat quotas',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('council');
 for(const year of [2002,2006,2010,2014,2018]){
  await page.locator('#historyYear').selectOption(String(year));
  await page.waitForFunction(y=>History2022View.office()==='council'&&History2022View.snapshot()?.year===y,year);
  await page.locator('#historyCounty').selectOption('新竹市');
  const recovered=await page.evaluate(()=>{
   const paths=new Set([...document.querySelectorAll('#regions path[data-region]')].map(p=>p.dataset.region));
   return currentItems().filter(f=>f.electorate==='regional').map(f=>({
    number:f.number,map:paths.has(f.id),winners:History2022View.seatRows(f).filter(Boolean).length,seats:f.seats
   }));
  });
  assert.deepEqual(recovered.map(r=>r.number).sort(),[1,2,3,4,5]);
  assert.ok(recovered.every(r=>r.map&&r.winners===r.seats),String(year));
 }
 await page.locator('#regions [data-region="history-2018-council:新竹市:regional:第1选举区"]').press('Enter');
 const message=await page.locator('#historyDialogMessage').textContent();
 assert.match(message,/妇保 3 席/);
 assert.match(message,/里界近似绘制/);
 assert.match(await page.locator('#historyDialogScope').textContent(),/东区（部分里.*东门里/);
});

test('The earliest local cycle shows dated council returns and preserves actual mayoral years in CSV',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('mayor');
 await page.locator('#historyYear').selectOption({label:'1993/1994'});
 await page.waitForFunction(()=>History2022View.year()===1994&&HistoryWorkspace.result()?.contests.length===25);
 const mayorCsv=await download(page,'#historyExportCsv');
 assert.match(mayorCsv,/"1993","县市长","台北县"/);
 assert.match(mayorCsv,/"1994","县市长","台北市"/);
 for(const [name,actualYear] of [['台北县',1993],['台北市',1994]]){
  await page.evaluate(name=>History2022View.openRegion(History2022View.items().find(f=>f.name===name)),name);
  assert.match(await page.locator('#historyDialogTitle').textContent(),new RegExp(actualYear+'年'));
  assert.doesNotMatch(await page.locator('#historyDialogTitle').textContent(),/1993\/1994/);
  assert.ok((await page.locator('#historyDialogRows tr td:nth-child(4)').allTextContents()).every(value=>value===''||value==='现任'));
  await page.locator('#closeHistoryResult').click();
 }

 await page.locator('#historyOffice').selectOption('council');
 await page.waitForFunction(()=>History2022View.office()==='council'&&History2022View.snapshot()?.contests.some(c=>c.election_id==='1994-council-counties'));
 assert.match(await page.locator('#historyBoundaryNote').textContent(),/金门可查已核实的部分候选人资料/);
 await page.locator('#historyPartialCouncilReturns summary').click();
 assert.equal(await page.locator('#historyPartialCouncilReturns tbody tr.history-elected-row').count(),16);
 assert.match(await page.locator('#historyPartialCouncilReturns').textContent(),/22,227/);
 const nonWinners=page.locator('#historyPartialCouncilReturns tbody tr:not(.history-district-divider):not(.history-elected-row)');
 assert.equal(await nonWinners.count(),19);
 assert.deepEqual(await nonWinners.filter({hasText:'陈沧江'}).locator('td').allTextContents(),
  ['第4选举区','','陈沧江','男','','中国国民党','371','','']);
 await page.locator('#historyPartialCouncilReturns summary').click();
 await page.locator('#historyCounty').selectOption('台北县');
 await page.locator('#returnTaiwanMap').waitFor({state:'visible'});
 assert.match(await page.locator('#scopeTitle').textContent(),/^1994 县市议员 · 台北县(?: ·|$)/);
 assert.ok(await page.locator('#historySeatBadges [data-history-seat-badge]').count()>0);
 await page.locator('#regions [data-region="history-1994-council-counties:台北县:regional:第8选举区"]').press('Enter');
 assert.match(await page.locator('#historyDialogTitle').textContent(),/1994年 县市议员选举结果/);
 assert.doesNotMatch(await page.locator('#historyDialogTitle').textContent(),/1993\/1994/);
 assert.match(await page.locator('#historyDialogMessage').textContent(),/1994-01-29/);
 assert.ok((await page.locator('#historyDialogRows tr td:nth-child(4)').allTextContents()).every(value=>value===''||value==='现任'));
 assert.equal(await page.locator('#historyDialogMessage a').getAttribute('href'),'https://web.cec.gov.tw/tpcec/article/list/1271');
 assert.match(await page.locator('#historyDialogRows').textContent(),/周雅淑/);
 await page.locator('#closeHistoryResult').click();
 await openHistoryMapSettings(page);await page.locator('#historyMetric').selectOption('votes');
 const projections=await page.locator('#regions > g[transform]').evaluateAll(groups=>groups.map(g=>g.getAttribute('transform')));
 assert.ok(projections.length>0);
 assert.ok(projections.every(transform=>!/(?:NaN|Infinity)/.test(transform)));
 await page.locator('#returnTaiwanMap').click();
 assert.equal(await page.locator('#historyCounty').inputValue(),'');
});

test('All archived mayor and council national maps distinguish verified seat pluralities from incomplete party records',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 for(const office of ['mayor','council']){
  await page.locator('#historyOffice').selectOption(office);
  for(const year of await page.evaluate(office=>HistoryElectionCatalog.mapYears(office,window.HISTORY_2026_RESULTS_AVAILABLE===true),office)){
   await page.locator('#historyYear').selectOption(String(year));
   await page.waitForFunction(({office,year})=>History2022View.office()===office&&History2022View.snapshot()?.year===year,{office,year});
   const failures=await page.evaluate(office=>{
    const winners=new Map(),partial=new Set(),districtWinners=new Map(),snapshot=History2022View.snapshot(),combined=office==='council'&&History2022View.allCouncil();
    for(const row of snapshot.rows){
     if(row.type!==office||!row.elected||row.level!==(office==='mayor'?'county':'district'))continue;
     const county=simplify(row.county),raw=simplify(row.party),party=raw.startsWith('无党籍')?'无党籍':raw;
     const key=combined?HistoryCore.identity(row.electorate)+'|'+county:county;
     if(office==='council'&&HistoryCore.historicalParty(raw)==='政党资料缺失')partial.add(key);
     const districtKey=[county,HistoryCore.identity(row.electorate),HistoryCore.districtNumber(row.district)].join('|');districtWinners.set(districtKey,(districtWinners.get(districtKey)||0)+1);
     if(!winners.has(key))winners.set(key,new Map());
     const tally=winners.get(key);
     tally.set(party,(tally.get(party)||0)+1);
    }
    if(office==='council'&&snapshot.contests&&snapshot.elections){const ids=new Set(snapshot.elections.filter(e=>e.office==='council').map(e=>e.election_id));for(const c of snapshot.contests.filter(c=>ids.has(c.election_id))){const county=simplify(c.county_name),identity=HistoryCore.identity(c.electorate),district=HistoryCore.districtNumber(c.district_name),key=combined?identity+'|'+county:county;if(!Number.isSafeInteger(c.seats)||(districtWinners.get([county,identity,district].join('|'))||0)!==c.seats)partial.add(key);}}
    const items=new Map(History2022View.items().map(f=>[combined?f.electorate+'|'+f.county:f.county,f.id]));
    const paths=new Map([...document.querySelectorAll('#regions path[data-region]')].map(p=>[p.dataset.region,p]));
    return [...winners].flatMap(([county,tally])=>{
     const leading=[...tally].sort((a,b)=>b[1]-a[1]);
     const colors=[...new Set(leading.filter(([,seats])=>seats===leading[0][1]).map(([party])=>predictionParty(party).color))];
     const path=paths.get(items.get(county)),fill=path?.getAttribute('fill');
     if(partial.has(county))return path?.dataset.mapStatus==='partial-seats'&&fill==='#d5ddd7'?[]:[{county,fill,status:path?.dataset.mapStatus,expected:'partial-seats / #d5ddd7'}];
     if(colors.length===1)return fill===colors[0]?[]:[{county,fill,expected:colors[0]}];
     const id=fill?.match(/^url\(#(.+)\)$/)?.[1],pattern=id&&document.getElementById(id);
     const shown=new Set([...pattern?.children||[]].map(child=>child.getAttribute('fill')));
     return colors.every(color=>shown.has(color))?[]:[{county,fill,expected:colors}];
    });
   },office);
   assert.deepEqual(failures,[],office+' '+year);
  }
 }
});


test('Historical atlas opens the actual early mayor cycle in spectrum without a modern denominator',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);
 await page.locator('#historyYear').selectOption('1989');
 await page.waitForFunction(()=>window.HistoryEarlyWorkspace?.ready({office:'mayor',year:1989}));
 await page.locator('#historyOpenTrends').click();
 await page.locator('#observationContent h3').filter({hasText:'1989年 · 县市长'}).waitFor({timeout:60000});
 await page.locator('#observationContent').getByText(/已收录当选人 21 席/).waitFor();
 await page.locator('#historyViewTrends').click();
 await page.locator('#trendArchives button').filter({hasText:'1989'}).waitFor();
 assert.equal(await page.locator('#trendYears input[value="1989"]').count(),0);
});
test('Historical trends follow sidebar election, year, scope and metric with matching metric and party-share charts',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 await page.locator('#categoryAnalysis').click();await page.locator('#historyTrendsPanel').waitFor({state:'visible'});
 await page.locator('#trendCharts svg').first().waitFor({timeout:60000});
 assert.equal(await page.locator('#historyTrendsPanel').isVisible(),true);
 assert.equal(await page.locator('#trendCharts .trend-card svg').count(),3);
 assert.equal(await page.locator('#trendCharts .trend-card svg[aria-label*="政党得票数趋势"]').count(),1);
 assert.equal(await page.locator('#trendOffice,#trendCounty,#trendMetric,#trendBallot').count(),0);
 await page.locator('#historyCounty').selectOption('台北市');
 await page.locator('#trendSelectNone').click();
 await page.locator('#trendYears input[value="2018"]').check();
 await page.locator('#trendYears input[value="2022"]').check();
 await page.waitForFunction(()=>document.querySelector('#trendStatus').textContent.includes('2 届'));
 assert.match(await page.locator('#trendScope').textContent(),/台北市/);
 await openHistoryMapSettings(page);await page.locator('#historyMetric').selectOption('share');
 await page.locator('#trendCharts .trend-card svg[data-trend-line-chart][aria-label*="得票率"]').first().waitFor();
 assert.equal(await page.locator('#trendCharts .trend-card svg').count(),3);
 assert.equal(await page.locator('#trendCharts .trend-card svg[aria-label*="政党得票数趋势"]').count(),1);
 assert.doesNotMatch(await page.locator('#trendCharts').textContent(),/投票率与有效率|候选人与当选人结构/);
 const graph=page.locator('#trendCharts .trend-card svg').first();
 assert.ok(await graph.locator('circle[role="button"]').count()>0);
 const csvDownload=page.waitForEvent('download');await page.locator('#trendCsv').click();assert.match((await csvDownload).suggestedFilename(),/历史趋势.*csv/);
 const svgDownload=page.waitForEvent('download');await page.locator('#trendCharts .trend-card').first().locator('.chart-download summary').click();await page.locator('#trendCharts .trend-card').first().getByRole('button',{name:'SVG',exact:true}).click();assert.match((await svgDownload).suggestedFilename(),/\.svg$/);
 await page.locator('#historyYear').selectOption('2018');
 await page.waitForFunction(()=>History2022View.snapshot()?.year===2018&&document.querySelector('#trendStatus').textContent.includes('2 届'));
 assert.match(await page.locator('#trendCharts svg[data-trend-line-chart]').first().textContent(),/2022/);
 assert.equal(await page.locator('#trendStart').count(),0);
 await page.locator('#categoryHistory').click();await page.locator('#historyTrendsPanel').waitFor({state:'hidden'});assert.equal(await page.locator('#historyTrendsPanel').isVisible(),false);
 await page.locator('#categoryAnalysis').click();await page.locator('#historyTrendsPanel').waitFor({state:'visible'});assert.equal(await page.locator('#historyTrendsPanel').isVisible(),true);
});

test('Mayor party seat trends omit years before the party enters the election',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 await page.locator('#historyOffice').selectOption('mayor');
 await page.locator('#historyCounty').selectOption('');
 await openHistoryMapSettings(page);await page.locator('#historyMetric').selectOption('party');
 await page.locator('#categoryAnalysis').click();
 await page.locator('#historyTrendsPanel').waitFor({state:'visible'});
 await page.locator('#trendYears input[value="2014"]').waitFor({timeout:60000});
 await page.locator('#trendSelectNone').click();
 for(const year of [2014,2018,2022])await page.locator('#trendYears input[value="'+year+'"]').check();
 const graph=page.locator('#trendCharts svg[aria-label*="政党当选席次趋势"]').first();
 await graph.waitFor({timeout:120000});
 const series=graph.locator('[data-trend-seat-label="台湾民众党"]');
 await series.first().waitFor();
 const years=await series.evaluateAll(nodes=>nodes.map(node=>Number(node.dataset.trendSeatYear)));
 assert.deepEqual(years,[2022],'the party has no pre-entry points, while its 2022 elected result remains visible');
});
test('Legislative seat trends default to all years and show complete integer parliament seats',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 await page.locator('#historyOffice').selectOption('legislative');
 await page.waitForFunction(()=>History2022View.office()==='legislative');
 await page.locator('#categoryAnalysis').click();await page.locator('#historyTrendsPanel').waitFor({state:'visible'});
 await page.locator('.trend-parliament-card svg').first().waitFor({timeout:60000});
 assert.equal(await page.locator('#trendYears input:checked').count(),10);
 assert.match(await page.locator('#trendScope').textContent(),/全部类型（总席次；不分区票得票率）/);
 assert.equal(await page.locator('#trendCharts table').first().locator('thead th').last().textContent(),'合计');
 assert.equal(await page.locator('#trendCharts table').last().locator('thead th').last().textContent(),'合计');
 const graph=page.locator('#trendCharts > .trend-card svg').first();
 assert.ok((await graph.locator('[data-trend-axis-tick]').allTextContents()).every(v=>/^\d+$/.test(v)));
 assert.deepEqual((await graph.locator('[data-trend-total]').allTextContents()).map(Number),[161,164,225,225,225,113,113,113,113,113]);
 const expected=await page.evaluate(async()=>{const rows=await Promise.all(HistoryLegislative.YEARS.map(async y=>{const s=await HistoryLegislative.load(y);return HistoryTrends.allLegislativeSeats(s,HistoryLegislativeParty.build(y,s),simplify)}));return {parties:HistoryTrends.legislativeSeatTrendParties(rows),rows:rows.map(r=>({year:r.year,parties:r.parties}))}});
 const plain=p=>p.replace(/[“”]/g,'');
 const legends=(await graph.locator('[data-trend-legend]').evaluateAll(ns=>ns.map(n=>n.getAttribute('data-trend-legend')))).map(plain);
 const orderedExpected=await page.evaluate(parties=>[...parties].sort(HistoryCore.compareChartParties),expected.parties);
 assert.deepEqual(legends,orderedExpected.map(plain));assert.ok(!legends.includes('其他政党'));
 assert.equal(await graph.getAttribute('data-trend-seat-plot-height'),'410');
 const segments=await graph.locator('[data-trend-seat-segment]').evaluateAll(ns=>ns.map(n=>({count:Number(n.getAttribute('data-trend-seat-count')),height:Number(n.getAttribute('height'))})));
 assert.ok(segments.some(s=>s.count===1));assert.ok(segments.every(s=>Math.abs(s.height/s.count-410/300)<1e-8),'every seat retains exactly the same scale');
 assert.ok(segments.filter(s=>s.count===1).every(s=>s.height>1.3),'one-seat parties receive more visible area');
 const labels=await graph.locator('[data-trend-seat-label]').evaluateAll(ns=>ns.map(n=>({year:Number(n.getAttribute('data-trend-seat-year')),party:n.getAttribute('data-trend-seat-label'),value:Number(n.firstChild.textContent),title:n.querySelector('title')?.textContent,aria:n.getAttribute('aria-label')})));
 const expectedLabels=expected.rows.flatMap(r=>Object.entries(r.parties).filter(([,v])=>v>0).map(([p,v])=>r.year+'|'+plain(p)+'|'+v)).sort();
 assert.deepEqual(labels.map(l=>l.year+'|'+plain(l.party)+'|'+l.value).sort(),expectedLabels);
 assert.ok(labels.every(l=>l.title?.includes(l.value+'席')&&l.aria?.includes(plain(l.party))||l.title?.includes(l.party)&&l.aria?.includes(l.value+'席')));
 for(const position of ['inside','outside']){
  const number=graph.locator('[data-trend-seat-position="'+position+'"]').first();
  const party=await number.getAttribute('data-trend-seat-label'),count=await number.evaluate(n=>n.firstChild.textContent);
  await number.hover();assert.ok(plain(await page.locator('#trendPointReadout strong').textContent()).includes(plain(party)));assert.ok((await page.locator('#trendPointReadout strong').textContent()).includes(count+'席'));
 }

 const last=page.locator('.trend-parliament-card').last();
 assert.equal(await last.locator('[data-seat-dot]').count(),113);
 assert.equal(await last.locator('[data-majority-seats]').getAttribute('data-majority-seats'),'57');
 assert.equal(await last.locator('[data-seat-year]').count(),1);
 assert.equal(await last.locator('[data-seat-total]').textContent(),'113席');
 const groups=await last.locator('[data-seat-party]').evaluateAll(ns=>ns.map(n=>n.dataset.seatParty));assert.equal(groups[0],'民主进步党');assert.equal(groups.at(-1),'中国国民党');
 assert.ok(await last.locator('image[data-seat-logo="中国国民党"]').count());assert.ok(await last.locator('image[data-seat-logo="民主进步党"]').count());
 const mode=page.locator('#parliamentDisplayMode');
 assert.equal(await mode.count(),1);
 assert.equal(await page.getByLabel('席次图显示内容',{exact:true}).count(),0);
 await mode.selectOption('chart');
 assert.equal(await page.locator('.trend-parliament-card [data-seat-ballot]').count(),0);
 assert.equal(await last.locator('[data-seat-dot]').count(),113);
 const [chartFile]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'合并导出 SVG',exact:true}).click()]);
 const chartSource=await readFile(await chartFile.path(),'utf8');
 assert.doesNotMatch(chartSource,/data-seat-ballot=/);
 await mode.selectOption('summary');
 assert.equal(await last.locator('[data-seat-ballot="total"]').count(),1);
 assert.equal(await last.locator('[data-seat-ballot]:not([data-seat-ballot="total"])').count(),0);
 const [summaryFile]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'合并导出 SVG',exact:true}).click()]);
 const summarySource=await readFile(await summaryFile.path(),'utf8');
 assert.match(summarySource,/data-seat-ballot="total"/);assert.doesNotMatch(summarySource,/data-seat-ballot="regional"/);
 await last.locator('.chart-download summary').click();
 const [singleFile]=await Promise.all([page.waitForEvent('download'),last.getByRole('button',{name:'SVG',exact:true}).click()]);
 const singleSource=await readFile(await singleFile.path(),'utf8');
 assert.match(singleSource,/data-seat-ballot="total"/);assert.doesNotMatch(singleSource,/data-seat-ballot="regional"/);
 await mode.selectOption('full');assert.ok(await last.locator('[data-seat-ballot="regional"]').count());
 await page.locator('#trendSelectNone').click();await page.locator('#trendYears input[value="2024"]').check();
 await page.waitForFunction(()=>document.querySelectorAll('.trend-parliament-card [data-seat-dot]').length===113);
 assert.equal(await page.locator('.trend-parliament-card').count(),1);
});

test('Historical council trends resolve former names and show pre-merger county and city separately',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 await page.locator('#historyOffice').selectOption('council');
 await page.waitForFunction(()=>History2022View.office()==='council');
 await page.locator('#historyCounty').selectOption('新北市');
 await page.locator('#categoryAnalysis').click();await page.locator('#historyTrendsPanel').waitFor({state:'visible'});
 await page.locator('.trend-parliament-card[data-seat-title*="1994 · 台北县"]').waitFor({timeout:60000});
 assert.match(await page.locator('.trend-parliament-card [data-seat-year]').first().textContent(),/1994 · 台北县/);
 await page.locator('#historyCounty').selectOption('高雄市');
 const cards=page.locator('.trend-parliament-card[data-seat-year]');
 await cards.filter({hasText:'1994 · 高雄县'}).waitFor();
 const labels=await cards.evaluateAll(nodes=>nodes.map(n=>n.dataset.seatTitle));
 assert.ok(labels.includes('1994 · 高雄县'));assert.ok(labels.includes('1994 · 高雄市'));assert.ok(labels.includes('2010 · 高雄市'));
 assert.equal(labels.filter(x=>x.startsWith('2010')).length,1);
 const group=page.locator('.trend-merge-section').filter({has:page.locator('.trend-merge-title').filter({hasText:'候选人票得票率趋势'})});
 assert.equal(await group.count(),1);
 assert.deepEqual(await group.locator('.trend-card-heading h4').allTextContents(),['原高雄市','原高雄县','合并后高雄市']);
 assert.equal(await group.locator('.trend-card > .data-help').count(),0);
 assert.equal(await group.locator('svg[data-trend-export-viewbox]').count(),3);
 const mergedGraphs=group.locator('svg[data-trend-export-viewbox]');
 const axes=await mergedGraphs.evaluateAll(graphs=>graphs.map(g=>[...g.querySelectorAll('[data-trend-axis-tick]')].map(t=>t.textContent)));
 assert.deepEqual(axes[0],axes[1]);assert.deepEqual(axes[1],axes[2]);
 const legend=group.locator('[data-trend-legend][role="checkbox"]').first();
 const party=await legend.getAttribute('data-trend-legend');
 await legend.press('Enter');
 const visibleMarks=()=>group.locator('[data-trend-series]').evaluateAll((marks,name)=>marks.filter(m=>m.getAttribute('data-trend-series')===name).map(m=>m.getAttribute('display')),party);
 assert.ok((await visibleMarks()).every(v=>v==='none'));
 assert.ok((await group.locator('[data-trend-legend][role=checkbox]').evaluateAll((ns,name)=>ns.filter(n=>n.dataset.trendLegend===name).map(n=>n.getAttribute('aria-checked')),party)).every(v=>v==='false'));
 await legend.press('Enter');assert.ok((await visibleMarks()).every(v=>v===null));
 const layout=page.locator('.trend-merge-layout').filter({has:page.locator('[data-trend-scope="合并后高雄市"]')}).last();
 assert.deepEqual(await layout.locator('[data-trend-scope]').evaluateAll(cards=>cards.map(card=>card.dataset.trendScope)),['原高雄市','原高雄县','合并后高雄市']);
 assert.equal(await layout.locator('[data-trend-scope="合并后高雄市"] svg').getAttribute('viewBox').then(v=>Number(v.split(' ')[3])>600),true);
 const pair=page.locator('.trend-parliament-pair[data-seat-year="1994"]');
 assert.equal(await pair.count(),2);
 assert.deepEqual((await pair.locator('[data-seat-date]').allTextContents()).map(text=>text.match(/\d{4}-\d{2}-\d{2}/)?.[0]),['1994-01-29','1994-12-03']);
 assert.equal(await pair.locator('[data-majority-seats]').count(),2);
 assert.equal(await page.locator('.trend-parliament-card:not([data-seat-year="2026"]) svg').count(),12);
 if(await page.locator('#trendYears input[value="2026"]:checked').count()){
  assert.equal(await page.locator('.trend-parliament-card[data-seat-year="2026"] svg').count(),1);
 }
});

test('Sidebar keeps workspace navigation first and site information accessible without redundant controls',async t=>{
 const page=await pageFor(t);
 assert.equal(await page.locator('.brand small').count(),0);
 assert.equal(await page.locator('.intro > .eyebrow').count(),0);
 assert.equal(await page.locator('.sidebar .intro > .workspace-categories:first-child').count(),1);
 assert.equal(await page.locator('.sidebar #siteAbout').count(),1);
 assert.equal(await page.locator('.intro > h1, .intro > p, #historyFromPrediction, #editLegend, #legendDialog').count(),0);
 assert.equal(await page.locator('#siteAbout').isVisible(),true);
 assert.equal(await page.locator('.sidebar .section-label > span:first-child').count(),0);
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 assert.equal(await page.locator('#historyControls .section-label').innerText(),'选举与范围');
 assert.equal(await page.locator('.settings-panel .section-label').innerText(),'地图外观');
 assert.equal(await page.locator('#siteAbout').isVisible(),true);
 assert.equal(await page.locator('#siteGuide').count(),0);assert.equal(await page.locator('header #managePlans').count(),0);assert.equal(await page.locator('.sidebar #managePlans').count(),1);
 assert.equal(await page.locator('#siteAbout').evaluate(el=>el.tagName),'SECTION');
 assert.equal(await page.locator('#siteAbout .about-sources').isVisible(),true);
 assert.equal(await page.locator('#siteAbout .about-credits').isVisible(),true);
});

test('Shareable URL restores history and future query settings',async t=>{
 const page=await pageFor(t);
 const target='#/history/mayor/2022/'+encodeURIComponent('台北市')+'?level=town&metric=share&view=overview';
 await page.goto(base+target);
 await page.waitForFunction(()=>window.History2022View?.routeSelection?.().county==='台北市'&&window.History2022View.routeSelection().level==='town'&&window.History2022View.routeSelection().metric==='share');
 assert.equal(await page.locator('#historyOffice').inputValue(),'mayor');
 await page.waitForFunction(()=>window.HistoryWorkspace?.selection().view==='overview');
 await openHistoryMapSettings(page);await page.locator('#historyMetric').selectOption('votes');
 await page.waitForFunction(()=>location.hash.includes('metric=votes'));
 await page.goBack();await page.waitForFunction(()=>window.History2022View?.routeSelection?.().metric==='share');
 await page.reload();await page.waitForFunction(()=>window.History2022View?.routeSelection?.().county==='台北市'&&window.History2022View.routeSelection().metric==='share');
 await page.goto(base+'#/prediction/2026/mayor/'+encodeURIComponent('高雄市')+'?level=town');
 await page.waitForFunction(()=>state.county==='高雄市'&&state.workspaceMode==='free'&&state.level==='towns');
 await page.locator('#categoryFuture').click();
 await page.waitForFunction(()=>location.hash.startsWith('#/free/'));
});

test('Archive maps do not fetch trend scripts before the trend view is selected',async t=>{
 const page=await pageFor(t);const requested=[];
 page.on('request',req=>requested.push(new URL(req.url()).pathname));
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 assert.equal(await page.evaluate(()=>!!window.HistoryTrendsUI),false);
 assert.ok(!requested.some(path=>/history-trends(?:-ui)?\.js$/.test(path)));
 await page.locator('#categoryAnalysis').click();await page.locator('#historyTrendsPanel').waitFor({state:'visible'});
 await page.locator('#trendYears').waitFor({timeout:60000});
 assert.equal(await page.evaluate(()=>!!window.HistoryTrendsUI),true);
 assert.ok(requested.some(path=>path.endsWith('/history-trends-ui.js')));
});


test('Fixed election choices are hidden and restored when choices become available',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 await page.locator('#historyOffice').selectOption('legislative');
 await page.waitForFunction(()=>History2022View.office()==='legislative'&&document.querySelector('#historyElectorate').value==='all');
 await page.waitForFunction(()=>document.querySelector('#historyMetric').hasAttribute('data-election-fixed-choice'));
 await openHistoryMapSettings(page);
 assert.equal(await page.locator('#historyMetric').isVisible(),false);
 assert.equal(await page.locator('#historyScale').isVisible(),true,'all types still support county and township');
 await page.locator('#historyYear').selectOption('1992');
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===1992);
 await page.locator('#historyElectorate').selectOption('party');
 await page.waitForFunction(()=>document.querySelector('#historyScale').value==='county');
 assert.equal(await page.locator('#historyScale').isVisible(),true,'1992 derived party votes have selectable geographic scales');
 assert.ok((await page.locator('#historyScale option').evaluateAll(options=>options.map(o=>o.value))).includes('town'));
 await page.locator('#historyElectorate').selectOption('regional');
 await page.waitForFunction(()=>!document.querySelector('#historyScale').hasAttribute('data-election-fixed-choice')&&!document.querySelector('#historyMetric').hasAttribute('data-election-fixed-choice'));
 assert.equal(await page.locator('#historyScale').isVisible(),true);
 assert.equal(await page.locator('#historyMetric').isVisible(),true);
});


test('Repeated historical statistics renders retain identical data and DOM nodes',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022&&window.HistoryWorkspace?.overview());
 await page.locator('#historyViewOverview').click();
 await page.waitForFunction(()=>window.HistoryWorkspace?.selection().view==='overview'&&document.querySelector('#historyOverviewCards .history-overview-card'));
 const checks=await page.evaluate(()=>{
  const result=HistoryWorkspace.result(),overview=HistoryWorkspace.overview();
  const card=document.querySelector('#historyOverviewCards .history-overview-card');
  const option=document.querySelector('#historyOverviewScope option');
  HistoryWorkspace.render();HistoryWorkspace.render();
  return{result:result===HistoryWorkspace.result(),overview:overview===HistoryWorkspace.overview(),
   card:card===document.querySelector('#historyOverviewCards .history-overview-card'),
   option:option===document.querySelector('#historyOverviewScope option')};
 });
 assert.deepEqual(checks,{result:true,overview:true,card:true,option:true});
 await page.locator('#historyViewOverview').click();
 await page.locator('#historyYear').selectOption('2018');
 await page.waitForFunction(()=>History2022View.snapshot()?.year===2018&&HistoryWorkspace.result()?.index?.snapshot?.year===2018);
 assert.equal(await page.evaluate(()=>HistoryWorkspace.result().index.snapshot.year),2018);
});

test('Returning to the same historical trend preserves its rendered graph',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 await page.locator('#categoryAnalysis').click();await page.locator('#historyTrendsPanel').waitFor({state:'visible'});
 const lineChart=page.locator('#trendCharts svg[data-trend-line-chart]').first();
 await lineChart.waitFor({timeout:60000});
 await lineChart.evaluate(graph=>{window.__trendReuseGraph=graph});
 await page.locator('#categoryHistory').click();await page.locator('#historyTrendsPanel').waitFor({state:'hidden'});
 await page.locator('#categoryAnalysis').click();
 await lineChart.waitFor({timeout:60000});
 assert.equal(await lineChart.evaluate(graph=>window.__trendReuseGraph===graph),true);
});


test('Changing historical map metric preserves unchanged dropdown options',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 await page.locator('#historyCounty').selectOption('台北市');
 const before=await page.evaluate(()=>{
  window.__p1ScaleOption=document.querySelector('#historyScale option');
  window.__p1CountyOption=document.querySelector('#historyCounty option');
  window.__p1MetricOption=document.querySelector('#historyMetric option');
  return [window.__p1ScaleOption,window.__p1CountyOption,window.__p1MetricOption].every(Boolean);
 });
 assert.equal(before,true);
 await openHistoryMapSettings(page);await page.locator('#historyMetric').selectOption('share');
 assert.equal(await page.evaluate(()=>window.__p1ScaleOption===document.querySelector('#historyScale option')&&window.__p1CountyOption===document.querySelector('#historyCounty option')&&window.__p1MetricOption===document.querySelector('#historyMetric option')),true);
 await openHistoryMapSettings(page);await page.locator('#historyMetric').selectOption('votes');
 assert.equal(await page.evaluate(()=>window.__p1MetricOption===document.querySelector('#historyMetric option')),true);
});


test('Roster geography index and paged history preserve the original records and ordering',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 const check=await page.evaluate(()=>{
  const ds=candidateDatabase.districts;
  const matching=ds.every(d=>directoryDistrictForRegion(d.type,{county:d.county,id:d.mapRegionId})===ds.find(x=>x.type===d.type&&x.county===d.county&&x.mapRegionId===d.mapRegionId));
  const expected=[...ds].sort((a,b)=>COUNTY_ORDER.indexOf(a.county)-COUNTY_ORDER.indexOf(b.county)).map(d=>d.id);
  const got=orderedDistricts();got.reverse();
  const order=JSON.stringify(orderedDistricts().map(d=>d.id))===JSON.stringify(expected);
  const search=ds.every(d=>directorySearchText(d)===normalizePlace(d.county+d.name+d.scope+directoryCandidates(d).map(c=>candidateDisplayName(c)+c.nameOriginal+c.party).join(' ')));
  return {matching,order,search};
 });
 assert.deepEqual(check,{matching:true,order:true,search:true});
 await openHistory2022Fixture(page);await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022&&document.querySelector('#historyLoadStatus').hidden);
 await page.locator('#historyOffice').selectOption('council');await page.waitForFunction(()=>History2022View.office()==='council'&&document.querySelector('#historyLoadStatus').hidden);
 await page.locator('#historyViewCandidates').click();
 const rows=page.locator('#historyResults tbody tr:not(.history-district-divider)');
 await rows.first().waitFor();const first=await rows.allTextContents();
 const groups=page.locator('#historyResults tbody .history-district-divider');
 const lastGroup=await groups.last().innerText();
 assert.ok(first.length>0&&first.length<=100);
 await page.locator('#historyNext').click();assert.notDeepEqual(await rows.allTextContents(),first);
 assert.notEqual(await groups.first().innerText(),lastGroup,'the next constituency starts a new page');
 const nextGroupSize=await groups.first().evaluate(row=>{
  let n=0;while((row=row.nextElementSibling)&&!row.classList.contains('history-district-divider'))n++;return n;
 });
 assert.ok(first.length+nextGroupSize>100,'the next intact group could not fit on the previous page');
 await page.locator('#historyPrev').click();assert.deepEqual(await rows.allTextContents(),first);
 await page.locator('#historySearch').fill('ZZZ-不存在-987654');assert.match(await page.locator('#historyResults').textContent(),/没有符合当前搜索/);
 await page.locator('#historyResults').getByRole('button',{name:'清除筛选'}).click();assert.deepEqual(await rows.allTextContents(),first);
});

test('Historical search distinguishes no matches from missing archives and resets filters',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 await page.locator('#historyViewCandidates').click();
 await page.locator('#historyCounty').selectOption('台北市');
 await page.locator('#historyResults .history-candidate-table').waitFor();
 assert.equal(await page.locator('#historyPager').isVisible(),false);
 await page.locator('#historySearch').fill('ZZZ-不存在-987654');
 assert.match(await page.locator('#historyResults').textContent(),/没有符合当前搜索或政党筛选/);
 assert.equal(await page.locator('#historyPager').isVisible(),false);
 await page.locator('#historyResults').getByRole('button',{name:'清除筛选'}).click();
 assert.equal(await page.locator('#historySearch').inputValue(),'');
 assert.ok(await page.locator('#historyResults .history-candidate-table tbody tr').count()>0);
});

test('Mobile legislative candidate results retain essential columns and expandable details',async t=>{
 const page=await pageFor(t,{width:390,height:844});
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 await page.locator('#historyOffice').selectOption('legislative');
 await page.waitForFunction(()=>window.History2022View?.office()==='legislative'&&window.History2022View?.snapshot()?.office==='legislative');
 await page.locator('#historyElectorate').selectOption('regional');
 await page.locator('#historyViewCandidates').click();
 const table=page.locator('#historyResults .history-legislative-table');
 await table.waitFor();
 const row=table.locator('tbody tr:not(.history-district-divider)').first();
 // County and district are row-group headings. Match data to the rendered columns.
 assert.ok((await table.locator('.history-district-divider th').first().innerText()).trim());
 const headers=await table.locator('thead th').allTextContents();
 assert.deepEqual(headers,['号次','候选人','性别','选举时现任','政党','得票数','得票率','当选']);
 assert.equal(await row.locator('td').count(),headers.length);
 for(const [i,name] of headers.entries()){
  const visible=['候选人','政党','得票数','得票率','当选'].includes(name);
  assert.equal(await row.locator('td').nth(i).isVisible(),visible,name);
 }
 const detail=row.locator('.legislative-mobile-details');await detail.locator('summary').click();
 assert.match(await detail.locator('dl').innerText(),/号次/);
 await page.setViewportSize({width:1440,height:950});
 assert.equal(await row.locator('td').nth(0).isVisible(),true);
 assert.equal(await detail.isVisible(),false);
});


test('Exported administrative index wraps long names without clipping or dropping rows',async t=>{
 const page=await pageFor(t);
 const result=await page.evaluate(()=>{
  const entries=Array.from({length:8},(_,i)=>({number:String(i+1),name:'同名选区',group:'高雄市 · 山地少数民族 · 历史选举区',town:'很长的行政区名称'+i}));
  const metrics=numberTableExportMetrics(entries,2),root=svgEl('svg',{xmlns:NS});
  appendNumberTableExport(root,entries,0,0,2);
  const texts=[...root.querySelectorAll('[data-map-number-key] text')].filter(t=>t.querySelector('tspan'));
  return {rowHeight:metrics.rowHeight,lines:metrics.nameLines.map(x=>x.length),names:texts.map(t=>t.textContent),expected:mapNumberSorted(entries).map(r=>mapNumberDisplayName(r,entries))};
 });
 assert.ok(result.rowHeight>34);assert.ok(result.lines.every(n=>n>1));
 assert.deepEqual(result.names,result.expected);
});


test('Restoring unchanged trend years preserves checkbox nodes and chart',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 await page.locator('#categoryAnalysis').click();await page.locator('#historyTrendsPanel').waitFor({state:'visible'});
 await page.locator('#trendCharts svg').first().waitFor({timeout:60000});
 const stable=await page.evaluate(()=>{
  const input=document.querySelector('#trendYears input'),graph=document.querySelector('#trendCharts svg');
  HistoryTrendsUI.restoreRouteYears(HistoryTrendsUI.routeYears());
  return input===document.querySelector('#trendYears input')&&graph===document.querySelector('#trendCharts svg');
 });
 assert.equal(stable,true);
 assert.equal(await page.locator('#trendSelectAll').isDisabled(),true);
 await page.locator('#trendSelectNone').click();
 assert.equal(await page.locator('#trendSelectNone').isDisabled(),true);
 assert.equal(await page.locator('#trendCsv').isDisabled(),true);
 await page.locator('#trendYears input[value="2022"]').check();
 await page.locator('#trendCharts svg').first().waitFor({timeout:60000});
 assert.equal(await page.locator('#trendSelectNone').isDisabled(),false);
});


test('Historical trend point opens the correct year and county on the map',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 await page.locator('#historyCounty').selectOption('台北市');
 await page.locator('#categoryAnalysis').click();await page.locator('#historyTrendsPanel').waitFor({state:'visible'});
 await page.locator('#trendYears').waitFor();
 await page.locator('#trendSelectNone').click();
 await page.locator('#trendYears input[value="2018"]').check();
 const point=page.locator('#trendCharts svg [role="button"][aria-label^="2018"]').first();
 await point.waitFor({timeout:60000});
 await point.press('Enter');
 await page.locator('#trendPointReadout').getByRole('button',{name:'查看该届结果'}).click();
 await page.waitForFunction(()=>History2022View.snapshot()?.year===2018&&History2022View.routeSelection().county==='台北市'&&HistoryWorkspace.selection().view==='map');
 assert.equal(await page.locator('#historyTrendsPanel').isVisible(),false);
 assert.equal(await page.locator('#historyCounty').inputValue(),'台北市');
 assert.equal(await page.locator('#historyYear').inputValue(),'2018');
});



test('Historical coverage floating window drags and resizes while keeping all election years',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.HistoryCoverage&&window.History2022View?.snapshot());
 await page.locator('#historyCoverageOpen').click();
 const dialog=page.locator('#historyCoverageDialog'),bar=dialog.locator('.floating-dialog-drag');
 await bar.waitFor({state:'visible'});
 assert.equal(await dialog.locator('[data-dialog-resize]').count(),4);
 assert.equal(await dialog.locator('#coverageYearFilter').count(),0);
 assert.equal(await bar.locator('#historyCoverageTitle').count(),1);
 const start=await dialog.boundingBox(),head=await bar.boundingBox();
 await page.mouse.move(head.x+head.width/2,head.y+head.height/2);
 await page.mouse.down();await page.mouse.move(head.x+head.width/2+38,head.y+head.height/2+20,{steps:4});await page.mouse.up();
 const moved=await dialog.boundingBox();
 assert.ok(Math.abs(moved.x-start.x-38)<=3);assert.ok(Math.abs(moved.y-start.y-20)<=3);
 const se=dialog.locator('[data-dialog-resize="se"]');
 const dragCorner=async(dx,dy)=>{const box=await se.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+dy,{steps:4});await page.mouse.up();};
 await dragCorner(55,35);
 const enlarged=await dialog.boundingBox();
 assert.ok(enlarged.width>=moved.width+50&&enlarged.height>=moved.height+30);
 await dragCorner(-90,-60);
 const reduced=await dialog.boundingBox();
 assert.ok(reduced.width<=enlarged.width-85&&reduced.height<=enlarged.height-55);
 await page.locator('#historyCoverageOffice').selectOption('president');
 await page.waitForFunction(()=>{
  const hs=[...document.querySelectorAll('#historyCoverageMatrix thead th')];
  const ys=window.HistoryPresidential.YEARS;
  return hs.length===ys.length+1&&ys.every((y,i)=>hs[i+1].textContent===HistoryLocal.yearLabel(y,'president'));
 },{},{timeout:90000});
 const years=await page.locator('#historyCoverageMatrix thead th').allTextContents();
 assert.equal(years.length,9);
 await page.locator('#coverageCountyFilter').fill('台北');
 assert.deepEqual(await page.locator('#historyCoverageMatrix thead th').allTextContents(),years);
 const cell=page.locator('#historyCoverageMatrix tbody button').first();
 await cell.click();assert.ok(await page.locator('#historyCoverageDetail h4').isVisible());
 await bar.getByRole('button',{name:'关闭',exact:true}).click();
 assert.equal(await dialog.isVisible(),false);
});

test('Historical coverage matrix opens on demand and reveals known partial archives',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 await page.locator('#historyCoverageOpen').click();
 await page.locator('#historyCoverageOffice').selectOption('township');
 await page.locator('#historyCoverageMatrix table').waitFor({timeout:90000});
 const real=await page.evaluate(async()=>{const s=await HistoryLocal.loadCycle(1994,'township');return HistoryCoverage.matrixEntry(HistoryCoverage.analyze(s,'township',simplify),'金门县',1994,'township')});assert.equal(real.status,'partial');assert.ok(real.partialArchives>0);
 const button=page.locator('#historyCoverageMatrix button[aria-label^="金门 1994 "]');assert.equal(await button.count(),1,await page.locator('#historyCoverageStatus').textContent());assert.equal(await button.getAttribute('data-coverage-status'),'partial');await button.click();
 assert.match(await page.locator('#historyCoverageDetail').textContent(),/部分档案条目/);
 const emblemAudit=page.locator('#historyEmblemCoverage');
 assert.equal(await emblemAudit.isVisible(),false,'emblem audit is not a public completeness control');
 // Exercise the retained audit renderer separately, without inventing a public entry.
 await emblemAudit.evaluate(details=>{details.open=true});
 await page.locator('#historyEmblemCoverageBody table').waitFor({state:'attached',timeout:30000});
 assert.match(await page.locator('#historyEmblemCoverageBody').textContent(),/待补齐/);
 assert.match(await page.locator('#historyEmblemCoverageBody table').textContent(),/中国台湾原住民党|没有待补齐记录/);
 await page.locator('#historyEmblemCoverageBody input[type=checkbox]').evaluate(input=>{input.checked=false;input.dispatchEvent(new Event('change',{bubbles:true}))});
 assert.match(await page.locator('#historyEmblemCoverageBody table').textContent(),/中国国民党/);
 assert.ok(await page.locator('#historyEmblemCoverageBody img').count()>0);

 assert.equal(await page.locator('#historyYear').inputValue(),'2022');
 await page.locator('#historyCoverageDialog').getByRole('button',{name:'关闭',exact:true}).click();
 assert.equal(await page.locator('#historyCoverageDialog').isVisible(),false);
});


test('Named local plans copy canvas edits independently and survive reload',async t=>{
 const page=await pageFor(t,{width:1440,height:950},false);
 await page.locator('#countyLevel').click();
 const id=await page.locator('#regions path[data-region]').first().getAttribute('data-region');
 await page.locator('#regions path[data-region="'+id+'"]').dispatchEvent('click');
 const original=await page.evaluate(()=>JSON.stringify(state.fills.counties));
 assert.notEqual(original,'{}');
 await page.locator('#managePlans').click();
 await page.locator('#planNameInput').fill('测试方案');
 await page.locator('#planCopy').click();
 assert.equal(await page.locator('#planError').textContent(),'');
 assert.equal(await page.evaluate(()=>JSON.stringify(state.fills.counties)),original);
 await page.locator('#planNameInput').fill('空白方案');
 await page.locator('#planCreate').click();
 assert.equal(await page.evaluate(()=>JSON.stringify(state.fills.counties)),'{}');
 assert.equal(await page.locator('#activePlanSelect option').count(),3);
 await page.locator('#activePlanSelect').selectOption('original');
 assert.equal(await page.evaluate(()=>JSON.stringify(state.fills.counties)),original);
 await page.locator('#planDialog').getByRole('button',{name:'关闭',exact:true}).click();
 await page.reload();await page.locator('#regions path[data-region]').first().waitFor();
 assert.equal(await page.evaluate(()=>JSON.stringify(state.fills.counties)),original);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('island-palette-plans-v1')).plans.length),3);
});

test('Canvas links open the public canvas and old forecast links restore only map geography',async t=>{
 const page=await pageFor(t,{width:1440,height:950},false);
 assert.equal(await page.evaluate(()=>state.workspaceMode),'free');
 assert.equal(await page.locator('#freeLayerPicker').isVisible(),true);
 assert.equal(await page.locator('#futureModes').isVisible(),false);
 assert.equal(await page.locator('#predictionModeChoices').isVisible(),false);
 assert.equal(await page.locator('#bulkPaintOpen').isVisible(),true);
 await page.goto(base+'#/prediction/2026/mayor/'+encodeURIComponent('台北市')+'?level=overlay');
 await page.waitForFunction(()=>state.workspaceMode==='free'&&state.level==='towns'&&state.county==='台北市'&&location.hash.startsWith('#/free/'));
 assert.equal(await page.locator('#freeLayerPicker').isVisible(),true);
});

test('Historical two-year comparison synchronizes maps, county selection and party change',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 await page.locator('#categoryAnalysis').click();await page.locator('#historyCompareOpen').click();
 await page.getByRole('button',{name:'同类选举变化分析'}).click();
 await page.locator('#compareOffice').selectOption('president');
 await page.locator('#compareMapA path').first().waitFor({timeout:90000});
 assert.ok(await page.locator('#compareMapB path').count()>=22);
 const before=await page.locator('#compareMapA').getAttribute('viewBox');
 await page.locator('#compareZoomIn').click();
 assert.notEqual(await page.locator('#compareMapA').getAttribute('viewBox'),before);
 assert.equal(await page.locator('#compareMapA').getAttribute('viewBox'),await page.locator('#compareMapB').getAttribute('viewBox'));
 await page.locator('#compareCounty').selectOption('台北市');
 await page.locator('#compareParty').selectOption('中国国民党');
 await page.locator('#compareMode').selectOption('share');
 assert.match(await page.locator('#compareMapTitleB').textContent(),/得票率变化/);
 assert.match(await page.locator('#compareTable').textContent(),/台北市/);
 assert.match(await page.locator('#compareLegend').textContent(),/百分点变化/);
 await page.locator('#historyViewTrends').click();
 assert.equal(await page.locator('#historyYear').inputValue(),'2022');
});


test('Mobile shortcuts, site information and touch zoom preserve saved map data',async t=>{
 const page=await pageFor(t,{width:390,height:844},false);
 assert.equal(await page.locator('#mobileResultsJump').textContent(),'地图填色');
 assert.equal(await page.locator('#mobileSettingsJump').textContent(),'地图与设置');
 assert.equal(await page.locator('#managePlans').isVisible(),true);
 assert.equal(await page.locator('#siteAbout').evaluate(el=>el.tagName),'SECTION');
 assert.equal(await page.locator('#siteAbout .about-sources').isVisible(),true);
 assert.equal(await page.locator('#siteAbout .about-credits').isVisible(),true);
 await page.locator('#mobileMapJump').click();
 await page.waitForFunction(()=>{
  const topbar=document.querySelector('.map-topbar'),b=topbar.getBoundingClientRect(),header=document.querySelector('header')?.getBoundingClientRect().bottom??0;
  const expected=Math.max((parseFloat(getComputedStyle(topbar).scrollMarginTop)||0)+(parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0),header+8);
  const root=document.scrollingElement;
  const nav=document.querySelector('.mobile-map-nav').getBoundingClientRect();
  const reachableTop=Math.max(expected,b.top+root.scrollTop-(root.scrollHeight-root.clientHeight));
  return root.scrollTop>0&&b.top>=header-1&&Math.abs(b.top-reachableTop)<4&&b.bottom<nav.top;
 });
 const result=await page.evaluate(()=>{
  const map=document.querySelector('#map'),p=map.querySelector('[data-region]'),r=map.getBoundingClientRect();
  const cx=r.left+r.width/2,cy=r.top+r.height/2;
  const before=map.viewBox.baseVal.width,original=JSON.stringify(state.fills),send=(target,type,id,x,y)=>target.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:id,button:0,clientX:x,clientY:y}));
  send(p,'pointerdown',11,cx-30,cy);send(p,'pointerdown',12,cx+30,cy);
  send(window,'pointermove',11,cx-60,cy);send(window,'pointermove',12,cx+60,cy);
  send(window,'pointerup',11,cx-60,cy);send(window,'pointerup',12,cx+60,cy);
  p.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:1}));
  return {before,after:view.w,unchanged:JSON.stringify(state.fills)===original,dialog:!!document.querySelector('dialog[open]')};
 });
 assert.ok(result.after<result.before);assert.equal(result.unchanged,true);assert.equal(result.dialog,false);
 assert.equal(await page.locator('#scopeTitle').evaluate(el=>el===document.activeElement),true,'map navigation focuses its heading');
 await page.locator('#mobileSettingsJump').click();
 await page.waitForFunction(()=>Math.abs(document.querySelector('.workspace-categories').getBoundingClientRect().top-76)<12);
 await openHistory2022Fixture(page);await page.waitForFunction(()=>window.History2022View?.active()&&window.History2022View.snapshot());
 assert.equal(await page.locator('#managePlans').isVisible(),false);
 assert.equal(await page.locator('#mobileResultsJump').textContent(),'结果列表');
 await page.locator('#categoryFuture').click();
 assert.equal(await page.locator('#managePlans').isVisible(),true);
 assert.equal(await page.locator('#mobileResultsJump').textContent(),'地图填色');
});
test('Management dialogs use available desktop width and stay within mobile viewport',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 
 await page.locator('#categoryFuture').click();
 await page.locator('#saved').click();
 assert.ok((await page.locator('#planDialog').boundingBox()).width>700);
 await page.locator('#planDialog').getByRole('button',{name:'关闭',exact:true}).click();
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 await page.locator('#categoryAnalysis').click();await page.locator('#historyCompareOpen').click();
 assert.ok((await page.locator('#historyCompareDialog').boundingBox()).width>800);
 await page.setViewportSize({width:390,height:844});
 const b=await page.locator('#historyCompareDialog').boundingBox();assert.ok(b.width<=390&&b.x>=0);
 assert.equal(await page.locator('#historyCompareDialog').evaluate(n=>n.tagName),'SECTION');assert.equal(await page.locator('#historyCompareDialog .compare-workspace-tabs').isVisible(),true);
});


test('Historical comparison seat changes, mayor turnover and downloadable SVG/CSV',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 await page.locator('#categoryAnalysis').click();await page.locator('#historyCompareOpen').click();
 await page.getByRole('button',{name:'同类选举变化分析'}).click();
 await page.locator('#compareOffice').selectOption('mayor');
 await page.locator('#compareExportSvg').waitFor({state:'visible'});
 await page.waitForFunction(()=>!document.getElementById('compareExportSvg').disabled,{},{timeout:90000});
 await page.locator('#compareParty').selectOption('中国国民党');
 await page.locator('#compareMode').selectOption('seats');
 assert.match(await page.locator('#compareMapTitleB').textContent(),/席次变化/);
 await page.locator('#compareMode').selectOption('turnover');
 assert.match(await page.locator('#compareMapTitleB').textContent(),/执政权变化/);
 assert.match(await page.locator('#compareTable').textContent(),/可比县市/);
 for(const [button,ext] of [['#compareExportSvg','.svg'],['#compareExportCsv','.csv']]){
  const [file]=await Promise.all([page.waitForEvent('download'),page.locator(button).click()]);
  assert.ok(file.suggestedFilename().endsWith(ext));
  assert.equal(await file.failure(),null);
 }
});


test('Unreadable legacy plan is preserved and available as a raw backup',async t=>{
 const context=await browser.newContext();t.after(()=>context.close());
 await context.addInitScript(()=>localStorage.setItem('island-palette-v1','{damaged-original'));
 const page=await context.newPage();
 await page.goto(base+'#/free/county');await page.locator('#regions path[data-region]').first().waitFor();
 const result=await page.evaluate(()=>{
  let error='';try{writeProject()}catch(e){error=e.message}
  return {error,raw:localStorage.getItem(KEY),bundle:localStorage.getItem(MapPlanStore.KEY)}
 });
 assert.match(result.error,/原有方案无法读取/);assert.equal(result.raw,'{damaged-original');assert.equal(result.bundle,null);
 
 await page.locator('#managePlans').click();
 assert.equal(await page.locator('#planBackupAll').isDisabled(),true);
 const raw=JSON.parse(await download(page,'#planRawBackup'));
 assert.equal(raw.legacy,'{damaged-original');
});
test('Full plan backup merges without replacing current forecast',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await selectMayor(page);
 await page.locator('#managePlans').click();
 const backup=JSON.parse(await download(page,'#planBackupAll'));
 const before=await page.evaluate(()=>JSON.stringify(state.predictions));
 page.once('dialog',d=>d.accept());
 await page.locator('#planBundleFile').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
 await page.waitForFunction(()=>document.querySelector('#activePlanSelect').options.length===2);
 assert.equal(await page.evaluate(()=>JSON.stringify(state.predictions)),before);
 assert.equal(await page.locator('#activePlanSelect').inputValue(),'original');
});

 test('Three core workspaces expose only their respective views',async t=>{
 const page=await pageFor(t);await openHistory2022Fixture(page);await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 assert.equal(await page.locator('#categoryHistory').getAttribute('aria-selected'),'true');assert.equal(await page.locator('#historyCoverageOpen').isVisible(),true);assert.equal(await page.locator('#historyCompareOpen').isVisible(),false);
 await page.locator('#categoryAnalysis').click();await page.locator('#historyTrendsPanel').waitFor({state:'visible'});
 assert.equal(await page.locator('#categoryAnalysis').getAttribute('aria-selected'),'true');assert.equal(await page.locator('#historyCoverageOpen').isVisible(),false);assert.equal(await page.locator('#historyCompareOpen').isVisible(),true);
 assert.equal(await page.locator('#analysisResultSection').isVisible(),true);assert.equal(await page.locator('#historyResultSection').isVisible(),false);assert.equal(await page.locator('#mapWithKey').isVisible(),false);assert.equal(await page.locator('#districtReference').isVisible(),false);
 await page.locator('#categoryHistory').click();await page.locator('#historyTrendsPanel').waitFor({state:'hidden'});assert.equal(await page.locator('#categoryHistory').getAttribute('aria-selected'),'true');assert.equal(await page.locator('#analysisResultSection').isVisible(),false);assert.equal(await page.locator('#mapWithKey').isVisible(),true);
 await page.locator('#categoryFuture').click();assert.equal(await page.locator('#categoryFuture').getAttribute('aria-selected'),'true');
 });

test('Observation topics remain isolated from the history map and removed batch download stays absent',async t=>{
 const page=await pageFor(t,{width:1440,height:950});await page.locator('#categoryAnalysis').click();
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 await page.locator('#observationAnalysisGroup').click();
 await page.locator('#observationContent svg[aria-label="政党半圆形席次构成图"]').waitFor({timeout:60000});
 assert.equal(await page.locator('#observationContent svg[aria-label="政党半圆形席次构成图"] circle').count(),22);
 assert.equal(await page.locator('#mapWithKey').isVisible(),false);
 await page.locator('[data-observation="margin"]').click();
 await page.locator('.observation-margin-map path').first().waitFor({timeout:60000});
 assert.ok(await page.locator('.observation-margin-map path').count()>=22);
 await page.locator('[data-observation="categories"]').click();
 await page.locator('#observationContent table').waitFor({timeout:90000});
 assert.match(await page.locator('#observationContent').textContent(),/县市议员/);
 await page.locator('[data-observation="candidate"]').click();await page.locator('#observationContent input[type=search]').fill('蒋万安');await page.locator('#observationContent button[type=submit]').click();
 const card=page.locator('#observationContent .spectrum-card-grid .search-result-card').filter({hasText:'蒋万安'}).first();
 await card.waitFor({timeout:90000});assert.match(await card.textContent(),/蒋万安/);
 const display=page.locator('#observationContent select').filter({has:page.locator('option[value="timeline"]')});
 assert.equal(await display.inputValue(),'cards');
 await display.selectOption('table');
 await page.locator('#observationContent table').waitFor({timeout:90000});
 assert.match(await page.locator('#observationContent table').textContent(),/蒋万安/);
 await display.selectOption('timeline');
 await page.locator('.observation-timeline-item').first().waitFor();assert.ok(await page.locator('.observation-timeline-item').count()>0);
 await page.locator('#categoryHistory').click();await page.locator('#mapWithKey').waitFor({state:'visible'});assert.equal(await page.locator('#observationContent').isVisible(),false);
 assert.equal(await page.locator('#historyBatchDownload').count(),0);
});

test('Party-list trend groups parties by historical official seats or five percent and preserves raw exports',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('legislative');
 await page.waitForFunction(()=>History2022View.office()==='legislative'&&History2022View.snapshot()?.year===2024);
 await page.locator('#historyElectorate').selectOption('party');
 await page.locator('#categoryAnalysis').click();
 const chart=page.locator('#trendCharts svg[aria-label*="旧制席次计算票得票率趋势"]');
 await chart.waitFor({timeout:120000});
 const plain=p=>p.replace(/[“”]/g,'');
 const names=(await chart.locator('[data-trend-legend]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-trend-legend')))).map(plain);
 assert.ok(names.includes('中国国民党')&&names.includes('民主进步党')&&names.includes('其他政党'));assert.equal(new Set(names).size,names.length);assert.ok(!names.includes('无党籍'));
 assert.equal(await chart.getAttribute('data-trend-y-max'),'70');
 assert.deepEqual((await chart.locator('[data-trend-axis-tick]').allTextContents()),['0%','10%','20%','30%','40%','50%','60%','70%']);
 assert.equal(await chart.locator('[data-trend-series] path').first().getAttribute('stroke-width'),'1.4');
 assert.equal(await chart.locator('[data-trend-series] circle').first().getAttribute('r'),'2.8');
 const bounds=await chart.locator('[data-trend-value]').evaluateAll(points=>points.map(p=>({v:Number(p.dataset.trendValue),y:Number(p.getAttribute('cy'))})));
 assert.ok(bounds.every(p=>p.y>48&&p.y<=270));assert.ok(Math.max(...bounds.map(p=>p.v))>60);
 const legend=chart.getByRole('checkbox',{name:'显示 中国国民党 曲线',exact:true});
 assert.equal(await legend.getAttribute('aria-checked'),'true');assert.equal(await legend.locator('[data-trend-checkbox-box]').count(),1);await legend.click();
 assert.equal(await legend.getAttribute('aria-checked'),'false');assert.equal(await legend.locator('[data-trend-checkbox-tick]').getAttribute('display'),'none');
 assert.equal(await chart.locator('[data-trend-series="中国国民党"]').getAttribute('display'),'none');
 const cardControls=chart.locator('..');await cardControls.locator('[data-trend-series-action="hide"]').click();
 assert.ok((await chart.locator('[data-trend-series]').evaluateAll(ns=>ns.map(n=>n.getAttribute('display')))).every(v=>v==='none'));
 await cardControls.locator('[data-trend-series-action="show"]').click();
 assert.ok((await chart.locator('[data-trend-series]').evaluateAll(ns=>ns.map(n=>n.getAttribute('display')))).every(v=>v===null));
 const first=chart.locator('[data-trend-series] circle').first(),original=await first.getAttribute('cy');
 await chart.scrollIntoViewIfNeeded();
 const pos=await chart.evaluate(g=>{const p=new DOMPoint(350,160).matrixTransform(g.getScreenCTM());return {x:p.x,y:p.y}});
 await page.mouse.move(pos.x,pos.y);await page.keyboard.down('Control');await page.mouse.wheel(0,-300);await page.keyboard.up('Control');
 await page.waitForFunction(()=>{const g=document.querySelector('#trendCharts svg[data-trend-zoom]');return Number(g?.getAttribute('data-trend-y-max'))-Number(g?.getAttribute('data-trend-y-min'))<59});
 assert.notEqual(await first.getAttribute('cy'),original);
 const before=await chart.evaluate(g=>[Number(g.getAttribute('data-trend-y-min')),Number(g.getAttribute('data-trend-y-max'))]);
 await page.mouse.move(pos.x,pos.y);await page.mouse.down();await page.mouse.move(pos.x,pos.y+45,{steps:8});await page.mouse.up();
 const after=await chart.evaluate(g=>[Number(g.getAttribute('data-trend-y-min')),Number(g.getAttribute('data-trend-y-max'))]);
 assert.ok(after[0]>before[0]);assert.ok(Math.abs((after[1]-after[0])-(before[1]-before[0]))<1e-7);
 const card=chart.locator('..');await card.locator('[data-trend-zoom-action="reset"]').click();
 assert.equal(await chart.getAttribute('data-trend-y-min'),'0');assert.equal(await chart.getAttribute('data-trend-y-max'),'70');assert.equal(await first.getAttribute('cy'),original);
 await card.locator('[data-trend-zoom-action="out"]').click();assert.ok(Number(await chart.getAttribute('data-trend-y-max'))>70);
 await card.locator('[data-trend-zoom-action="reset"]').click();
 const table=page.locator('#trendCharts .history-table-wrap').filter({hasText:'对应票种得票率逐届明细'});
 const headers=(await table.locator('thead th').allTextContents()).map(plain);assert.equal(headers.at(-1),'合计');assert.deepEqual(new Set(headers.slice(3,-1)),new Set(names));
 const early=await table.locator('tbody tr').evaluateAll(ns=>ns.filter(n=>Number(n.cells[0].textContent)<2008).map(n=>n.cells[n.cells.length-1].textContent));assert.equal(early.length,5);assert.ok(early.every(v=>v==='100.00%'));
 const download=page.waitForEvent('download');await page.locator('#trendCsv').click();const file=await download;const csv=await readFile(await file.path(),'utf8');assert.match(csv,/"得票率","民主联盟","/);assert.doesNotMatch(csv,/"得票率","其他政党","/);
 const csvRows=csv.trim().split(/\r?\n/).map(line=>(line.match(/"(?:[^"]|"")*"/g)||[]).map(cell=>cell.slice(1,-1).replace(/""/g,'"')));
 const voteRecords=csvRows.filter(r=>r[6]==='得票率'&&r[7]&&r[8]!==''),seatRecords=csvRows.filter(r=>r[6]==='正式当选席次'&&r[7]&&Number(r[8])>0);
 assert.ok(voteRecords.length>20&&seatRecords.length>5);const peak=new Map(),official=new Set(seatRecords.map(r=>plain(r[7])));
 for(const row of voteRecords){const party=plain(row[7]);peak.set(party,Math.max(peak.get(party)||0,Number(row[8])))}
 // The raw CSV rounds to two decimals. Leave exactly 5.00 to the exact-value unit test.
 function assertThreshold(legend,present){for(const p of present){const v=peak.get(p);if(official.has(p)||v>5)assert.ok(legend.includes(p),'Qualified party missing: '+p);else if(v<5)assert.ok(!legend.includes(p),'Unqualified party separately listed: '+p)}for(const p of legend)if(p!=='其他政党')assert.ok(present.has(p),'Unexpected series '+p);if([...present].some(p=>!official.has(p)&&peak.get(p)<5))assert.ok(legend.includes('其他政党'))}
 assertThreshold(names,new Set(peak.keys()));
 await page.evaluate(()=>HistoryTrendsUI.restoreRouteYears('2024'));
 await page.waitForFunction(()=>document.querySelector('#trendStatus')?.textContent.includes('1 届')&&!!document.querySelector('#trendCharts svg[aria-label*="旧制席次计算票得票率趋势"]'));
 const filtered=(await chart.locator('[data-trend-legend]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-trend-legend')))).map(plain);
 assertThreshold(filtered,new Set(voteRecords.filter(r=>r[4]==='2024').map(r=>plain(r[7]))));assert.ok(filtered.includes('台湾民众党'));assert.ok(filtered.includes('时代力量'));assert.ok(!filtered.includes('无党籍'));
});

test('Presidential party vote trend merges independents in black with an automatic percentage axis',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);await page.locator('#historyOffice').selectOption('president');
 await page.waitForFunction(()=>History2022View.office()==='president'&&History2022View.snapshot()?.year===2024);
 await page.locator('#categoryAnalysis').click();
 const chart=page.locator('#trendCharts svg[aria-label*="候选人票得票率趋势"]');await chart.waitFor({timeout:120000});
 assert.equal(await chart.getAttribute('data-trend-y-max'),'60');
 assert.equal(await chart.locator('[data-trend-pan-surface]').count(),1,'percentage charts share drag controls');
 const names=await chart.locator('[data-trend-legend]').evaluateAll(ns=>ns.map(n=>n.getAttribute('data-trend-legend')));
 assert.equal(names.filter(n=>n==='无党籍').length,1);assert.ok(!names.some(n=>n.includes('连署')));
 const series=chart.locator('[data-trend-series="无党籍"]');
 assert.equal(await series.locator('path').first().getAttribute('stroke'),'#000000');assert.equal(await series.locator('circle').count(),3);
 assert.match(await series.locator('circle').first().getAttribute('aria-label'),/林洋港/);
 assert.match(await series.locator('circle').first().getAttribute('aria-label'),/陈履安/);
 const table=page.locator('#trendCharts .history-table-wrap').filter({hasText:'候选人票得票率逐届明细'});
 assert.doesNotMatch(await table.locator('thead').textContent(),/连署/);
 assert.match(await table.locator('thead').textContent(),/无党籍/);
});


test('All vote-count lines share checkbox legends, integer headroom, zoom, pan, reset and export state',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 await openHistoryMapSettings(page);await page.locator('#historyMetric').selectOption('votes');
 await page.locator('#categoryAnalysis').click();
 const chart=page.locator('#trendCharts svg[data-trend-zoom="count"]').first();
 await chart.waitFor({timeout:120000});
 const card=chart.locator('..'),initial=Number(await chart.getAttribute('data-trend-y-max'));
 const peak=await chart.locator('[data-trend-value]').evaluateAll(ns=>Math.max(...ns.map(n=>Number(n.dataset.trendValue))));
 assert.ok(initial>peak);
 assert.equal(await chart.locator('[data-trend-pan-surface]').count(),1);
 assert.ok((await chart.locator('[data-trend-axis-tick]').allTextContents()).every(v=>/^\d+$/.test(v)));
 const legend=chart.getByRole('checkbox').first();
 await legend.press('Space');assert.equal(await legend.getAttribute('aria-checked'),'false');
 assert.equal(await chart.locator('[data-trend-series]').first().getAttribute('display'),'none');
 await card.locator('[data-trend-series-action="show"]').click();assert.equal(await legend.getAttribute('aria-checked'),'true');
 await card.locator('[data-trend-zoom-action="in"]').click();
 const range=()=>chart.evaluate(g=>[+g.dataset.trendYMin,+g.dataset.trendYMax]);
 const before=await range();assert.ok(before[1]-before[0]<initial);
 await chart.scrollIntoViewIfNeeded();
 const pos=await chart.evaluate(g=>{const p=new DOMPoint(350,160).matrixTransform(g.getScreenCTM());return {x:p.x,y:p.y}});
 await page.mouse.move(pos.x,pos.y);await page.mouse.down();await page.mouse.move(pos.x,pos.y+30,{steps:5});await page.mouse.up();
 const after=await range();assert.ok(after[0]>before[0]);assert.ok(Math.abs(after[1]-after[0]-before[1]+before[0])<1e-6);
 await page.mouse.dblclick(pos.x,pos.y);assert.deepEqual(await range(),[0,initial]);
 await page.keyboard.down('Control');await page.mouse.wheel(0,-300);await page.keyboard.up('Control');
 assert.ok((await range())[1]-(await range())[0]<initial);
 await card.locator('[data-trend-zoom-action="reset"]').click();assert.deepEqual(await range(),[0,initial]);
 const rate=page.locator('#trendCharts svg[data-trend-zoom="percent"]').first();
 const rateLegend=rate.getByRole('checkbox').first(),party=await rateLegend.getAttribute('data-trend-legend');
 await rateLegend.hover();
 assert.ok((await rate.locator('[data-trend-series]').evaluateAll((ns,name)=>ns.filter(n=>n.dataset.trendSeries!==name).map(n=>n.getAttribute('opacity')),party)).every(v=>v==='.18'));
 await rateLegend.click();assert.equal(await rateLegend.getAttribute('aria-checked'),'false');
 const download=page.waitForEvent('download');await rate.locator('..').locator('.chart-download summary').click();await rate.locator('..').getByRole('button',{name:'SVG',exact:true}).click();
 const file=await download,source=await readFile(await file.path(),'utf8');
 assert.match(source,/data-trend-checkbox-box/);assert.match(source,/aria-checked="false"/);assert.match(source,/display="none"/);assert.doesNotMatch(source,/opacity="\.18"|stroke-width="2.4"/);
 const rateSeries=rate.locator('[data-trend-series]').filter({has:page.locator('circle')}).last();
 await rateSeries.locator('circle').first().focus();
 assert.equal(await rateSeries.getAttribute('opacity'),'1');assert.equal(await rateSeries.locator('path').first().getAttribute('stroke-width'),'2.4');
});

test('Historical search opens an exact year and region without editing saved prediction state',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await page.locator('#siteSearchOpen').click();
 await page.locator('#siteSearchQuery').fill('2022年台北市长');
 await page.locator('#siteSearchForm button[type=submit]').click();
 const result=page.locator('#siteSearchResults a').filter({hasText:'2022'}).first();await result.waitFor({timeout:90000});await result.click();
 await page.waitForFunction(()=>window.History2022View?.active()&&window.History2022View?.routeSelection().county==='台北市'&&window.History2022View?.year()===2022);
 await page.locator('#categoryAnalysis').click();await page.locator('#observationRegionOpen').click();
 assert.equal(await page.locator('#regionArchiveForm button[type=submit]').count(),0);
 await page.locator('#regionArchiveOffice').selectOption('mayor');
 await page.locator('#regionArchiveCounty').selectOption('台北市'); // automatic refresh on filter change
 await page.locator('#regionArchiveResults table').first().waitFor({timeout:90000});
 assert.match(await page.locator('#regionArchiveResults').textContent(),/2022/);
 assert.match(await page.locator('#regionArchiveResults').textContent(),/蒋万安/);
 await page.locator('.region-trend-disclosure summary').first().click();const chart=page.locator('.region-trend-output svg[data-trend-line-chart]').first();await chart.waitFor({timeout:90000});assert.ok(await chart.locator('circle[data-trend-value]').count()>0);const parties=await chart.locator('[data-trend-legend][role=checkbox]').evaluateAll(ns=>ns.map(n=>n.getAttribute('data-trend-legend')));for(const name of ['中国国民党','民主进步党','新党','无党籍','其他政党'])assert.ok(parties.includes(name),'Missing eligible Taipei mayor trend legend: '+name);for(const name of ['台湾麻将最大党','三势团结促进联盟','台湾SoR无法党','共和党'])assert.ok(!parties.includes(name),'Unexpected ineligible Taipei mayor trend legend: '+name);const voteTotals=await chart.locator('circle[data-trend-value]').evaluateAll(ns=>{const totals={};for(const n of ns)totals[n.dataset.trendSlot]=(totals[n.dataset.trendSlot]||0)+Number(n.dataset.trendValue);return Object.values(totals)});assert.ok(voteTotals.length&&voteTotals.every(v=>Math.abs(v-100)<1e-6),'Grouped party vote totals must remain 100%');const first=chart.getByRole('checkbox').first();await first.click();assert.equal(await first.getAttribute('aria-checked'),'false');const max=Number(await chart.getAttribute('data-trend-y-max'));assert.equal(max%10,0);const download=page.waitForEvent('download');await page.locator('#regionArchiveResults').getByRole('button',{name:'导出地区档案 CSV',exact:true}).click();assert.match((await download).suggestedFilename(),/地区选举档案\.csv$/);
});

test('Observation evolution changes verified county map by election year and exports the current frame',async t=>{const page=await pageFor(t,{width:1440,height:950});await page.locator('#categoryAnalysis').click();await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);await page.getByRole('button',{name:'历史趋势',exact:true}).click();await page.locator('[data-observation="evolution"]').click();await page.locator('.evolution-frame path').first().waitFor({timeout:90000});const prior=await page.locator('#evolutionYear').textContent();await page.locator('#observationContent').getByRole('button',{name:'上一届',exact:true}).click();await page.locator('.evolution-frame path').first().waitFor({timeout:90000});assert.notEqual(await page.locator('#evolutionYear').textContent(),prior);await page.locator('.evolution-frame path').first().focus();await page.locator('.evolution-frame path').first().press('Enter');assert.match(await page.locator('#observationContent .observation-detail').textContent(),/有效票|暂无|缺档|资料/);const download=page.waitForEvent('download');await page.locator('#observationContent').getByRole('button',{name:'导出 SVG',exact:true}).click();assert.match((await download).suggestedFilename(),/政党版图演变.*\.svg$/);await page.locator('#categoryHistory').click();await page.locator('#mapWithKey').waitFor({state:'visible'});});

test('Observation topic selection is exclusive across inline archive pages and history updates',async t=>{
 const page=await pageFor(t,{width:1440,height:950});await page.locator('#categoryAnalysis').click();
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022&&window.HistoryObservation);
 const active=()=>page.locator('#analysisViews button[aria-pressed="true"]:not(#observationAnalysisGroup), #observationSubViews button[aria-pressed="true"]:visible').evaluateAll(nodes=>nodes.map(n=>n.id||n.dataset.observation));
 await page.locator('#observationAnalysisGroup').click();assert.deepEqual(await active(),['seats']);
 await page.evaluate(()=>window.HistoryWorkspace.render());assert.deepEqual(await active(),['seats']);
 assert.equal(await page.locator('#historyViewTrends').evaluate(n=>n.classList.contains('active')),false);
 assert.equal(await page.locator('#historyTrendsPanel').isVisible(),false);
 await page.locator('#historyCompareOpen').click();assert.deepEqual(await active(),['historyCompareOpen']);assert.equal(await page.locator('#historyCompareDialog').evaluate(n=>n.tagName),'SECTION');await page.locator('#observationAnalysisGroup').click();await page.waitForFunction(()=>document.querySelector('[data-observation="seats"]').getAttribute('aria-pressed')==='true');assert.deepEqual(await active(),['seats']);
 await page.locator('#observationRegionOpen').click();assert.deepEqual(await active(),['observationRegionOpen']);assert.equal(await page.locator('#regionArchiveDialog').evaluate(n=>n.tagName),'SECTION');await page.locator('#observationAnalysisGroup').click();await page.waitForFunction(()=>document.querySelector('[data-observation="seats"]').getAttribute('aria-pressed')==='true');
 await page.locator('#historyViewTrends').click();assert.deepEqual(await active(),['historyViewTrends']);
});

test('Historical party archive separates verified votes, seats and absent records',async t=>{const page=await pageFor(t,{width:1440,height:950});await page.locator('#categoryAnalysis').click();await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);await page.locator('#observationPartyOpen').click();assert.equal(await page.locator('#observationPartyOpen').getAttribute('aria-pressed'),'true');await page.locator('#partyArchiveName').fill('中国国民党');await page.locator('#partyArchiveCounty').selectOption('台北市');await page.locator('#partyArchiveForm button[type=submit]').click();await page.locator('#partyArchiveResults table').waitFor({timeout:90000});assert.match(await page.locator('#partyArchiveResults').textContent(),/2022/);await page.locator('#partyArchiveResults svg[data-trend-line-chart]').first().waitFor({timeout:90000});assert.ok(await page.locator('#partyArchiveResults circle[data-trend-value]').count()>0);const dl=page.waitForEvent('download');await page.locator('#partyArchiveResults .trend-card').first().locator('.chart-download summary').click();await page.locator('#partyArchiveResults .trend-card').first().getByRole('button',{name:'SVG',exact:true}).click();const file=await dl;assert.match(file.suggestedFilename(),/\.svg$/);const contents=await (await import('node:fs/promises')).readFile(await file.path(),'utf8');assert.match(contents,/数据来源：台湾地区选举事务主管机构和地方政府公开资料/);assert.match(contents,/制图：岛屿调色盘/);await page.locator('#historyViewTrends').click();await page.waitForFunction(()=>document.querySelector('#observationPartyOpen').getAttribute('aria-pressed')==='false');assert.equal(await page.locator('#observationPartyOpen').getAttribute('aria-pressed'),'false')});

test('Mobile history archive retains query selections and keeps inline pages inside the viewport',async t=>{const page=await pageFor(t,{width:390,height:844});await page.locator('#categoryAnalysis').click();await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);await page.locator('#observationPartyOpen').click();await page.locator('#partyArchiveName').fill('中国国民党');await page.locator('#partyArchiveCounty').selectOption('台北市');await page.locator('#partyArchiveOffice').selectOption('council');await page.locator('#historyViewTrends').click();await page.locator('#observationPartyOpen').click();assert.equal(await page.locator('#partyArchiveName').inputValue(),'中国国民党');assert.equal(await page.locator('#partyArchiveCounty').inputValue(),'台北市');assert.equal(await page.locator('#partyArchiveOffice').inputValue(),'council');const box=await page.locator('#partyArchiveDialog').boundingBox();assert.ok(box.x>=0&&box.x+box.width<=391);await page.locator('#partyArchiveForm button[type=submit]').click();await page.locator('#partyArchiveResults table').waitFor({timeout:90000});await page.locator('#partyArchiveName').fill('民主进步党');assert.equal(await page.locator('#partyArchiveResults table').count(),0);assert.match(await page.locator('#partyArchiveStatus').textContent(),/查询条件已更新/);});

test('Township executive comparison supports town grain and retains map nodes when selecting a town',async t=>{const page=await pageFor(t,{width:1440,height:950});await page.locator('#categoryAnalysis').click();await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);await page.locator('#historyCompareOpen').click();await page.getByRole('button',{name:'同类选举变化分析'}).click();await page.locator('#compareOffice').selectOption('township');await page.locator('#compareYearA').selectOption('2018');await page.locator('#compareYearB').selectOption('2022');await page.locator('#compareLevel').selectOption('town');await page.waitForFunction(()=>!document.getElementById('compareExportSvg').disabled,{},{timeout:90000});await page.locator('#compareMode').selectOption('turnover');assert.match(await page.locator('#compareTable').textContent(),/可比地区/);const result=await page.evaluate(()=>{const first=document.querySelector('#compareMapA path[data-compare-area]');first.dispatchEvent(new MouseEvent('click',{bubbles:true}));return first===document.querySelector('#compareMapA path[data-compare-area]')});assert.equal(result,true);assert.equal(await page.locator('#compareMapA path[data-compare-area]').first().getAttribute('stroke-width'),'2.5');});

 test('Search shortcuts and workspace hints simplify first-time navigation without publishing unverified results',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await page.route('**/assets/history-2026-availability.json*',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({schemaVersion:1,year:2026,status:'awaiting_results'})}));
 assert.equal(await page.locator('#siteAbout').evaluate(el=>el.tagName),'SECTION');
 assert.equal(await page.locator('.workspace-tab-hint').count(),3);
 assert.deepEqual(await page.locator('.workspace-categories [role="tab"]').evaluateAll(nodes=>nodes.map(n=>n.id)),['categoryHistory','categoryAnalysis','categoryFuture']);
 await page.locator('#categoryFuture').focus();await page.keyboard.press('ArrowRight');assert.equal(await page.evaluate(()=>document.activeElement.id),'categoryHistory');
 await page.keyboard.press('ArrowRight');assert.equal(await page.evaluate(()=>document.activeElement.id),'categoryAnalysis');
 await page.keyboard.press('End');assert.equal(await page.evaluate(()=>document.activeElement.id),'categoryFuture');
 await page.locator('#siteSearchOpen').click();await page.locator('#siteSearchQuery').fill('2022年台北市长');await page.locator('#siteSearchForm button[type=submit]').click();
 await page.locator('#searchRecentList button').first().waitFor();assert.equal(await page.locator('#searchRecentList button').first().textContent(),'2022年台北市长');
 await page.locator('#searchRecentClear').click();assert.equal(await page.locator('#searchRecent').isVisible(),false);
 await page.locator('[data-search-workspace="categoryFuture"]').click();assert.equal(await page.locator('#siteSearchDialog').evaluate(el=>el.open),false);assert.equal(await page.locator('#categoryFuture').getAttribute('aria-selected'),'true');
 assert.equal(await page.locator('#latestElectionLink, #historyElectionCatalogOpen').count(),0);
 await page.locator('#siteSearchOpen').click();
 await page.locator('#searchLatestElection').click();
 await page.locator('#siteResultsStatus').filter({hasText:'尚未发布'}).waitFor();
 assert.equal(await page.locator('#categoryFuture').getAttribute('aria-selected'),'true');
 await page.locator('#siteResultsPast').click();
 await page.waitForFunction(()=>window.History2022View?.active()&&window.History2022View?.snapshot()?.year===2022&&document.querySelector('#historyLoadStatus').hidden);
 assert.equal(await page.locator('#historyYear option[value="2026"]').count(),0);assert.equal(await page.locator('#historyYear').inputValue(),'2022');
});

 test('Workspace queries remember independent filters and return to an unchanged free canvas',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await page.locator('#categoryFuture').click();await page.locator('#townLevel').click();
 await page.locator('#county').selectOption('台北市');
 await openHistory2022Fixture(page);
 await page.locator('#historyCounty').selectOption('台北市');await openHistoryMapSettings(page);await page.locator('#historyMetric').selectOption('share');
 await page.locator('#historyOpenTrends').click();await page.locator('#historyTrendsPanel').waitFor({state:'visible'});
 assert.equal(await page.locator('#historyCounty').inputValue(),'台北市');
 await page.locator('#historyCounty').selectOption('高雄市');await openHistoryMapSettings(page);await page.locator('#historyMetric').selectOption('votes');
 await page.locator('#categoryHistory').click();await page.waitForFunction(()=>History2022View.routeSelection().county==='台北市'&&History2022View.routeSelection().metric==='share'&&document.querySelector('#categoryHistory').getAttribute('aria-selected')==='true');
 await page.locator('#categoryAnalysis').click();await page.waitForFunction(()=>History2022View.routeSelection().county==='高雄市'&&History2022View.routeSelection().metric==='votes'&&document.querySelector('#categoryAnalysis').getAttribute('aria-selected')==='true');
 await page.locator('#historyResetFilters').click();await page.waitForFunction(()=>History2022View.routeSelection().county===''&&History2022View.routeSelection().metric==='party');assert.equal(await page.locator('#historyYear').inputValue(),'2022');
 await page.locator('#categoryFuture').click();assert.equal(await page.locator('#workspaceFree').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('#county').inputValue(),'台北市');
});

 test('Native county select and export preview settings reuse existing selection and export logic',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await page.locator('#categoryFuture').click();
 assert.equal(await page.locator('.sidebar [data-find-select]').count(),0);
 await page.selectOption('#county','台北市');assert.equal(await page.locator('#county').inputValue(),'台北市');
 await page.locator('.export-menu summary').click();await page.locator('#previewExport').click();await page.waitForFunction(()=>!document.querySelector('#previewExportSvg').disabled);
 assert.equal(await page.locator('#previewWinnerTable').isVisible(),false);assert.equal(await page.locator('#previewCandidateScope').isVisible(),false);await page.locator('#previewNote').fill('测试注释');assert.equal(await page.locator('#previewExportSvg').isDisabled(),true);
 await page.waitForFunction(()=>!document.querySelector('#previewExportSvg').disabled);
 assert.equal(await page.locator('#exportNote').inputValue(),'测试注释');
 await page.locator('#closeExportPreview').click();
 await page.waitForFunction(()=>!document.querySelector('#exportPreviewImage').hasAttribute('src'));
 assert.equal(await page.locator('#previewExportSvg').isDisabled(),true);
 });

 test('Mobile result navigation and dynamic select visibility remain usable with option search',async t=>{
 const page=await pageFor(t,{width:390,height:844});
 await page.locator('#mobileResultsJump').click();await page.waitForFunction(()=>Math.abs(document.querySelector('#predictionPanel').getBoundingClientRect().top-76)<16);
 assert.equal(await page.evaluate(()=>document.activeElement.id),'predictionPanelTitle');
 await page.locator('#mobileSettingsJump').click();assert.equal(await page.evaluate(()=>document.activeElement.id),'categoryFuture');
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('council');await page.waitForFunction(()=>window.History2022View?.routeSelection()?.office==='council'&&document.querySelector('#historyLoadStatus').hidden);
 await page.locator('#historyCounty').selectOption('台北市');await openHistoryMapSettings(page);await page.locator('#historyMetric').selectOption('seats');
 await page.locator('#historyParty').waitFor({state:'visible'});
 assert.equal(await page.locator('#historyPartyBox').getAttribute('data-election-fixed-choice'),null);
 await openHistoryMapSettings(page);await page.locator('#historyMetric').selectOption('share');await page.locator('#historyCandidateScope').selectOption('candidate');await page.locator('#historyCandidate').waitFor({state:'visible'});
 await page.locator('#mobileResultsJump').click();await page.locator('#historyCandidatesPanel').waitFor({state:'visible'});
 assert.equal(await page.locator('#mobileResultsJump').textContent(),'结果列表');assert.equal(await page.evaluate(()=>document.activeElement.id),'historyWorkspaceTitle');
 await page.locator('#mobileMapJump').click();assert.equal(await page.evaluate(()=>document.activeElement.id),'scopeTitle');
 });

 test('Free painting supports county batch fill, protects existing colors and undoes the whole operation',async t=>{
 const page=await pageFor(t,{width:1440,height:950});assert.equal(await page.locator('#bulkPaintOpen').isVisible(),false);
 await page.locator('#categoryFuture').click();await page.locator('#townLevel').click();await page.locator('#county').selectOption('台北市');
 const ids=await page.evaluate(()=>data.towns.filter(f=>f.county==='台北市').map(f=>f.id));assert.equal(ids.length,12);
 const before=await page.evaluate(()=>{state.fills.towns[data.towns.find(f=>f.county==='台北市').id]='blue';render();return {predictions:JSON.stringify(state.predictions),fills:JSON.stringify(state.fills),undos:undo.length}});
 await page.locator('#bulkPaintOpen').click();assert.equal(await page.locator('#bulkPaintCounty').inputValue(),'台北市');await page.locator('#bulkPaintParty').selectOption('green');assert.match(await page.locator('#bulkPaintStatus').textContent(),/11 个区域/);
 await page.locator('#bulkPaintApply').click();assert.equal(await page.evaluate(ids=>ids.filter(id=>state.fills.towns[id]==='green').length,ids),11);assert.equal(await page.evaluate(ids=>ids.filter(id=>state.fills.towns[id]==='blue').length,ids),1);assert.equal(await page.evaluate(()=>undo.length),before.undos+1);
 await page.locator('#undo').click();assert.equal(await page.evaluate(()=>JSON.stringify(state.fills)),before.fills);assert.equal(await page.evaluate(()=>JSON.stringify(state.predictions)),before.predictions);
 await page.locator('#bulkPaintOpen').click();await page.locator('#bulkPaintParty').selectOption('green');await page.locator('#bulkPaintOverwrite').check();assert.match(await page.locator('#bulkPaintStatus').textContent(),/12 个区域/);await page.locator('#bulkPaintApply').click();assert.equal(await page.evaluate(ids=>ids.filter(id=>state.fills.towns[id]==='green').length,ids),12);
 await page.locator('#bulkPaintOpen').click();await page.locator('#bulkPaintParty').selectOption('__clear__');await page.locator('#bulkPaintApply').click();assert.equal(await page.evaluate(ids=>ids.filter(id=>state.fills.towns[id]).length,ids),0);
 await page.locator('#undo').click();assert.equal(await page.evaluate(ids=>ids.filter(id=>state.fills.towns[id]==='green').length,ids),12);
 });

 test('Copying verified historical county colors protects manual fills and preserves prediction records with one undo',async t=>{
 const page=await pageFor(t,{width:1440,height:950},false);
 await page.evaluate(()=>ensureCandidateDatabase().then(()=>undefined));
 const before=await page.evaluate(()=>{
  const contest=candidateDatabase.districts.find(d=>d.type==='mayor'&&d.county==='台北市');
  state.predictions[contest.id]={winners:[directoryCandidates(contest)[0].id],estimates:{},method:'manual'};
  state.fills.counties['63000']='green';
  return{fills:JSON.stringify(state.fills),predictions:JSON.stringify(state.predictions),undos:undo.length}
 });
 await openHistory2022Fixture(page);
 const source=await page.evaluate(()=>History2022View.copyPaintSource());assert.equal(source.level,'counties');assert.ok(source.rows.length>=20);assert.equal(source.rows.find(x=>x.id==='63000').name,'中国国民党');
 await page.locator('#historyCopyPaint').click();assert.equal(await page.locator('#copyPaintOverwrite').isChecked(),false);await page.locator('#copyPaintApply').click();
 assert.equal(await page.locator('#workspaceFree').getAttribute('aria-pressed'),'true');assert.equal(await page.evaluate(()=>state.fills.counties['63000']),'green');assert.equal(await page.evaluate(()=>undo.length),before.undos+1);assert.equal(await page.evaluate(()=>JSON.stringify(state.predictions)),before.predictions);
 await page.locator('#undo').click();assert.equal(await page.evaluate(()=>JSON.stringify(state.fills)),before.fills);
 await page.locator('#categoryHistory').click();await page.waitForFunction(()=>window.History2022View?.routeReady(window.History2022View.routeSelection())&&!document.querySelector('#categoryHistory').hasAttribute('aria-busy'));
 await page.locator('#historyCopyPaint').click();await page.locator('#copyPaintOverwrite').check();await page.locator('#copyPaintApply').click();assert.equal(await page.evaluate(()=>state.fills.counties['63000']),'blue');
 await page.locator('#undo').click();assert.equal(await page.evaluate(()=>JSON.stringify(state.fills)),before.fills);
 });

 test('Historical result rows and district reference rows link to exact map regions without changing fills',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);
 await page.locator('#historyViewCandidates').click();const row=page.locator('#historyResults tr[data-map-link="history|台北市"]').first();await row.waitFor({state:'visible'});
 const path=page.locator('#regions path[data-map-link="history|台北市"]');const fill=await path.getAttribute('fill');await row.focus();
 await page.waitForFunction(()=>document.querySelector('#regions path[data-map-link="history|台北市"]').classList.contains('map-linked-highlight'));
 assert.equal(await path.getAttribute('fill'),fill);assert.equal(await page.locator('#historyResults tr.map-linked-highlight').count(),await page.locator('#historyResults tr[data-map-link="history|台北市"]').count());
 await page.locator('#historySearch').focus();assert.equal(await path.evaluate(e=>e.classList.contains('map-linked-highlight')),false);
 await page.locator('#categoryFuture').click();await page.locator('#categoryFuture').click();await page.locator('#councilLevel').click();await page.locator('#county').selectOption('台北市');
 await page.waitForFunction(()=>document.querySelector('#regions path[data-region="63000-01"]'));
 const ref=page.locator('#districtTableGroups tr[data-map-link="modern|63000-01|regional"]');await ref.locator('button').first().focus();
 const district=page.locator('#regions path[data-region="63000-01"]');await page.waitForFunction(()=>document.querySelector('#regions path[data-region="63000-01"]').classList.contains('map-linked-highlight'));
 assert.equal(await page.locator('#regions path.map-linked-highlight').count(),1);await district.focus();assert.equal(await ref.evaluate(e=>e.classList.contains('map-linked-highlight')),true);
 });

 test('Legend links actual historical parties to map and result rows without changing their colors',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);
 await page.locator('#historyViewCandidates').click();
 const legend=page.locator('#legend [data-party-link="history-party:中国国民党"][tabindex="0"]');await legend.focus();
 await page.waitForFunction(()=>document.querySelectorAll('#regions path.map-linked-highlight').length>0);
 const facts=await page.evaluate(()=>{const paths=[...document.querySelectorAll('#regions path[data-party-keys]')],key='history-party:中国国民党',matches=p=>JSON.parse(p.dataset.partyKeys).includes(key);return{expected:paths.filter(matches).length,actual:paths.filter(p=>p.classList.contains('map-linked-highlight')).length,wrong:paths.filter(p=>p.classList.contains('map-linked-highlight')&&!matches(p)).length,rows:[...document.querySelectorAll('#historyResults tr.map-linked-highlight')].every(r=>JSON.parse(r.dataset.partyKeys).includes(key))}});
 assert.equal(facts.actual,facts.expected);assert.equal(facts.wrong,0);assert.equal(facts.rows,true);
 await page.locator('#historySearch').focus();assert.equal(await page.locator('#regions path.map-linked-highlight').count(),0);
 });

 test('Map status legend distinguishes manual blank, forecast missing and areas with no township election',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await page.waitForFunction(()=>document.querySelector('#regions path[data-map-status="unpredicted"]'));
 assert.match(await page.locator('#legend [data-map-status-legend="unpredicted"]').textContent(),/尚无可用预测/);
 await page.locator('#categoryFuture').click();
 const blank=page.locator('#regions path[data-map-status="unpainted"]').first();assert.equal(await blank.getAttribute('fill'),'#f8faf7');assert.match(await page.locator('#legend [data-map-status-legend="unpainted"]').textContent(),/尚未填色/);
 const id=await blank.getAttribute('data-region');await blank.dispatchEvent('click');assert.equal(await page.locator('#regions path[data-region="'+id+'"]').getAttribute('data-map-status'),'result');
 await page.evaluate(()=>enterPrediction(state.predictionOffice||'mayor'));await page.locator('#predictionOffice').selectOption('township');await page.waitForFunction(()=>document.querySelector('#regions path[data-map-status="no-election"]'));
 assert.equal(await page.locator('#regions path[data-map-status="no-election"]').first().getAttribute('fill'),'#ffffff');
 });

 test('Sidebar separates common map controls and collapsed data tools without removing existing actions',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 assert.equal(await page.locator('#predictionDataTools').evaluate(e=>e.open),false);
 assert.equal(await page.locator('#importPredictions').isVisible(),false);
 assert.equal(await page.locator('#predictionDataTools').isVisible(),false);
 await page.locator('#saved').click();
 const backup=page.locator('#planDialog');
 assert.equal(await backup.getByRole('button',{name:'导入预测表格 CSV',exact:true}).isVisible(),true);
 assert.equal(await backup.getByRole('button',{name:'下载预测名单模板',exact:true}).isVisible(),true);
 await backup.getByRole('button',{name:'关闭',exact:true}).click();
 for(const id of ['showLabels','showCountyBoundaries','showTownBoundaries','showVillageBoundaries','countyBoundaryColor','townBoundaryColor','villageBoundaryColor'])assert.equal(await page.locator('#'+id).isVisible(),true,id+' is visible in the unified appearance panel');
 assert.equal(await page.locator('#mapAdvancedAppearance summary').count(),0);
 assert.deepEqual(await page.locator('#mapAdvancedAppearance>div').evaluateAll(nodes=>nodes.map(n=>n.id)),['countyBoundarySettings','townBoundarySettings','villageBoundarySettings','districtBoundarySettings']);
 assert.equal(await page.locator('#historyTownBoundaries,#historyTownBoundaryBox').count(),0);
 assert.equal(await page.locator('#historyControls #historyMetric').count(),1);
 assert.equal(await page.locator('#historyAdvancedSettings').evaluate(n=>n.tagName),'DIV');
 assert.equal(await page.locator('#districtBoundarySettings').isVisible(),false);
 await page.locator('#categoryFuture').click();assert.equal(await page.locator('#predictionModeChoices').isVisible(),false);assert.equal(await page.locator('#bulkPaintOpen').isVisible(),true);
 await page.evaluate(()=>enterPrediction(state.predictionOffice||'mayor'));assert.equal(await page.locator('#predictionModeChoices').isVisible(),true);
 });

 test('Comparison ranking uses verified changes and locates the same county without rebuilding maps',async t=>{
 const page=await pageFor(t,{width:1440,height:950});await page.locator('#categoryAnalysis').click();await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);await page.locator('#historyCompareOpen').click();await page.getByRole('button',{name:'同类选举变化分析'}).click();await page.locator('#compareOffice').selectOption('mayor');await page.locator('#compareYearA').selectOption('2018');await page.locator('#compareYearB').selectOption('2022');await page.waitForFunction(()=>!document.getElementById('compareExportSvg').disabled);await page.locator('#compareParty').selectOption('中国国民党');await page.locator('#compareMode').selectOption('share');assert.equal(await page.locator('#compareRanking').isVisible(),true);const values=await page.locator('#compareRankRows tr[data-rank-change]').evaluateAll(els=>els.map(e=>Number(e.dataset.rankChange)));assert.ok(values.length>0);assert.deepEqual(values,[...values].sort((a,b)=>b-a));await page.locator('#compareRankOrder').selectOption('asc');const asc=await page.locator('#compareRankRows tr[data-rank-change]').evaluateAll(els=>els.map(e=>Number(e.dataset.rankChange)));assert.deepEqual(asc,[...asc].sort((a,b)=>a-b));await page.locator('#compareRankRows tr[data-rank-area]').first().locator('button').click();assert.notEqual(await page.locator('#compareCounty').inputValue(),'');assert.equal(await page.locator('#compareRankRows .compare-rank-selected').count(),1);
 });

 test('Trend point inspector provides readable year data and follows curve visibility on mobile',async t=>{
 const page=await pageFor(t,{width:390,height:844});await page.locator('#categoryAnalysis').click();await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);await page.locator('#trendCharts svg[data-trend-line-chart]').first().waitFor({timeout:90000});const card=page.locator('#trendCharts .trend-card').filter({has:page.locator('svg[data-trend-line-chart]')}).first(),panel=card.locator('.trend-point-inspector');await panel.locator('summary').click();await panel.locator('.trend-inspector-row').first().waitFor();assert.ok(await panel.locator('.trend-inspector-row').count()>0);const count=await panel.locator('.trend-inspector-row').count();assert.ok(count>0);await card.locator('[data-trend-series-action="hide"]').click();await page.waitForFunction(()=>[...document.querySelectorAll('#trendCharts .trend-point-inspector[open]')].some(e=>e.textContent.includes('当前届次没有可见曲线数据')));await card.locator('[data-trend-series-action="show"]').click();await panel.locator('.trend-inspector-row').first().waitFor();assert.ok(await panel.locator('select option').count()>1);await panel.locator('select').selectOption({index:0});assert.ok(await panel.locator('.trend-inspector-row').count()>0);
 });

 test('Archive links retain office and county when navigating from historical results to party and candidate queries',async t=>{
 const page=await pageFor(t,{width:1440,height:950});await openHistory2022Fixture(page);await page.locator('#historyViewCandidates').click();const row=page.locator('#historyResults tr[data-map-link="history|台北市"]').first();await row.waitFor({state:'visible'});await row.locator('.archive-inline-link').last().click();await page.locator('#partyArchiveDialog').waitFor({state:'visible'});await page.waitForFunction(()=>document.querySelector('#partyArchiveCounty').value==='台北市');assert.equal(await page.locator('#partyArchiveDialog').isVisible(),true);assert.equal(await page.locator('#partyArchiveOffice').inputValue(),'mayor');assert.equal(await page.locator('#partyArchiveCounty').inputValue(),'台北市');await page.locator('#categoryHistory').click();await page.locator('#historyViewCandidates').click();await row.locator('.archive-inline-link').first().click();await page.locator('#observationContent input[type=search]').waitFor({state:'visible'});await page.waitForFunction(()=>document.querySelector('#observationContent input[type=search]')?.value);assert.equal(await page.locator('[data-observation="candidate"]').getAttribute('aria-pressed'),'true');assert.ok(await page.locator('#observationContent input[type=search]').inputValue());
 });


test('Switching older council archives to 2024 legislative results never builds 2022 council geometry',async t=>{
 const page=await pageFor(t,{width:1440,height:960});
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 await page.locator('#historyOffice').selectOption('council');
 await page.locator('#historyYear').selectOption('2018');
 await page.waitForFunction(()=>History2022View.snapshot()?.year===2018);
 await page.locator('#historyOffice').selectOption('legislative');
 await page.locator('#historyYear').selectOption('2024');
 await page.waitForFunction(()=>History2022View.snapshot()?.year===2024&&document.querySelector('#historyLoadStatus').hidden&&document.querySelectorAll('#regions path[data-region]').length>0);
 assert.equal(await page.locator('#historyOffice').inputValue(),'legislative');
 assert.equal(await page.locator('#historyRetry,#historyRefresh2026').count(),0);
});

test('Search windows deduplicate keywords, delete one item and open national candidate maps',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await page.locator('#siteSearchOpen').click();const dialog=page.locator('#siteSearchDialog');
 assert.equal(await dialog.locator('.floating-dialog-corner').count(),4);
 const initial=await dialog.boundingBox();await dialog.getByRole('button',{name:'最大化窗口',exact:true}).click();
 const max=await dialog.boundingBox();assert.ok(max.width>initial.width&&max.height>initial.height);
 await dialog.getByRole('button',{name:'还原窗口大小',exact:true}).click();assert.ok(Math.abs((await dialog.boundingBox()).width-initial.width)<3);
 await dialog.getByRole('button',{name:'最小化窗口',exact:true}).click();assert.equal(await dialog.locator('.floating-dialog-scroll').isVisible(),false);
 assert.ok((await dialog.boundingBox()).height<=52);
 assert.equal(await dialog.evaluate(d=>d.matches(':modal')),false);
 await page.locator('#siteSearchOpen').click();assert.equal(await dialog.locator('.floating-dialog-scroll').isVisible(),true);
 const submit=()=>page.locator('#siteSearchForm button[type=submit]').click();
 await page.locator('#siteSearchQuery').fill('侯友宜');await page.locator('#siteSearchType').selectOption('candidate');await page.locator('#siteSearchOffice').selectOption('president');await submit();
 const card=page.locator('#siteSearchResults .search-result-card');
 await card.first().waitFor({timeout:90000});assert.equal(await card.count(),1);
 assert.match(await card.textContent(),/4,671,021/);assert.match(await card.textContent(),/33\.49%/);
 assert.doesNotMatch(await card.textContent(),/南投县|新北市|嘉义市/);
 const bounds=await page.evaluate(()=>{const h=document.querySelector('#siteSearchResults').getBoundingClientRect(),c=document.querySelector('.search-result-card').getBoundingClientRect();return {left:h.left,card:c.left,width:h.width}});
 assert.ok(Math.abs(bounds.left-bounds.card)<=3&&bounds.width>600);
 await page.locator('#siteSearchType').selectOption('all');await submit();await card.first().waitFor({timeout:90000});
 assert.equal(await page.locator('#searchRecentList .search-recent-chip').count(),1);
 await page.locator('#siteSearchQuery').fill('赖清德');await submit();await page.locator('#siteSearchResults .search-result-card').first().waitFor({timeout:90000});
 assert.equal(await page.locator('#searchRecentList .search-recent-chip').count(),2);
 await page.getByRole('button',{name:'删除最近查询：赖清德',exact:true}).click();assert.equal(await page.locator('#searchRecentList .search-recent-chip').count(),1);
 await page.locator('#searchRecentList .search-recent-query').first().click();await card.first().waitFor({timeout:90000});
 await card.getByRole('link',{name:'查看 侯友宜 2024年地图',exact:true}).click();
 await page.waitForFunction(()=>{const r=window.History2022View?.routeSelection();return r?.office==='president'&&r.year===2024&&r.county===''&&r.metric==='share'&&r.candidateScope==='candidate'&&r.candidate==='president|2024|3|侯友宜'},{},{timeout:90000});
 assert.equal(await dialog.isVisible(),false);assert.equal(await page.locator('#historyCandidate').inputValue(),'president|2024|3|侯友宜');
});
test('Search windows fit the mobile viewport and preserve content after minimize',async t=>{
 const page=await pageFor(t,{width:390,height:844});await page.locator('#siteSearchOpen').click();const dialog=page.locator('#siteSearchDialog');
 await page.locator('#siteSearchQuery').fill('2024');
 const before=await dialog.boundingBox();assert.ok(before.x>=0&&before.x+before.width<=391);
 await dialog.getByRole('button',{name:'最小化窗口',exact:true}).click();
 await dialog.getByRole('button',{name:'还原窗口',exact:true}).click();assert.equal(await page.locator('#siteSearchQuery').inputValue(),'2024');
 await dialog.getByRole('button',{name:'关闭',exact:true}).click();assert.equal(await dialog.isVisible(),false);
});


async function verifyOfficialTownExport(page,office){
 const result=await page.evaluate(office=>{
  const view=History2022View,snap=view.snapshot(),route=view.routeSelection(),old={...state.exportSettings};
  const canon=v=>simplify(String(v||'')).trim(),districtKey=v=>HistoryCore.districtNumber(canon(v))||canon(v),key=r=>[canon(r.county),HistoryCore.identity(r.electorate),districtKey(r.district)].join('|');
  const townRows=(office==='council'?(snap.councilTownData.districtRows||snap.councilTownData.rows):snap.legislativeTownRows).filter(r=>canon(r.county)===route.county&&r.electorate==='regional'&&(!route.focus||!route.focus.startsWith('district:')||route.focus.slice(9)===r.electorate+'|'+canon(r.district))&&(!route.townFocus||canon(r.town)===route.townFocus));
  const selected=new Set(townRows.map(key));
  let districtRows;
  if(office==='council'){
   const contestIds=new Set(townRows.map(r=>r.contest_id)),contests=new Map(snap.contests.filter(c=>contestIds.has(c.contest_id)).map(c=>[c.contest_id,c]));
   districtRows=snap.candidacies.filter(c=>contests.has(c.contest_id)).map(c=>{const d=contests.get(c.contest_id);return {county:d.county_name,electorate:d.electorate,district:d.district_name,number:c.ballot_number,votes:c.votes,elected:c.elected_official}});
  }else districtRows=snap.rows.filter(r=>r.type===office&&r.level==='district'&&selected.has(key(r)));
  const totals=new Map();for(const r of districtRows)totals.set(key(r),(totals.get(key(r))||0)+Number(r.votes));
  const expected=districtRows.filter(r=>r.elected===true||r.elected==='true').map(r=>[canon(r.county)+'|'+districtKey(r.district),String(r.number||''),Number(r.votes).toLocaleString('zh-CN'),(Number(r.votes)/totals.get(key(r))*100).toFixed(2)+'%'].join('|')).sort();
  try{
   state.exportSettings.winnerTable=true;state.exportSettings.candidateScope='winners';
   const winners=view.exportRows(),actual=winners.map(r=>{const [county,district]=r.district.split(' · ');return [canon(county)+'|'+districtKey(district),r.number,r.votes,r.share].join('|')}).sort(),basis=winners.every(r=>r.voteBasis==='district');
   const headers=exportPredictionTableLayout(winners).headers;
   state.exportSettings.candidateScope='all';const local=view.exportRows();
   return {expected,actual,basis,headers,localCount:local.length,expectedLocalCount:townRows.length,unique:new Set(actual).size};
  }finally{state.exportSettings=old}
 },office);
 assert.ok(result.expected.length>0);assert.deepEqual(result.actual,result.expected);
 assert.equal(result.unique,result.actual.length);assert.equal(result.basis,true);
 assert.ok(result.headers.includes('选区得票数')&&result.headers.includes('选区得票率'));
 assert.equal(result.localCount,result.expectedLocalCount);
}

test('Historical township vote layers reconcile maps and official winners for council and legislature',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('council');
 await page.waitForFunction(()=>History2022View.office()==='council'&&History2022View.snapshot()?.councilTownData?.rows?.length>0,null,{timeout:40000});
 await page.locator('#historyCounty').selectOption({label:'台北市'});
 await page.locator('#historyElectorate').selectOption('regional');
 await page.locator('#historyScale').selectOption('town');
 await page.waitForFunction(()=>History2022View.routeSelection().level==='town'&&History2022View.items().some(f=>f.name==='士林区'));
 const council=await page.evaluate(()=>{const f=History2022View.items().find(f=>f.name==='士林区');const rows=History2022View.snapshot().councilTownData.rows.filter(r=>r.county==='台北市'&&r.town==='士林区'&&r.electorate==='regional');History2022View.openRegion(f);return{count:rows.length,elected:rows.filter(r=>r.elected).length}});
 assert.ok(council.count>1);assert.equal(await page.locator('#historyDialogRows tr').count(),council.count);
 assert.equal(await page.locator('#historyDialogRows img[alt="当选"]').count(),council.elected);
 assert.match(await page.locator('#historyDialogMessage').textContent(),/有效票/);
 await page.locator('#closeHistoryResult').click();
 await verifyOfficialTownExport(page,'council');
 await openHistoryMapSettings(page);await page.locator('#historyMetric').selectOption('votes');assert.equal(await page.locator('#historyMetric').inputValue(),'votes');
 await page.locator('#historyViewCandidates').click();const csv=await download(page,'#historyExportCsv');assert.match(csv,/乡镇市区/);assert.match(csv,/士林区/);assert.match(csv,/原选区当选/);
 await page.locator('#historyOffice').selectOption('legislative');
 await page.waitForFunction(()=>History2022View.office()==='legislative'&&History2022View.snapshot()?.year===2024&&History2022View.snapshot()?.legislativeTownRows?.length>0,null,{timeout:40000});
 await page.locator('#historyElectorate').selectOption('regional');await page.locator('#historyCounty').selectOption({label:'台北市'});
 await page.locator('#historyScale').selectOption('town');await page.waitForFunction(()=>History2022View.routeSelection().level==='town'&&History2022View.items().some(f=>f.name==='士林区'));
 const split=await page.evaluate(()=>[...new Set(History2022View.snapshot().legislativeTownRows.filter(r=>r.county==='台北市'&&r.town==='士林区'&&r.electorate==='regional').map(r=>r.district))]);
 assert.ok(split.length>1,'士林区跨选区');
 const fragments=await page.evaluate(()=>History2022View.items().filter(f=>f.name==='士林区').map(f=>({district:f.voteDistrict,coverage:f.coverage,partial:f.partialTown,unresolved:f.unresolvedHistorical,d:f.d})));assert.equal(fragments.length,2);assert.ok(fragments.every(f=>f.partial&&!f.unresolved&&f.coverage>0&&f.coverage<1));assert.ok(Math.abs(fragments.reduce((n,f)=>n+f.coverage,0)-1)<0.005);assert.notEqual(fragments[0].d,fragments[1].d);
 const selected=await page.locator('#historyFocus option').evaluateAll(opts=>opts.filter(o=>o.value.startsWith('district:regional|')).map(o=>o.value));
 const focus=selected.find(v=>split.includes(v.slice(18)));assert.ok(focus);
 await page.locator('#historyFocus').selectOption(focus);
 assert.equal(await page.locator('#historyFocusLabel').textContent(),'选区范围');await page.locator('#historyTownFocus').selectOption('士林区');assert.equal(await page.locator('#historyFocus').inputValue(),focus);assert.equal(await page.locator('#historyTownFocus').inputValue(),'士林区');
 const clipped=await page.evaluate(()=>History2022View.items().filter(f=>f.name==='士林区').map(f=>({district:f.voteDistrict,coverage:f.coverage,partial:f.partialTown,d:f.d})));assert.equal(clipped.length,1);assert.equal(clipped[0].district,focus.slice(18));assert.ok(clipped[0].partial&&clipped[0].coverage<1);assert.equal(clipped[0].d,fragments.find(f=>f.district===clipped[0].district).d);
 const leg=await page.evaluate(()=>{const f=History2022View.items().find(f=>f.name==='士林区');const district=History2022View.routeSelection().focus.slice(18);const rows=History2022View.snapshot().legislativeTownRows.filter(r=>r.county==='台北市'&&r.town==='士林区'&&r.electorate==='regional'&&r.district===district);History2022View.openRegion(f);return{count:rows.length,elected:rows.filter(r=>r.elected).length}});
 assert.ok(leg.count>1);assert.equal(await page.locator('#historyDialogRows tr').count(),leg.count);assert.equal(await page.locator('#historyDialogRows img[alt="当选"]').count(),leg.elected);
 await page.locator('#closeHistoryResult').click();await verifyOfficialTownExport(page,'legislative');
});

test('Independent election comparison allows three different elections without linked selectors',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await page.locator('#categoryAnalysis').click();await page.locator('#historyCompareOpen').click();
 const cards=page.locator('.compare-election-card'),frame=i=>cards.nth(i).frameLocator('iframe');
 await page.waitForFunction(()=>[...document.querySelectorAll('.compare-atlas-frame')].every(f=>f.contentWindow.IslandComparisonCard?.snapshot()),null,{timeout:90000});
 const first=await frame(0).locator('#historyOffice').inputValue(),firstYear=await frame(0).locator('#historyYear').inputValue();
 assert.equal(await frame(1).locator('#historyControls').isVisible(),false);
 await frame(1).getByText('调整选举与范围',{exact:true}).click();
 assert.equal(await frame(1).locator('#historyControls').isVisible(),true);
 await frame(1).locator('#historyOffice').selectOption('president');await page.waitForFunction(()=>document.querySelectorAll('.compare-atlas-frame')[1].contentWindow.IslandComparisonCard?.snapshot()?.route.office==='president',null,{timeout:90000});
 assert.equal(await frame(0).locator('#historyOffice').inputValue(),first);assert.equal(await frame(0).locator('#historyYear').inputValue(),firstYear);
 await page.getByRole('button',{name:'＋ 添加选举'}).click();assert.equal(await cards.count(),3);await page.waitForFunction(()=>document.querySelectorAll('.compare-atlas-frame')[2].contentWindow.IslandComparisonCard?.snapshot(),null,{timeout:90000});
 await frame(2).getByText('调整选举与范围',{exact:true}).click();
 await frame(2).locator('#historyOffice').selectOption('legislative');await page.waitForFunction(()=>document.querySelectorAll('.compare-atlas-frame')[2].contentWindow.IslandComparisonCard?.snapshot()?.route.office==='legislative',null,{timeout:90000});
 await frame(2).locator('#historyElectorate').selectOption('regional');await frame(2).locator('#historyCounty').selectOption('台北市');await frame(2).locator('#historyScale').selectOption('town');
 assert.equal(await frame(2).locator('#historyFocusLabel').textContent(),'选区范围');assert.equal(await frame(2).locator('#historyTownFocusBox').isVisible(),true);
 assert.ok(!(await frame(2).locator('#historyScale').textContent()).includes('行政区汇总'));
 await openHistoryMapSettings(frame(2));await frame(2).locator('#historyMetric').selectOption('share');await frame(2).locator('#historyCandidateScope').selectOption('candidate');assert.equal(await frame(2).locator('#historyCandidateBox').isVisible(),true);
 assert.equal(await frame(1).locator('#historyOffice').inputValue(),'president');assert.equal(await frame(0).locator('#historyCounty').inputValue(),'');
 await page.setViewportSize({width:390,height:844});const box=await page.locator('#historyCompareDialog').boundingBox();assert.ok(box.x>=0&&box.x+box.width<=391);
 await cards.nth(2).getByRole('button',{name:'移除'}).click();assert.equal(await cards.count(),2);
});


test('Independent election comparison content is visible inside the inline page on open and reopen',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await page.locator('#categoryAnalysis').click();await page.locator('#historyCompareOpen').click();
 const panel=page.locator('#historyCompareDialog'),tabs=panel.locator(':scope > .compare-workspace-tabs'),multi=panel.locator(':scope > .compare-multi'),legacy=panel.locator(':scope > .compare-legacy');
 await tabs.waitFor({state:'visible'});assert.equal(await panel.evaluate(n=>n.tagName),'SECTION');
 assert.equal(await page.locator('#analysisResultSection #historyCompareDialog').count(),1);
 assert.equal(await page.locator('dialog[open]').count(),0);
 await page.waitForFunction(()=>document.querySelector('.compare-atlas-frame')?.contentWindow.IslandComparisonCard?.snapshot(),null,{timeout:90000});
 await tabs.getByRole('button',{name:'同类选举变化分析'}).click();await legacy.locator('#compareMapA path').first().waitFor({timeout:90000});assert.equal(await multi.isVisible(),false);
 await tabs.getByRole('button',{name:'多场独立对比'}).click();assert.equal(await multi.isVisible(),true);
 await page.locator('#observationRegionOpen').click();assert.equal(await panel.isVisible(),false);
 await page.locator('#observationPartyOpen').click();assert.equal(await page.locator('#regionArchiveDialog').isVisible(),false);
 await page.locator('[data-observation="candidate"]').click();assert.equal(await page.locator('#partyArchiveDialog').isVisible(),false);assert.equal(await page.locator('[data-observation="candidate"]').textContent(),'人物档案');
 await page.locator('#historyCompareOpen').click();assert.equal(await multi.locator('.compare-election-card').count(),2);
 await page.setViewportSize({width:390,height:844});const b=await panel.boundingBox();assert.ok(b.x>=0&&b.x+b.width<=391);
 assert.equal(await page.locator('dialog[open]').count(),0);
});

test('Independent election comparison archive import lists candidates without assuming identity and toggles data tables',async t=>{const page=await pageFor(t,{width:1440,height:950});await page.locator('#categoryAnalysis').click();await page.locator('#historyCompareOpen').click();await page.getByRole('button',{name:'按候选人导入'}).click();const form=page.locator('.compare-import-panel form');await form.locator('input[type=text]').fill('蔡英文');await form.locator('select').selectOption('president');await form.getByRole('button',{name:'查询可导入场次'}).click();const results=page.locator('.compare-import-results');await results.locator('tbody tr').first().waitFor({timeout:90000});assert.ok(await results.locator('tbody tr').count()>=3);assert.equal(await results.locator('tbody input:checked').count(),0);const oldFrames=await page.locator('.compare-atlas-frame').elementHandles();const count=await results.locator('tbody input').count();await results.getByRole('button',{name:'全选',exact:true}).click();assert.equal(await results.getByRole('button',{name:/导入所选/}).isDisabled(),true);await results.getByLabel('我已核对所选记录确属同一人（含曾用名）').check();await results.getByRole('button',{name:/导入所选/}).click();assert.equal(await page.locator('.compare-election-card').count(),count);assert.equal(await page.locator('.compare-card-number').first().textContent(),'地图 1');for(const frame of oldFrames)assert.equal(await frame.evaluate(el=>el.isConnected),false);await page.getByLabel('显示数据表格').uncheck();assert.equal(await page.locator('.compare-multi-summary').isVisible(),false);await page.getByLabel('显示数据表格').check();assert.equal(await page.locator('.compare-multi-summary').isVisible(),true);});

test('Independent election comparison archive import preserves municipality merger scopes',async t=>{const page=await pageFor(t,{width:1440,height:950});await page.locator('#categoryAnalysis').click();await page.locator('#historyCompareOpen').click();await page.getByRole('button',{name:'按地区导入'}).click();const form=page.locator('.compare-import-panel form');await form.locator('select').nth(0).selectOption('county');await form.locator('select').nth(1).selectOption('mayor');await form.locator('select').nth(2).selectOption('台中市');await form.getByRole('button',{name:'查询可导入场次'}).click();const result=page.locator('.compare-import-results');await result.locator('tbody tr').first().waitFor({timeout:90000});assert.match(await result.textContent(),/合并前县/);assert.match(await result.textContent(),/合并前市/);assert.match(await result.textContent(),/合并后市/);assert.equal(await page.locator('.compare-election-card').count(),2);await result.getByRole('button',{name:'取消全选',exact:true}).click();assert.equal(await result.getByRole('button',{name:/导入所选/}).isDisabled(),true);await result.locator('tbody input').last().check();await result.getByRole('button',{name:/导入所选/}).click();assert.equal(await page.locator('.compare-election-card').count(),1);assert.equal(await page.locator('.compare-card-number').textContent(),'地图 1');assert.match(await page.locator('.compare-import-note').textContent(),/台中市/);});

test('History archive masks stale results and retries the selected year after a request fails',async t=>{
 const page=await pageFor(t,{width:390,height:844});
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022&&document.querySelector('#historyLoadStatus').hidden);
 const asset='**/assets/history-local-2018.json*';
 await page.route(asset,route=>route.fulfill({status:503,body:'Unavailable'}),{times:1});
 await page.locator('#historyYear').selectOption('2018');
 const retry=page.locator('#canvas').getByRole('button',{name:'重试',exact:true});
 await retry.waitFor({state:'visible'});
 assert.equal(await page.locator('#historyResultSection').isVisible(),false);
 assert.equal(await page.locator('#map').getAttribute('inert'),'');
 assert.equal(await page.locator('#mobileResultsJump').isDisabled(),true);
 await retry.click();
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2018&&document.querySelector('#historyLoadStatus').hidden);
 assert.match(await page.locator('#scopeTitle').innerText(),/2018/);
 assert.equal(await page.locator('#map').getAttribute('inert'),null);
 assert.equal(await page.locator('#mobileResultsJump').isEnabled(),true);

 await page.route('**/assets/history-president-2024.json*',route=>route.fulfill({status:503,body:'Unavailable'}),{times:1});
 await page.locator('#historyOffice').selectOption('president');
 await retry.waitFor({state:'visible'});
 assert.equal(await page.locator('#historyOffice').inputValue(),'president');
 assert.equal(await page.locator('#historyYear').inputValue(),'2024');
 await retry.click();
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2024&&document.querySelector('#historyLoadStatus').hidden);
 assert.match(await page.locator('#scopeTitle').innerText(),/2024.*台湾地区领导人/);
});

test('Mobile analysis shortcut lands on analysis and focuses its heading',async t=>{
 const page=await pageFor(t,{width:390,height:844});
 await page.locator('#categoryAnalysis').click();
 await page.getByRole('button',{name:'查看分析',exact:true}).click();
 assert.equal(await page.evaluate(()=>document.activeElement.id),'analysisWorkspaceTitle');
 await page.waitForFunction(()=>{
  const heading=document.querySelector('#analysisWorkspaceTitle').getBoundingClientRect();
  return heading.top>=60&&heading.bottom<innerHeight/2;
 });
});

test('Export downloads the displayed preview and uses its dimensions for PNG and PDF',async t=>{
 const page=await pageFor(t,{width:390,height:844});
 await page.locator('#categoryFuture').click();
 await openExportPreview(page);
 await page.locator('#previewNote').fill('本次导出核验');
 await page.waitForFunction(()=>!document.querySelector('#previewExportSvg').disabled);
 const preview=await page.locator('#exportPreviewImage').evaluate(async image=>(await fetch(image.src)).text());
 const svg=await download(page,'#previewExportSvg');
 assert.equal(svg,preview);
 assert.match(svg,/本次导出核验/);
 const [width,height]=svg.match(/<svg[^>]*width="(\d+)" height="(\d+)"/).slice(1).map(Number);
 const format=async id=>{
  const [item]=await Promise.all([page.waitForEvent('download'),page.locator(id).click()]);
  return readFile(await item.path());
 };
 const png=await format('#previewExportPng');
 assert.equal(png.readUInt32BE(16),width*3);
 assert.equal(png.readUInt32BE(20),height*3);
 const pdf=await format('#previewExportPdf');
 assert.equal(pdf.subarray(0,8).toString(),'%PDF-1.4');
 assert.match(pdf.toString('latin1'),new RegExp(`/Width ${width*3} /Height ${height*3}\\b`));
});

test('New Taipei 2026 council town statistics preserve source and internal verification state',{timeout:70000},async t=>{
 const page=await pageFor(t,{width:390,height:844},false);
 await page.goto(base+'#/history/council/2026?county='+encodeURIComponent('新北市'));
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2026&&window.History2022View?.snapshot()?.councilTownArchive2026?.['council:65000:01']);
 const p=await page.evaluate(()=>Object.values(History2022View.snapshot().councilTownData.districtProfiles).find(x=>x.contest_id==='council:65000:01'&&x.town==='石门区'));
 assert.equal(p.registered_voters,8826);
 assert.equal(p.ballots_cast,5722);
 assert.equal(p.invalid_votes,111);
 assert.equal(await page.evaluate(()=>History2022View.snapshot().councilTownArchive2026['council:65000:01'].town_profiles.find(x=>x.registered_voters===8826).source_url),'https://web.cec.gov.tw/api/file/26d9e38c-3ef8-4fda-bafb-7b6860d2ccc0.pdf#page=3');
 assert.match(await page.locator('#scopeTitle').textContent(),/2026/);
 assert.doesNotMatch(await page.locator('#scopeTitle').textContent(),/尚待正式公告/);
 assert.equal(await page.evaluate(()=>History2022View.snapshot().publicationStatus),'provisional');
 await page.locator('#historyCoverageOpen').click();
 await page.locator('#historyCoverageMatrix').getByRole('button',{name:/^新北市.*2026/}).click();
 const metric=page.locator('#historyCoverageDetail .coverage-v2-metric').filter({hasText:'分乡镇市区投票统计'});
 assert.match(await metric.textContent(),/13\/13/);
 const checked=page.locator('#historyCoverageDetail tr').filter({hasText:'选区范围文字、应选席次与妇女保障名额'});
 assert.match(await checked.textContent(),/13 个选区.*13 个选区.*已核实/);
 assert.match(await checked.getByRole('link',{name:'依据'}).getAttribute('href'),/^https:\/\/gazette\.nat\.gov\.tw\//);
});

test('Kaohsiung 2026 council town turnout preserves verification state and source scope',{timeout:70000},async t=>{
 const page=await pageFor(t,{width:390,height:844},false);
 await page.goto(base+'#/history/council/2026?county='+encodeURIComponent('高雄市'));
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2026&&window.History2022View?.snapshot()?.councilTownArchive2026?.['council:64000:02']);
 const p=await page.evaluate(()=>History2022View.snapshot().councilTownArchive2026['council:64000:02'].town_profiles.find(x=>x.valid_votes===15615));
 assert.deepEqual([p.registered_voters,p.ballots_cast,p.valid_votes,p.invalid_votes],[24844,16011,15615,396]);
 assert.equal(p.source_url,'https://web.cec.gov.tw/api/file/0f411348-fe8f-4064-a5c8-128941bbebdf.pdf#page=4');
 assert.match(await page.locator('#scopeTitle').textContent(),/2026/);
 assert.doesNotMatch(await page.locator('#scopeTitle').textContent(),/尚待正式公告/);
 assert.equal(await page.evaluate(()=>History2022View.snapshot().publicationStatus),'provisional');
 await page.locator('#historyCoverageOpen').click();
 await page.locator('#historyCoverageMatrix').getByRole('button',{name:/^高雄市.*2026/}).click();
 const metric=page.locator('#historyCoverageDetail .coverage-v2-metric').filter({hasText:'分乡镇市区投票统计'});
 assert.match(await metric.textContent(),/15\/15/);
});

test('Official 2026 winner notices identify only their matched geography and preserve provisional ballot totals',async t=>{
 const page=await pageFor(t);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('township');
 await page.locator('#historyYear').selectOption('2026');
 await page.waitForFunction(()=>History2022View.year()===2026&&!!History2022View.snapshot()?.provenance?.winnerNotices);
 assert.match(await page.locator('#historyBoundaryNote').textContent(),/本范围当选人及其得票已与正式公告核对/);
 assert.match(await page.locator('#historyBoundaryNote').textContent(),/选择县市可查看各地公告/);
 await page.locator('#historyCounty').selectOption('屏东县');
 await page.waitForFunction(()=>History2022View.items().some(f=>f.county==='屏东县'&&f.name==='屏东市'));
 assert.match(await page.locator('#historyBoundaryNote').textContent(),/本范围当选人及其得票已与正式公告核对/);
 await page.evaluate(()=>History2022View.openRegion(History2022View.items().find(f=>f.county==='屏东县'&&f.name==='屏东市')));
 const link=page.locator('#historyDialogMessage').getByRole('link',{name:'正式当选公告'});
 await link.waitFor();
 assert.equal(await link.getAttribute('href'),'https://web.cec.gov.tw/api/file/6dbd220d-4331-457b-9f6d-81779e4915a5.pdf#page=1');
 assert.match(await page.locator('#historyDialogMessage').textContent(),/其他票数以开票统计为准/);
 await page.locator('#closeHistoryResult').click();
 await page.locator('#historyCounty').selectOption('新北市');
 await page.waitForFunction(()=>History2022View.items().some(f=>f.county==='新北市'&&f.name==='乌来区'));
 await page.evaluate(()=>History2022View.openRegion(History2022View.items().find(f=>f.county==='新北市'&&f.name==='乌来区')));
 const details=page.locator('#historyDialogMessage');
 await details.getByRole('link',{name:'用印公告',exact:true}).waitFor();
 assert.equal(await details.getByRole('link',{name:'用印公告',exact:true}).getAttribute('href'),'https://web.cec.gov.tw/api/file/9d48443f-d5fe-4491-a480-638d2af8df80.pdf#page=1');
 assert.equal(await details.getByRole('link',{name:'正式当选名单附件',exact:true}).getAttribute('href'),'https://web.cec.gov.tw/api/file/2292f3df-7cb2-435e-9aff-9fb7dcb20f00.pdf#page=1');
 await page.locator('#closeHistoryResult').click();
 await page.locator('#historyOffice').selectOption('council');
 await page.waitForFunction(()=>History2022View.office()==='council'&&History2022View.year()===2026);
 await page.locator('#historyCounty').selectOption('');
 // The preceding region details can leave the result workspace on a different
 // view; switch to the map explanation before testing its visible source link.
 await page.evaluate(()=>HistoryWorkspace.restoreRouteView({view:'map'}));
 const boundary=page.locator('#historyBoundaryNote');
 await boundary.locator('a[href="https://web.cec.gov.tw/central/article/66572"]').waitFor();
 assert.match(await boundary.textContent(),/本范围当选人及其得票已与正式公告核对/);
 assert.equal(await page.evaluate(()=>HistoryCore.official2026WinnerNoticeSummary(History2022View.snapshot(),'council','').count),221);
 assert.equal(await boundary.locator('a[href="https://web.cec.gov.tw/central/article/66572"]').getAttribute('href'),'https://web.cec.gov.tw/central/article/66572');
 await page.locator('#historyOffice').selectOption('mayor');
 await page.waitForFunction(()=>History2022View.office()==='mayor'&&HistoryCore.official2026WinnerNoticeSummary(History2022View.snapshot(),'mayor','')?.count===22);
 await page.locator('#historyCounty').selectOption('花莲县');
 await page.locator('#historyScale').selectOption('district');
 await page.waitForFunction(()=>History2022View.items().some(f=>f.county==='花莲县'&&f.name==='花莲县'));
 await page.evaluate(()=>History2022View.openRegion(History2022View.items().find(f=>f.county==='花莲县')));
 const original=page.locator('#historyDialogMessage a[href*="75e342d7-567e-48b9-bf11-bf9bf690df09.pdf"]');
 await original.waitFor();
 assert.equal(await original.getAttribute('href'),'https://web.cec.gov.tw/api/file/75e342d7-567e-48b9-bf11-bf9bf690df09.pdf#page=2');
 assert.match(await page.locator('#historyDialogMessage').textContent(),/初次当选公告（历史对照）/);
 const revised=page.locator('#historyDialogRows');
 assert.match(await revised.textContent(),/62,786/);
 assert.doesNotMatch(await revised.textContent(),/63,013/);
 assert.match(await page.locator('#historyRecountDialog').textContent(),/63,013/);
});

test('Governor 1994 uses shared map, single legal seat, overview and archive cutoff',async t=>{
 const page=await pageFor(t,{width:1440,height:920},false);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('governor');
 await page.waitForFunction(()=>window.History2022View?.routeReady({office:'governor',year:1994}),{},{timeout:30000});
 assert.equal(await page.locator('#historyYear').inputValue(),'1994');
 assert.equal(await page.locator('#historyNatureBox').isVisible(),false);assert.equal(await page.locator('#historyNature').isDisabled(),true);assert.equal(await page.locator('#historyNature').inputValue(),'regular');
 assert.equal(await page.evaluate(()=>History2022View.items().length),21);
 assert.equal(await page.evaluate(()=>History2022View.snapshot().contests.length),1);
 assert.match(await page.locator('#scopeTitle').textContent(),/台湾省长.* · 台湾省 · /);
 assert.doesNotMatch(await page.locator('#scopeTitle').textContent(),/台湾地区|当时辖区/);
 assert.equal(await page.locator('#historyCounty option').first().textContent(),'台湾省');
 assert.deepEqual(await page.locator('#insetFrames [data-inset]').evaluateAll(nodes=>nodes.map(e=>e.dataset.inset)),['澎湖']);
 const provinceSvg=await exportSvg(page);assert.doesNotMatch(provinceSvg,/data-inset="(?:金门|马祖|乌坵)"/);assert.match(provinceSvg,/台湾省长/);
 assert.doesNotMatch(await page.locator('#historyCounty option').allTextContents().then(x=>x.join('|')),/金门|连江|^台北市$/);
 await page.locator('#historyViewCandidates').click();
 assert.match(await page.locator('#historyResults').textContent(),/宋楚瑜/);
 assert.doesNotMatch(await page.locator('#historyResults thead').textContent(),/正\/副/);
 await page.locator('#historyViewOverview').click();
 await page.waitForFunction(()=>HistoryWorkspace.overview()?.validVotes===8405930);
 await page.locator('#historyOverviewScope').selectOption('county');
 await page.locator('#historyOverviewCounty').selectOption('台北县');
 await page.waitForFunction(()=>HistoryWorkspace.overview()?.validVotes===1564031);
 await page.locator('#historyOverviewScope').selectOption('town');
 await page.locator('#historyOverviewContest').selectOption('板桥市');
 await page.waitForFunction(()=>HistoryWorkspace.overview()?.validVotes===256392);
 await page.locator('#historyCoverageOpen').click();
 await page.waitForFunction(()=>document.querySelector('#historyCoverageMatrix [data-coverage-status="core"]'));
 assert.equal(await page.locator('#historyCoverageOffice').inputValue(),'governor');
 await page.locator('#historyCoverageDialog button[type=submit]').click();
 await page.locator('#historyOffice').selectOption('president');
 await page.waitForFunction(()=>History2022View.office()==='president'&&History2022View.snapshot().office==='president');
 assert.equal(await page.locator('#historyYear').inputValue(),'2024');
});


test('History assembly 2005 shares county and town maps, list results and exports without local seats',async t=>{
 const page=await pageFor(t,{width:1440,height:920},false);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('national-assembly');
 await page.waitForFunction(()=>window.History2022View?.routeReady({office:'national-assembly',year:2005}),{},{timeout:30000});
 assert.equal(await page.locator('#historyYear').inputValue(),'2005');
 assert.equal(await page.locator('#historyNatureBox').isVisible(),true);
 assert.equal(await page.evaluate(()=>History2022View.items().length),25);
 assert.equal(await page.evaluate(()=>History2022View.snapshot().office),'national-assembly');
 assert.equal(await page.evaluate(()=>History2022View.snapshot().candidacies.length),0);
 assert.match(await page.locator('#scopeTitle').textContent(),/国大代表/);
 await page.waitForFunction(()=>[...document.querySelectorAll('#regions path[data-region]')].filter(p=>p.dataset.mapStatus==='result').length>=25);
 await page.locator('#historyViewCandidates').click();
 assert.match(await page.locator('#historyResults thead').textContent(),/政党或联盟/);
 assert.doesNotMatch(await page.locator('#historyResults thead').textContent(),/候选人|性别|现任|当选/);
 await page.locator('#historyViewOverview').click();
 await page.waitForFunction(()=>HistoryWorkspace.overview()?.validVotes===3875598);
 await page.locator('#historyOverviewScope').selectOption('county');
 await page.locator('#historyOverviewCounty').selectOption('台北市');
 await page.waitForFunction(()=>HistoryWorkspace.overview()?.validVotes===History2022View.snapshot().counties.find(x=>simplify(x.county)==='台北市').valid_votes);
 await page.locator('#historyOverviewScope').selectOption('town');
 const town=await page.locator('#historyOverviewContest').inputValue();
 await page.waitForFunction(town=>HistoryWorkspace.overview()?.validVotes===History2022View.snapshot().towns.find(x=>simplify(x.county)==='台北市'&&simplify(x.town)===town).valid_votes,town);
 assert.equal(await page.locator('#historyOverviewCards .history-overview-card[data-group="people"]').count(),0,'Non-constituency local results do not repeat legal seats or nominees');
 await page.locator('#historyViewOverview').click();
 await openHistoryMapSettings(page);
 await page.locator('#historyMetric').selectOption('share');
 await page.waitForFunction(()=>History2022View.routeSelection().metric==='share');
 const csv=await download(page,'#historyExportCsv');
 assert.match(csv,/名单号次/);assert.match(csv,/全部地区席次/);assert.doesNotMatch(csv,/候选人姓名/);
 await page.evaluate(()=>History2022View.openRegion(History2022View.items()[0]));
 assert.match(await page.locator('#historyDialogMessage').textContent(),/不分配当地席次/);
 assert.equal(await page.locator('#historyDialogRows tr').count(),12);
 await page.locator('#closeHistoryResult').click();
 const svg=await exportSvg(page);
 assert.match(svg,/名单号次/);assert.match(svg,/全部地区席次/);assert.doesNotMatch(svg,/data-export-elected-mark/);
 await page.locator('#historyOffice').selectOption('president');
 await page.waitForFunction(()=>History2022View.office()==='president'&&History2022View.snapshot().office==='president');
 assert.equal(await page.locator('#historyYear').inputValue(),'2024');
});

async function assertHistoricalCountyLabels(page,count){
 const labels=await page.evaluate(()=>{
  const texts=[...document.querySelectorAll('#labels text[data-history-county-name]')];
  const features=History2022View.items().filter(f=>!isInsetIslandFeature(f));
  const t=geometryLayout(History2022View.items(),true);
  const routes=[...document.querySelectorAll('#labels [data-leader-points]')].map(e=>JSON.parse(e.dataset.leaderPoints));
  let stemsOnLand=0;
  for(const points of routes)for(let i=2;i<points.length;i++){
   const p=points[i-1],q=points[i],n=Math.max(1,Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/2));
   for(let k=0;k<=n;k++){const x=p[0]+(q[0]-p[0])*k/n,y=p[1]+(q[1]-p[1])*k/n;if(features.some(f=>regionContains(f,x,y,t)))stemsOnLand++}
  }
  return {count:texts.length,fonts:[...new Set(texts.map(e=>e.getAttribute('font-size')))],stemsOnLand};
 });
 assert.equal(labels.count,count,'all counties have labels');
 assert.equal(labels.fonts.length,1,'same font size for every county');
 assert.equal(labels.stemsOnLand,0,'leader stems stay off the island after the short exit segment');
}
test('History provincial council 1994 regional geography, legal seats and minority tables stay separate',async t=>{
 const page=await pageFor(t,{width:1440,height:920},false);
 await openHistory2022Fixture(page);
 await page.locator('#historyOffice').selectOption('provincial-council');
 await page.waitForFunction(()=>window.History2022View?.routeReady({office:'provincial-council',year:1994}),{},{timeout:30000});
 assert.equal(await page.locator('#historyYear').inputValue(),'1994');
 assert.equal(await page.locator('#historyNatureBox').isVisible(),true);
 assert.equal(await page.evaluate(()=>History2022View.items().length),21);
 assert.equal(await page.locator('#historyScale').inputValue(),'county');
 assert.equal(await page.locator('#historyCounty option').first().textContent(),'台湾省');
 assert.equal(await page.locator('#labels [data-history-seat-card]').count(),0);
 assert.equal(await page.locator('#insetFrames [data-inset]').count(),1);
 await assertHistoricalCountyLabels(page,21);
 assert.match(await page.locator('#scopeTitle').textContent(),/当选席次最多政党/);
 assert.match(await page.locator('#scopeTitle').textContent(),/台湾省议员.* · 台湾省 · /);
 assert.doesNotMatch(await page.locator('#scopeTitle').textContent(),/台湾地区|当时辖区/);
 assert.deepEqual(await page.locator('#insetFrames [data-inset]').evaluateAll(nodes=>nodes.map(e=>e.dataset.inset)),['澎湖']);
 await page.locator('#historyCounty').selectOption('台北县');
 await page.waitForFunction(()=>History2022View.legislativeScale()==='district'&&document.querySelector('#labels [data-history-seat-card]'));
 assert.equal(await page.locator('#labels [data-history-seat-card]').count(),1);
 assert.equal(await page.evaluate(()=>Number(document.querySelector('#labels [data-history-seat-card]').dataset.seatCount)),await page.evaluate(()=>History2022View.snapshot().candidacies.filter(a=>a.elected_official&&a.electorate==='regional'&&a.county==='台北县').length||History2022View.legislativeSeatRows(History2022View.items()[0]).length));
 await page.locator('#historyCounty').selectOption('');
 assert.equal(await page.locator('#historyScale').inputValue(),'county');
 assert.match(await page.locator('#historyBoundaryNote').textContent(),/180票/);
 assert.equal(await page.evaluate(()=>History2022View.snapshot().candidacies.filter(a=>a.elected_official).length),79);
 await page.locator('#historyLegislativeSummary > details > summary').click();
 assert.equal(await page.locator('#historyLegislativeSummary > details .history-candidate-table > tbody > tr').count(),10);
 await page.locator('#historyViewCandidates').click();
 assert.match(await page.locator('#historyResults').textContent(),/候选人|楊泰順|杨泰顺/);
 await page.locator('#historyViewOverview').click();
 await page.waitForFunction(()=>HistoryWorkspace.overview()?.validVotes===8153974);
 await page.locator('#historyOverviewScope').selectOption('county');
 await page.locator('#historyOverviewCounty').selectOption('台北县');
 await page.waitForFunction(()=>HistoryWorkspace.overview()?.validVotes===1526644);
 await page.locator('#historyOverviewScope').selectOption('town');
 await page.locator('#historyOverviewContest').selectOption('板桥市');
 await page.waitForFunction(()=>HistoryWorkspace.overview()?.validVotes===History2022View.snapshot().townProfiles.find(x=>x.county==='台北县'&&x.town==='板桥市').valid_votes);
 assert.equal(await page.locator('#historyOverviewCards .history-overview-card[data-group="people"]').count(),0,'Non-constituency local results do not repeat legal seats or nominees');
 const csv=await download(page,'#historyExportCsv');assert.match(csv,/台湾省议员/);assert.match(csv,/所属法定选区当选/);
 await page.locator('#historyOffice').selectOption('national-assembly');
 await page.waitForFunction(()=>History2022View.routeReady({office:'national-assembly',year:2005}),{},{timeout:30000});
 assert.equal(await page.evaluate(()=>History2022View.snapshot().office),'national-assembly');
});

test('History assembly 1996 separates regional contests, minority and old lists from 2005',async t=>{
 const page=await pageFor(t,{width:1440,height:920},false);await openHistory2022Fixture(page);await page.locator('#historyOffice').selectOption('national-assembly');await page.waitForFunction(()=>History2022View.routeReady({office:'national-assembly',year:2005}));await page.locator('#historyYear').selectOption('1996');await page.waitForFunction(()=>History2022View.routeReady({office:'national-assembly',year:1996}),{},{timeout:30000});
 assert.equal(await page.evaluate(()=>History2022View.items().length),25);assert.equal(await page.locator('#historyScale').inputValue(),'county');assert.equal(await page.locator('#labels [data-history-seat-card]').count(),0);await assertHistoricalCountyLabels(page,25);assert.match(await page.locator('#scopeTitle').textContent(),/当选席次最多政党/);assert.equal(await page.evaluate(()=>History2022View.snapshot().candidacies.length),432);assert.match(await page.locator('#scopeTitle').textContent(),/国大代表/);assert.match(await page.locator('#historyBoundaryNote').textContent(),/中区、西区/);assert.equal(await page.locator('#historyLegislativeSummary > details').count(),2);assert.equal(await page.locator('#historyLegislativeSummary > details').nth(1).locator('tbody > tr').count(),159);
 await page.locator('#historyCounty').selectOption('台北县');await page.waitForFunction(()=>History2022View.legislativeScale()==='district'&&document.querySelector('#labels [data-history-seat-card]'));assert.equal(await page.evaluate(()=>[...document.querySelectorAll('#labels [data-history-seat-card]')].reduce((n,g)=>n+Number(g.dataset.seatCount),0)),await page.evaluate(()=>History2022View.legislativeFeatures().filter(f=>f.county==='台北县').reduce((n,f)=>n+History2022View.legislativeSeatRows(f).length,0)));await page.locator('#historyCounty').selectOption('');assert.equal(await page.locator('#historyScale').inputValue(),'county');assert.equal(await page.locator('#labels [data-history-seat-card]').count(),0);
 await page.locator('#historyViewCandidates').click();assert.match(await page.locator('#historyResults thead').textContent(),/候选人/);await page.locator('#historyViewOverview').click();await page.waitForFunction(()=>HistoryWorkspace.overview()?.validVotes===10284454);await page.locator('#historyOverviewScope').selectOption('town');await page.locator('#historyOverviewCounty').selectOption('台南市');await page.locator('#historyOverviewContest').selectOption('中区');await page.waitForFunction(()=>HistoryWorkspace.overview()?.validVotes===25127);const csv=await download(page,'#historyExportCsv');assert.match(csv,/所属法定选区当选/);assert.match(csv,/中区/);await page.locator('#historyYear').selectOption('2005');await page.waitForFunction(()=>History2022View.routeReady({office:'national-assembly',year:2005}));assert.equal(await page.evaluate(()=>History2022View.snapshot().candidacies.length),0);
});


test('Historical Taipei original tables keep local minority votes and official winners separate',async t=>{
 const page=await pageFor(t,{width:1440,height:950},false);
 await openHistory2022Fixture(page);await page.locator('#historyCoverageOpen').click();
 await page.locator('#historyCoverageOffice').selectOption('provincial-council');
 const first=page.locator('#historyCoverageMatrix button[aria-label^="台北县 1989 "]');await first.waitFor({timeout:90000});await first.click();
 const detail=page.locator('#historyCoverageDetail');assert.match(await detail.innerText(),/1,762,958.*1,762,968/);
 const regional=detail.locator('details').filter({has:page.getByText('1989区域省议员：29乡镇得票及投票统计',{exact:true})});
 await regional.locator('summary').click();assert.equal(await regional.locator('tbody tr').count(),30);
 assert.equal(await regional.locator('thead th').count(),24);assert.match(await regional.locator('tbody tr').last().innerText(),/1,265,561/);
 await page.locator('#historyCoverageOffice').selectOption('national-assembly');
 const second=page.locator('#historyCoverageMatrix button[aria-label^="台北县 1996 "]');await second.waitFor({timeout:90000});await second.click();
 assert.match(await detail.innerText(),/原印县合计150.*159/);
 const winners=detail.locator('details').filter({has:page.getByText('查看原台北县1996年正式当选名册',{exact:true})});await winners.locator('summary').click();
 assert.equal(await winners.locator('tbody tr').count(),33);assert.equal(await winners.locator('img[alt="当选"]').count(),33);assert.match(await winners.innerText(),/原印空白／待核/);
 const mountain=detail.locator('details').filter({has:page.getByText('1996山地少数民族代表：仅原台北县地方票',{exact:true})});await mountain.locator('summary').click();
 assert.equal(await mountain.locator('tbody tr').count(),30);assert.equal(await mountain.locator('thead th').count(),10);assert.equal(await mountain.locator('img[alt="当选"]').count(),0);
});

test('Historical coverage separates Miaoli county returns, term roster, and absent township detail',async t=>{
 const page=await pageFor(t,{width:390,height:844},false);
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 await page.locator('#historyCoverageOpen').click();
 for(const [office,year,title,values] of [
  ['mayor',1989,'查看苗栗县长年报投票统计',/347,892.*260,513.*249,646.*10,867/],
  ['council',1990,'查看苗栗县议员名册与投票统计',/348,495.*260,018.*有效票、无效票待查/],
  ['township',1990,'查看苗栗县乡镇市长年报投票统计',/343,902.*257,560.*有效票、无效票待查/]
 ]){
  await page.locator('#historyCoverageOffice').selectOption(office);
  await page.locator('#historyCoverageMatrix button[aria-label^="苗栗县 '+year+' "]').click({timeout:90000});
  const summary=page.locator('#historyCoverageDetail').getByText(title,{exact:true});
  await summary.click();const panel=summary.locator('..');assert.match(await panel.textContent(),values);
  if(office==='council'){
   assert.equal(await panel.locator('tbody tr').count(),38);
   assert.equal(await panel.getByRole('cell',{name:'洪木贵',exact:true}).count(),1);
   assert.match(await panel.textContent(),/不等于正式推荐/);
  }
 }
});

test('Historical coverage distinguishes Hsinchu City 1990 term roster from newly integrated full candidate returns',async t=>{
 const page=await pageFor(t,{width:390,height:844},false);
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 await page.locator('#historyCoverageOpen').click();
 await page.locator('#historyCoverageOffice').selectOption('council');
 const cell=page.locator('#historyCoverageMatrix button[aria-label^="新竹市 1990 "]');
 await cell.waitFor({timeout:90000});
 await cell.click();
 const detail=page.locator('#historyCoverageDetail');
 const summary=detail.getByText('查看新竹市第3届议员名册与投票统计',{exact:true});
 await summary.click();
 const section=summary.locator('..');
 assert.match(await section.textContent(),/199,271.*138,803.*69.66%/);
 assert.match(await section.textContent(),/完整候选票表与新增统计见本页另列市志转录表/);
 assert.equal(await section.locator('tbody tr').count(),25);
 assert.equal(await section.getByText('張淇淋彡',{exact:true}).count(),1);
 assert.equal(await section.locator('a[href="https://web.cec.gov.tw/api/file/5405a8b6-a012-4cc9-8d73-6cd3efbad85d.pdf#page=1"]').count(),1);
 const stats=detail.getByText('1990年新竹市议员五区投票统计及法定名额',{exact:true});
 await stats.click();
 const statPanel=stats.locator('..');
 assert.equal(await statPanel.locator('tbody tr').count(),5);
 assert.match(await statPanel.textContent(),/45,838/);
 assert.match(await statPanel.textContent(),/25,769/);
 const ballot=detail.getByText('1990年新竹市议员逐人票表',{exact:true});await ballot.click();
 const ballotPanel=ballot.locator('..');
 assert.equal(await ballotPanel.locator('tbody tr').count(),49);
 const disputed=ballotPanel.locator('tbody tr').filter({hasText:'郑万信'});
 assert.equal(await disputed.count(),1);
 assert.match(await disputed.textContent(),/2,263/);
 assert.equal(await disputed.locator('td').last().textContent(),'');
 assert.equal(await ballotPanel.locator('tbody tr').filter({hasText:'待核'}).count(),35);
 const incumbentCells=await ballotPanel.locator('tbody tr td:nth-child(7)').allTextContents();assert.equal(incumbentCells.filter(v=>v==='是').length,17);assert.equal(incumbentCells.filter(v=>v==='待核').length,32);assert.equal(incumbentCells.length,49);
 const nominationCells=await ballotPanel.locator('tbody tr td:nth-child(5)').allTextContents();assert.equal(nominationCells.filter(v=>v==='待核').length,26);
});

test('Historical coverage links the early Chiayi council member missing from the current council website',async t=>{
 const page=await pageFor(t,{width:390,height:844},false);
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
 await page.locator('#historyCoverageOpen').click();
 await page.locator('#historyCoverageOffice').selectOption('council');
 await page.locator('#historyCoverageMatrix button[aria-label^="嘉义市 1990 "]').click({timeout:90000});
 const summary=page.locator('#historyCoverageDetail').getByText('查看嘉义市第3届议员原始名册',{exact:true});await summary.click();
 const p=summary.locator('..');assert.equal(await p.locator('tbody tr').count(),22);assert.match(await p.textContent(),/男19、女3/);
 const row=p.getByRole('row',{name:/吕金山/});assert.equal(await row.count(),1);assert.match(await row.textContent(),/吕金山.*男.*9页/);
 assert.equal(await row.locator('a[href$="021z-03-01-0011.jpg"]').count(),1);
});

test('Early legislative map and overview switch together, retaining joint and nonregional seats',async t=>{
 const page=await pageFor(t,{width:1440,height:920},false);
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.routeReady({office:'mayor',year:2022}),{},{timeout:45000});
 await page.locator('#historyOffice').selectOption('legislative');
 await page.waitForFunction(()=>window.History2022View?.routeReady({office:'legislative',year:2024}),{},{timeout:45000});
 await page.locator('#historyYear').selectOption('1989');
 await page.waitForFunction(()=>window.History2022View?.routeReady({office:'legislative',year:1989})&&document.querySelector('#earlyHistoryMap [data-1989-geographic-panel="regional"]'),{},{timeout:45000});
 const earlyCanvas=page.locator('#canvas');
 const modernModes=['history-combined-mode','council-overview-mode','council-seats-mode'];
 assert.equal(await earlyCanvas.evaluate((el,modes)=>modes.some(m=>el.classList.contains(m)),modernModes),false);
 const initialHeight=(await earlyCanvas.boundingBox()).height;
 await earlyCanvas.evaluate((el,modes)=>{el.classList.add(...modes);window.HistoryEarlyWorkspace.refreshAppearance()},modernModes);
 assert.equal(await earlyCanvas.evaluate((el,modes)=>modes.some(m=>el.classList.contains(m)),modernModes),false);
 assert.equal((await earlyCanvas.boundingBox()).height,initialHeight,'Early SVG height must not inherit modern canvas modes');
 assert.match(await page.locator('#mapDataRail .map-rail-scope').textContent(),/1989年.*立法机构民代/);
 assert.match(await page.locator('#legend').textContent(),/1989年立法机构民代/);
 assert.doesNotMatch(await page.locator('#legend').textContent(),/2022|县市长|台湾民众党/);
 assert.match(await page.locator('#historyOverviewCards').textContent(),/302/);
 assert.match(await page.locator('#historyOverviewCards').textContent(),/130/);
 assert.equal(await page.locator('#earlyHistoryMap [data-1989-geographic-panel]').count(),3);
 assert.equal(await page.locator('#earlyHistoryMap [data-1989-geographic-panel="regional"] [data-1989-county="金门县"]').count(),1);
 assert.equal(await page.locator('#earlyHistoryMap [data-1989-geographic-panel="regional"] [data-1989-county="连江县"]').count(),1);
 assert.match(await page.locator('#early1989SpecialNav').textContent(),/职业团体/);
 assert.match(await page.locator('#early1989SpecialNav').textContent(),/侨选/);
 assert.equal(await page.locator('#historyMetric option[value="share"]').count(),0,'Mixed ballot overview has no single quantitative scale');
 await page.locator('#historyElectorate').selectOption('regional');
 await page.waitForFunction(()=>window.HistoryEarlyWorkspace?.route()?.electorate==='regional'&&document.querySelector('#earlyHistoryMap [data-1989-county]')&&!document.querySelector('#earlyHistoryMap [data-1989-geographic-panel]'));
 assert.match(await page.locator('#historyOverviewCards').textContent(),/79/);
 assert.match(await page.locator('#legend').textContent(),/区域/);
 await openHistoryMapSettings(page);
 await page.locator('#historyMetric').selectOption('share');
 await page.waitForFunction(()=>window.HistoryEarlyWorkspace?.route()?.metric==='share'&&document.querySelector('#legend [data-scale]'));
 assert.match(await page.locator('#legend').textContent(),/得票率/);
 assert.match(await page.locator('#legend').textContent(),/100%/);
 await page.locator('#historyMetric').selectOption('votes');
 await page.waitForFunction(()=>window.HistoryEarlyWorkspace?.route()?.metric==='votes'&&document.querySelector('#legend [data-scale]'));
 assert.match(await page.locator('#legend').textContent(),/得票数/);
 assert.doesNotMatch(await page.locator('#legend').textContent(),/100%/);
 await page.locator('#historyYear').selectOption('1992');
 await page.waitForFunction(()=>window.History2022View?.routeReady({office:'legislative',year:1992}),{},{timeout:45000});
 assert.equal(await page.locator('#earlyHistoryMap').count(),0);
 assert.match(await page.locator('#legend').textContent(),/1992/);
});


test('T1994 Taiwan governor has a working township map, local data and merged Tainan town filter',async t=>{
 const page=await pageFor(t,{width:1440,height:920},false);
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.routeReady({office:'mayor',year:2022}),{},{timeout:45000});
 await page.locator('#historyOffice').selectOption('governor');
 await page.waitForFunction(()=>History2022View.routeReady({office:'governor',year:1994}),{},{timeout:45000});
 const levels=await page.locator('#historyScale option').evaluateAll(nodes=>nodes.map(n=>({value:n.value,label:n.textContent})));
 assert.ok(levels.some(x=>x.value==='town'&&x.label.includes('乡镇市区')));
 await page.locator('#historyScale').selectOption('town');
 await page.waitForFunction(()=>History2022View.comparisonRows().length===1675&&History2022View.historicTownFeatures().length===335,{},{timeout:45000});
 assert.equal(await page.locator('#historyBoundaryNote').textContent().then(x=>/336个乡镇市区/.test(x)),true);
 await page.locator('#historyCounty').selectOption({label:'台北县'});
 await page.waitForFunction(()=>History2022View.comparisonRows().length===145,{},{timeout:30000});
 assert.equal(await page.locator('#historyTownFocusBox').isVisible(),true);
 await page.locator('#historyTownFocus').selectOption({label:'八里乡'});
 await page.waitForFunction(()=>History2022View.comparisonRows().length===5,{},{timeout:30000});
 await page.waitForFunction(()=>HistoryWorkspace.overview()?.registeredVoters===13234&&HistoryWorkspace.overview()?.ballotsCast===10108,{},{timeout:30000});
 await page.locator('#historyCounty').selectOption({label:'台南市'});
 await page.waitForFunction(()=>[...document.querySelectorAll('#historyTownFocus option')].some(o=>o.value==='中区、西区（合并）'));
 assert.equal(await page.locator('#historyTownFocus option').filter({hasText:'中区、西区（合并）'}).count(),1);
 await page.locator('#historyTownFocus').selectOption('中区、西区（合并）');
 await page.waitForFunction(()=>History2022View.comparisonRows().length===5,{},{timeout:30000});
 await page.waitForFunction(()=>HistoryWorkspace.overview()?.registeredVoters>0,{},{timeout:30000});
});


test('Historical 1989 county clicks stay in the selected ballot; map titles cannot reset the county',async t=>{
 const page=await pageFor(t,{width:1440,height:920},false);
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.routeReady({office:'mayor',year:2022}),{},{timeout:45000});
 await page.locator('#historyOffice').selectOption('legislative');
 await page.waitForFunction(()=>window.History2022View?.routeReady({office:'legislative',year:2024}),{},{timeout:45000});
 await page.locator('#historyYear').selectOption('1989');
 await page.waitForFunction(()=>window.History2022View?.routeReady({office:'legislative',year:1989})&&document.querySelector('#earlyHistoryMap [data-1989-geographic-panel="mountain"] [data-1989-county="宜兰县"]'),{},{timeout:45000});
 const clickFilledPath=async locator=>{
  // An SVG point can lie inside its geometry but outside the viewport or under
  // another element. Scroll first, then choose a genuinely hit-tested point;
  // still use a real browser mouse click, never dispatch a synthetic click.
  await locator.scrollIntoViewIfNeeded();
  const point=await locator.evaluate(node=>{
   const b=node.getBBox(),matrix=node.getScreenCTM(),points=[];
   if(!matrix)return null;
   for(let iy=1;iy<30;iy++)for(let ix=1;ix<30;ix++){
    const x=b.x+b.width*ix/30,y=b.y+b.height*iy/30,p=new DOMPoint(x,y);
    if(!node.isPointInFill(p))continue;
    const s=p.matrixTransform(matrix),hit=document.elementFromPoint(s.x,s.y);
    if(hit===node||node.contains(hit))points.push({x:s.x,y:s.y,dist:(ix-15)**2+(iy-15)**2});
   }
   points.sort((a,b)=>a.dist-b.dist);
   return points[0]||null;
  });
  assert.ok(point,'The selected county path has a visible, unobstructed clickable point');
  await page.mouse.click(point.x,point.y);
 };
 const mountain=page.locator('#earlyHistoryMap [data-1989-geographic-panel="mountain"] [data-1989-county="宜兰县"]');
 await clickFilledPath(mountain);
 assert.deepEqual(await page.evaluate(()=>{const r=HistoryEarlyWorkspace.route();return{ballot:r.electorate,county:r.county,view:r.view}}),{ballot:'mountain',county:'宜兰县',view:'candidates'});
 assert.equal(await page.locator('#earlyHistoryMap').isVisible(),true);
 assert.equal(await page.locator('#historyCandidatesPanel').isVisible(),true);
 assert.equal(await page.locator('#returnTaiwanMap').isVisible(),true);
 const local=page.locator('#earlyHistoryMap [data-1989-county="宜兰县"]');
 assert.equal(await local.count(),1);
 await clickFilledPath(local);
 assert.deepEqual(await page.evaluate(()=>{const r=HistoryEarlyWorkspace.route();return{ballot:r.electorate,county:r.county,view:r.view}}),{ballot:'mountain',county:'宜兰县',view:'candidates'});
 await page.locator('#historyViewCandidates').click();
 await page.waitForFunction(()=>HistoryEarlyWorkspace.route()?.view==='candidates');
 assert.equal(await page.locator('#historyCandidatesPanel').isVisible(),true,'Repeated candidate tab click must keep the results visible');
 await page.locator('#historyViewOverview').click();
 await page.waitForFunction(()=>HistoryEarlyWorkspace.route()?.view==='overview');
 assert.equal(await page.locator('#earlyHistoryMap').isVisible(),true,'Map stays visible while browsing statistics');
 await page.locator('#returnTaiwanMap').click();
 assert.deepEqual(await page.evaluate(()=>{const r=HistoryEarlyWorkspace.route();return{ballot:r.electorate,county:r.county,view:r.view}}),{ballot:'mountain',county:'',view:'candidates'});
 assert.ok(await page.locator('#earlyHistoryMap [data-1989-county]').count()>=20,'National mountain map is reached only through the explicit return control');
 await page.locator('#returnParentMap').click();
 await page.waitForFunction(()=>HistoryEarlyWorkspace.route()?.electorate==='all');
 assert.equal(await page.locator('#earlyHistoryMap [data-1989-geographic-panel]').count(),3);
 const before=await page.evaluate(()=>HistoryEarlyWorkspace.route());
 await page.locator('#earlyHistoryMap [data-1989-panel-title="mountain"]').dispatchEvent('click');
 assert.deepEqual(await page.evaluate(()=>HistoryEarlyWorkspace.route()),before,'Panel title is descriptive, not a navigation target');
 await page.locator('#early1989SpecialNav button').filter({hasText:'职业团体'}).click();
 assert.equal(await page.evaluate(()=>HistoryEarlyWorkspace.route().electorate),'occupation');
 assert.equal(await page.locator('#returnParentMap').isVisible(),true);
 await page.locator('#returnParentMap').click();
 assert.equal(await page.evaluate(()=>HistoryEarlyWorkspace.route().electorate),'all');
});


test('Early historical province and assembly map geometry, badges and fitted SVG export',async t=>{
 const page=await pageFor(t,{width:1440,height:920},false);
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.routeReady({office:'mayor',year:2022}),null,{timeout:60000});
 const openEarly=async(office,year)=>{
  await page.locator('#historyOffice').selectOption(office);
  await page.waitForFunction(y=>[...document.querySelector('#historyYear').options].some(o=>Number(o.value)===y),year,{timeout:60000});
  await page.locator('#historyYear').selectOption(String(year));
  await page.waitForFunction(({office,year})=>window.HistoryEarlyWorkspace?.ready({office,year})&&document.querySelector('#earlyHistoryMap path[data-map-status]'),{office,year},{timeout:60000});
 };
 await openEarly('provincial-council',1989);
 assert.equal(await page.locator('#earlyHistoryMap path[data-map-status]').count(),21,'Province contains 21 contemporary county/city regions only');
 const counties=await page.locator('#historyCounty option').evaluateAll(a=>a.map(o=>o.value));
 for(const outside of ['台北市','高雄市','金门县','连江县'])assert.ok(!counties.includes(outside),outside+' is outside provincial scope');
 assert.match(await page.locator('#scopeTitle').textContent(),/台湾省/);
 assert.equal(await page.locator('#earlyHistoryMap [data-decoration="scale-bar"]').count(),1);
 await page.locator('#historyCounty').selectOption('台北县');
 await page.waitForFunction(()=>window.HistoryEarlyWorkspace?.route()?.county==='台北县'&&document.querySelector('#earlyHistoryMap [data-early-seat-badges]'));
 assert.equal(await page.locator('#earlyHistoryMap [data-inset]').count(),0,'Local map has no national island frames');
 const verifyBadges=async()=>{
  const result=await page.evaluate(()=>{
   const root=document.querySelector('#earlyHistoryMap'),v=root.viewBox.baseVal,boxes=[...root.querySelectorAll('[data-early-seat-badges] > rect')];
   const names=[...root.querySelectorAll('[data-early-county-label-layer] text')];
   const overlap=(a,b)=>a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1;
   const rects=boxes.map(r=>r.getBoundingClientRect()),labelRects=names.map(r=>r.getBoundingClientRect());
   return {badges:boxes.length,clipped:boxes.filter(r=>{const q=r.getBBox();return q.x<v.x-.001||q.y<v.y-.001||q.x+q.width>v.x+v.width+.001||q.y+q.height>v.y+v.height+.001}).length,
    overlaps:rects.reduce((n,r,i)=>n+rects.slice(0,i).filter(b=>overlap(r,b)).length+labelRects.filter(b=>overlap(r,b)).length,0)};
  });
  assert.ok(result.badges>0,'Local multi-seat map contains party badges');
  assert.equal(result.clipped,0,'All badge frames fit the complete map');
  assert.equal(result.overlaps,0,'Badge frames do not obscure names or other frames');
 };
 await verifyBadges();
 const fitted=await page.locator('#earlyHistoryMap').getAttribute('viewBox');
 await page.locator('#zoomIn').evaluate(n=>n.click());
 const zoomed=await page.locator('#earlyHistoryMap').getAttribute('viewBox');
 assert.notEqual(zoomed,fitted);
 const [file]=await Promise.all([page.waitForEvent('download'),page.locator('#exportSvg').evaluate(n=>n.click())]);
 const svg=await readFile(await file.path(),'utf8');
 const exported=await page.evaluate(({svg,fitted})=>{
  const doc=new DOMParser().parseFromString(svg,'image/svg+xml');
  const map=[...doc.querySelectorAll('svg')].find(n=>n.getAttribute('id')==='earlyHistoryMap')||[...doc.querySelectorAll('svg')].find(n=>n.querySelector('[data-early-seat-badges]')&&n.getAttribute('viewBox')===fitted);
  return {valid:!doc.querySelector('parsererror'),hasFit:!!map&&map.getAttribute('viewBox')===fitted,badges:doc.querySelectorAll('[data-early-seat-badges]').length,scale:doc.querySelectorAll('[data-decoration="scale-bar"]').length,calibrated:[...doc.querySelectorAll('[data-decoration="scale-bar"]')].every(b=>Math.abs(Number(b.dataset.length)-Number(b.dataset.distanceKm)*Number(b.dataset.pixelsPerKm))<1e-7),northFont:doc.querySelector('[data-decoration="north-arrow"] text')?.getAttribute('font-size')};
 },{svg,fitted});
 assert.ok(exported.valid&&exported.hasFit&&exported.badges>0&&exported.scale>0,'SVG uses complete fitted map and includes seats and scale');
 assert.ok(exported.calibrated);assert.equal(exported.northFont,'13');
 assert.equal(await page.locator('#earlyHistoryMap').getAttribute('viewBox'),zoomed,'Export does not change live zoom');
 await openEarly('national-assembly',1991);
 await page.locator('#historyCounty').selectOption('台北市');
 await page.waitForFunction(()=>window.HistoryEarlyWorkspace?.route()?.county==='台北市'&&document.querySelector('#earlyHistoryMap [data-early-seat-badges]'));
 await verifyBadges();
 await openEarly('township',1990);
 await page.locator('#historyCounty').selectOption('苗栗县');
 await page.waitForFunction(()=>window.HistoryEarlyWorkspace?.route()?.county==='苗栗县'&&document.querySelector('#earlyHistoryMap path[data-map-status]'));
 assert.ok(await page.locator('#earlyHistoryMap path[data-map-status]').count()>1);
 assert.equal(await page.locator('#earlyHistoryMap [data-decoration="scale-bar"]').count(),1);
});


test('History special archive failure locks the detached desktop map rail and retries',async t=>{
 const page=await pageFor(t,{width:1760,height:1000});
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022&&document.querySelector('#historyLoadStatus').hidden);
 await page.locator('#mapDataRail').waitFor({state:'visible'});
 await page.route('**/assets/history-provincial-council-1994.json*',route=>route.fulfill({status:503,body:'Unavailable'}),{times:1});
 await page.locator('#historyOffice').selectOption('provincial-council');
 const retry=page.locator('#canvas').getByRole('button',{name:'重试',exact:true});
 await retry.waitFor({state:'visible'});
 assert.match(await page.locator('#historyLoadStatus').textContent(),/读取失败/);
 assert.equal(await page.locator('#mapDataRail').getAttribute('inert'),'');
 assert.equal(await page.locator('#mapDataRail').isVisible(),false);
 assert.equal(await page.locator('#map').getAttribute('inert'),'');
 await retry.click();
 await page.waitForFunction(()=>window.History2022View?.routeReady({office:'provincial-council',year:1994}),{},{timeout:60000});
 assert.equal(await page.locator('#mapDataRail').getAttribute('inert'),null);
 assert.equal(await page.locator('#map').getAttribute('inert'),null);
});


test('History township selection uses one native control without sidebar option finders',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022&&document.querySelector('#historyLoadStatus').hidden);
 await page.locator('#historyCounty').selectOption('新北市');
 await openHistoryMapSettings(page);
 await page.locator('#historyScale').selectOption('town');
 const select=page.locator('#historyTownFocus');
 await select.waitFor({state:'visible'});
 assert.equal(await page.locator('.sidebar [data-find-select]').count(),0);
 await select.selectOption('三重区');
 assert.equal(await select.inputValue(),'三重区');
 await page.selectOption('#historyCounty','台北市');
 assert.equal(await select.inputValue(),'');
 assert.equal(await select.locator('option[value="三重区"]').count(),0);
});

test('Canvas workbench styles are isolated and controls remain reachable at desktop and mobile sizes',async t=>{
 for(const viewport of [{width:1440,height:900},{width:820,height:1180},{width:390,height:844}]){
  const page=await pageFor(t,viewport,false);
  await page.locator('#categoryFuture').click();
  const active=()=>page.evaluate(()=>getComputedStyle(document.body).getPropertyValue('--canvas-ui-refresh').trim());
  assert.equal(await active(),'1');
  const layerName=page.locator('#legislativeLevel .layer-name-long');
  assert.equal(await layerName.locator('br').count(),1,'legislative label has an explicit line break');
  const lines=await layerName.evaluate(el=>{const text=[...el.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE);return text.map(n=>{const range=document.createRange();range.selectNodeContents(n);const rect=range.getBoundingClientRect();return {text:n.textContent,y:rect.y,width:rect.width,available:el.parentElement.clientWidth}})});
  assert.deepEqual(lines.map(l=>l.text),['立法机构','区域民代']);
  assert.ok(lines[1].y>lines[0].y&&lines.every(l=>l.width<=l.available),'both lines fit the button without additional wrapping');
  await page.locator('#countyLevel').click();
  await page.waitForFunction(()=>state.level==='counties'&&document.querySelectorAll('#regions path[data-region]').length===22);
  const map=await page.locator('#canvas').boundingBox();
  assert.ok(map.width>0&&map.width<=viewport.width,'map fits viewport');
  for(const id of ['zoomIn','zoomOut','fit']){
   const control=page.locator('#'+id);
   await control.waitFor({state:'visible'});
   const box=await control.boundingBox();
   assert.ok(box.width>=(viewport.width<=700?44:40),'zoom control target');
   await control.click();
  }
  // The workspace does not select history until its lazy loader completes.
  for(const [id,group] of [['categoryHistory','history'],['categoryAnalysis','analysis']]){
   await page.locator('#'+id).click();
   await page.waitForFunction(({id,group})=>window.SiteWorkspaceCategories?.group()===group&&document.getElementById(id).getAttribute('aria-selected')==='true'&&!document.getElementById(id).hasAttribute('aria-busy'),{id,group},{timeout:60000});
   assert.equal(await active(),'',group+' must not inherit canvas styles');
  }
  await page.locator('#categoryFuture').click();
  await page.waitForFunction(()=>window.SiteWorkspaceCategories?.group()==='future'&&document.getElementById('categoryFuture').getAttribute('aria-selected')==='true');
  assert.equal(await active(),'1','canvas styles restore when returning to editing');
 }
});


test('Mobile canvas legend is readable below the map, with no duplicate or changed export legend',async t=>{
 for(const viewport of [{width:390,height:844},{width:820,height:1180}]){
  const page=await pageFor(t,viewport,false);
  await page.locator('#categoryFuture').click();
  await page.locator('#countyLevel').click();
  await page.waitForFunction(()=>state.level==='counties'&&document.querySelector('#mapWithKey.map-legend-below>#mapDataRail:not([hidden]) #mapRailLegend>#legend'));
  await page.waitForFunction(()=>{const text=document.querySelector('#mapRailLegend #legend text');return text&&Number(text.getAttribute('font-size'))>=16&&text.getScreenCTM()?.a*Number(text.getAttribute('font-size'))>=14});
  const result=await page.evaluate(()=>{
   const legend=document.getElementById('legend'),rail=document.getElementById('mapDataRail'),canvas=document.getElementById('canvas'),text=legend.querySelector('text'),box=rail.getBoundingClientRect(),map=canvas.getBoundingClientRect();
   // Capture screen geometry before export: preparedExportSvg rebuilds the legend
   // and strips its DOM id from the cloned export group.
   const screen={count:document.querySelectorAll('#legend').length,font:Number(text.getAttribute('font-size'))*text.getScreenCTM().a,below:box.top>=map.bottom-1,insideViewport:box.right<=innerWidth+1};
   const exportDoc=new DOMParser().parseFromString(preparedExportSvg(),'image/svg+xml');
   return {...screen,exportLegend:!!exportDoc.querySelector('[data-export-map-legend="true"]'),exportDock:!!exportDoc.querySelector('#mapDataRail')};
  });
  assert.equal(result.count,1);assert.ok(result.font>=14&&result.below&&result.insideViewport);assert.ok(result.exportLegend&&!result.exportDock);
  await page.evaluate(()=>{state.legend.show=false;renderLegend()});
  await page.waitForFunction(()=>document.getElementById('mapDataRail').hidden);
  await page.evaluate(()=>{state.legend.show=true;renderLegend()});
  await page.waitForFunction(()=>document.querySelector('#mapRailLegend>#legend')&&!document.getElementById('mapDataRail').hidden);
  await openHistory2022Fixture(page);
  await page.waitForFunction(()=>window.SiteWorkspaceCategories?.group()==='history'&&document.querySelector('#mapWithKey.map-legend-below>#mapDataRail:not([hidden]) #mapRailLegend>#legend'),null,{timeout:60000});
  assert.equal(await page.locator('#legend').count(),1);
 }
});

test('Export historical multi-ballot maps place the complete legend at the lower right without a blank footer',{timeout:90000},async t=>{
 const page=await pageFor(t,{width:1440,height:900},false);await page.goto(base+'#/history/council/2026');
 await page.waitForFunction(()=>window.History2022View?.routeReady({office:'council',year:2026})&&document.querySelector('#legend [data-seat-dot]'));
 const stats=await page.evaluate(()=>{
  const previous=state.exportSettings.winnerTable;state.exportSettings.winnerTable=false;let source;try{source=preparedExportSvg()}finally{state.exportSettings.winnerTable=previous}const doc=new DOMParser().parseFromString(source,'image/svg+xml'),root=doc.documentElement,map=doc.querySelector('svg[x][y][viewBox]'),legend=doc.querySelector('[data-export-map-legend]'),rail=doc.querySelector('[data-export-legend-side]');
  const num=(el,key)=>Number(el?.getAttribute(key)),tr=rail?.getAttribute('transform')?.match(/^translate\(([-+.\deE]+),([-+.\deE]+)\) scale\(([-+.\deE]+)\)$/),r=legend?.querySelector('rect'),lx=Number(tr?.[1])+num(r,'x')*Number(tr?.[3]),ly=Number(tr?.[2])+num(r,'y')*Number(tr?.[3]);
  return {width:num(root,'width'),height:num(root,'height'),mapX:num(map,'x'),mapY:num(map,'y'),mapW:num(map,'width'),mapH:num(map,'height'),lx,ly,legendRight:lx+num(r,'width')*Number(tr?.[3]),legendBottom:ly+num(r,'height')*Number(tr?.[3]),legendCount:doc.querySelectorAll('[data-export-map-legend]').length,dots:legend?.querySelectorAll('[data-seat-dot]').length,rows:legend?.querySelectorAll('[data-seat-legend-row]').length,panels:map?.querySelectorAll('[data-electorate-labels]').length,scale:!!map?.querySelector('[data-decoration="scale-bar"]'),north:!!map?.querySelector('[data-decoration="north-arrow"]')};
 });
 assert.equal(stats.legendCount,1);assert.equal(stats.dots,919);assert.ok(stats.rows>=10&&stats.panels===3&&stats.scale&&stats.north);
 assert.ok(stats.lx>=stats.mapX+stats.mapW+12&&stats.ly>=stats.mapY+8,'Legend remains outside and below the upper map edge');
 assert.ok(Math.abs(stats.legendBottom-(stats.mapY+stats.mapH))<=1,'Legend aligns with the bottom of the map section');
 assert.ok(stats.legendRight<stats.width&&stats.legendBottom<stats.height,'Full legend fits the output');
 assert.ok(stats.height-Math.max(stats.mapY+stats.mapH,stats.legendBottom)<90,'No oversized blank footer');
 assert.ok(stats.width/stats.height>1.15,'Combined map uses compact landscape composition');
});
test('Mobile historical seat legend stays complete outside the map camera and avoids hint overlap',async t=>{
 for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
  const page=await pageFor(t,viewport,false);
  await page.goto(base+'#/history/council/2026');
  await page.waitForFunction(()=>window.History2022View?.routeReady({office:'council',year:2026})&&document.querySelector('#mapRailLegend>#legend [data-compact-seat-chart]'),null,{timeout:90000});
  const check=()=>page.evaluate(()=>{
   const legend=document.getElementById('legend'),chart=legend.querySelector('[data-compact-seat-chart]'),card=legend.firstElementChild.getBoundingClientRect(),hint=document.querySelector('#canvas .canvas-bottom').getBoundingClientRect(),map=document.querySelector('#canvas').getBoundingClientRect(),rows=[...legend.querySelectorAll('[data-seat-legend-row]')];
   const names=['中国国民党','民主进步党','台湾民众党'];
   return {total:Number(chart.getAttribute('data-seat-total')),dots:chart.querySelectorAll('[data-seat-dot]').length,parties:chart.querySelectorAll('[data-seat-party]').length,rows:rows.length,labels:names.map(name=>{const row=rows.find(x=>x.getAttribute('data-history-party-filter')===name),label=row?.querySelector('[data-history-legend-candidate]');return {name,text:label?.textContent,lines:label?.querySelectorAll('tspan').length}}),below:card.top>=map.bottom-1,noOverlap:hint.bottom<=card.top||hint.right<=card.left||hint.left>=card.right,allInside:rows.every(r=>{const b=r.getBoundingClientRect();return b.bottom<=card.bottom+1&&b.right<=card.right+1&&b.left>=card.left-1}),within:card.left>=0&&card.right<=innerWidth+1,unique:document.querySelectorAll('#legend').length,view:document.querySelector('#map').getAttribute('viewBox')};
  });
  const first=await check();assert.equal(first.total,919);assert.equal(first.dots,919);assert.equal(first.rows,first.parties);assert.ok(first.below&&first.noOverlap&&first.allInside&&first.within);assert.equal(first.unique,1);
  const absent=page.locator('#legend [data-map-status-legend="no-election"]');assert.equal(await absent.count(),1);assert.match(await absent.textContent(),/无该类型选举/);
  assert.equal(await page.locator('#legend [data-map-status-legend="no-category"]').count(),0);
  assert.ok(await page.locator('#regions [data-map-status="no-election"][fill="#ffffff"]').count()>0);
  for(const label of first.labels){assert.equal(label.text,label.name);assert.equal(label.lines,1);}
  await page.locator('#zoomIn').click();await page.waitForFunction(previous=>document.querySelector('#map').getAttribute('viewBox')!==previous,first.view);const zoomed=await check();assert.notEqual(zoomed.view,first.view);assert.ok(zoomed.below&&zoomed.noOverlap&&zoomed.allInside);assert.equal(zoomed.rows,first.rows);
  await page.locator('#fit').click();
  const exported=await page.evaluate(()=>{const doc=new DOMParser().parseFromString(preparedExportSvg(),'image/svg+xml'),g=doc.querySelector('[data-export-map-legend]');return {dots:g?.querySelectorAll('[data-seat-dot]').length,rows:g?.querySelectorAll('[data-seat-legend-row]').length,rail:!!doc.querySelector('#mapDataRail')};});
  assert.deepEqual(exported,{dots:919,rows:first.rows,rail:false});
 }
});

test('Mobile county canvas separates return navigation and zoom from the map drawing',async t=>{
 for(const scenario of [
  {viewport:{width:320,height:844},layer:'county',county:'金门县',level:'counties'},
  {viewport:{width:390,height:844},layer:'town',county:'高雄市',level:'towns'},
  {viewport:{width:480,height:844},layer:'town',county:'台东县',level:'towns'}
 ]){
  const page=await pageFor(t,scenario.viewport,false);
  await page.locator('#categoryFuture').click();
  await page.locator('#'+scenario.layer+'Level').click();
  await page.locator('#county').selectOption(scenario.county);
  await page.waitForFunction(({county,level})=>state.county===county&&state.level===level&&document.querySelector('#canvas.county-mode')&&document.querySelector('#regions path[data-region]'),scenario);
  const layout=await page.evaluate(()=>{
   const rect=selector=>document.querySelector(selector).getBoundingClientRect(),c=rect('#canvas'),z=rect('#canvas .zoom-controls'),n=rect('#mapReturnNavigation'),m=rect('#map');
   const buttons=[...document.querySelectorAll('#mapReturnNavigation button:not([hidden])')].map(b=>b.getBoundingClientRect());
   return {zoomBottom:z.bottom,navTop:n.top,navBottom:n.bottom,mapTop:m.top,mapBottom:m.bottom,canvasBottom:c.bottom,height:c.height,mapHeight:m.height,targets:buttons.map(b=>b.height),inside:buttons.every(b=>b.left>=c.left&&b.right<=c.right),position:getComputedStyle(document.querySelector('#mapReturnNavigation')).position,regions:document.querySelectorAll('#regions path[data-region]').length};
  });
  assert.equal(layout.position,'relative');
  assert.ok(layout.zoomBottom<=layout.navTop+1&&layout.navBottom<=layout.mapTop+1,'controls do not cover the drawing');
  assert.ok(layout.mapBottom<=layout.canvasBottom-26&&layout.mapHeight>200&&layout.regions>0);
  assert.ok(layout.targets.length&&layout.targets.every(h=>h>=44)&&layout.inside,'reachable touch targets');
  assert.ok(layout.height>=450&&layout.height<=590,'compact portrait canvas');
  const fills=await page.evaluate(()=>JSON.stringify(state.fills));
  await page.locator('#zoomIn').click();await page.locator('#fit').click();
  await page.locator('#returnTaiwanMap').click();
  await page.waitForFunction(()=>state.county==='');
  assert.equal(await page.evaluate(()=>JSON.stringify(state.fills)),fills);
  assert.equal(await page.locator('#mapReturnNavigation').evaluate(e=>getComputedStyle(e).position),'absolute','nationwide layout unchanged');
 }
});


test('Local party legends retain historical winners, use familiar aliases and leave measured text gaps',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);await page.locator('#historyOffice').selectOption('council');
 await page.waitForFunction(()=>History2022View.office()==='council');
 await page.locator('#historyElectorate').selectOption('all');
 await page.locator('#historyCounty').selectOption('台北市');
 await page.locator('#categoryAnalysis').click();
 const seats=page.locator('#trendCharts svg[aria-label*="政党当选席次趋势"]');
 const votes=page.locator('#trendCharts svg[aria-label*="候选人票得票率趋势"]');
 await seats.waitFor({timeout:120000});await votes.waitFor({timeout:120000});
 const names=async graph=>(await graph.locator('[data-trend-legend]').evaluateAll(ns=>ns.map(n=>n.dataset.trendLegend))).map(p=>p.replace(/[“”]/g,''));
 const seatNames=await names(seats),voteNames=await names(votes);
 assert.ok(seatNames.includes('社会民主党'));assert.ok(seatNames.includes('时代力量'));
 assert.ok(!seatNames.includes('其他政党'));assert.ok(voteNames.includes('社会民主党'));assert.ok(voteNames.includes('时代力量'));assert.ok(voteNames.includes('其他政党'));
 assert.equal(voteNames.filter(p=>/台联|台湾团结/.test(p)).length,1);
 async function assertGaps(graph){
  const layout=await graph.evaluate(g=>({width:g.viewBox.baseVal.width,items:[...g.querySelectorAll('[data-trend-legend]')].map(entry=>{const text=entry.querySelector('[data-trend-legend-label]'),b=text.getBBox(),start=entry.querySelector('[data-trend-checkbox-box]')||entry.querySelector('rect');return {name:text.textContent,x:Number(start.getAttribute('x')),y:Number(text.getAttribute('y')),right:b.x+b.width}})}));
  for(let i=0;i<layout.items.length;i++){
   const item=layout.items[i];assert.ok(item.right<=layout.width-19,JSON.stringify(item));
   const next=layout.items[i+1];if(next&&next.y===item.y)assert.ok(next.x-item.right>=19,JSON.stringify([item,next]));
  }
 }
 await assertGaps(seats);await assertGaps(votes);
 await seats.screenshot({path:'artifacts/browser-regression/local-taipei-seats.png'});
 await votes.screenshot({path:'artifacts/browser-regression/local-taipei-votes.png'});
 const toggle=votes.getByRole('checkbox',{name:'显示 社会民主党 曲线',exact:true});await toggle.click();assert.equal(await toggle.getAttribute('aria-checked'),'false');await toggle.click();
 const download=page.waitForEvent('download');await votes.locator('..').locator('.chart-download summary').click();await votes.locator('..').getByRole('button',{name:'SVG',exact:true}).click();
 const exported=await readFile(await (await download).path(),'utf8');assert.match(exported,/社会民主党/);assert.match(exported,/台湾团结联盟/);
 await page.evaluate(()=>HistoryTrendsUI.restoreRouteYears('2022'));
 await page.waitForFunction(()=>document.querySelector('#trendStatus')?.textContent.includes('1 届适用'));
 assert.ok((await names(votes)).includes('时代力量'),'A historical winner stays separate after its winning year is unchecked');
 assert.ok(!(await names(seats)).includes('时代力量'),'A zero-seat series does not add a seat legend');
 await assertGaps(votes);
 await page.setViewportSize({width:390,height:844});await assertGaps(votes);
 await page.locator('#trendSelectAll').click();
 await page.waitForFunction(()=>document.querySelector('#trendStatus')?.textContent.includes('届适用')&&document.querySelectorAll('#trendCharts svg[aria-label*="政党当选席次趋势"] [data-trend-total]').length>1);
 if(await page.locator('#compactScope[aria-expanded=false]').isVisible())await page.locator('#compactScope').click();
 await page.locator('#historyCounty').selectOption('高雄市');
 await page.waitForFunction(()=>document.querySelectorAll('#trendCharts .trend-scope-card').length>=6);
 for(const graph of await page.locator('#trendCharts .trend-scope-card svg[aria-label*="趋势"]').all())await assertGaps(graph);
 await page.setViewportSize({width:1440,height:950});
 await page.locator('#historyOffice').selectOption('legislative');
 await page.waitForFunction(()=>History2022View.office()==='legislative');
 await page.locator('#historyElectorate').selectOption('party');await page.locator('#historyCounty').selectOption('台北市');
 const list=page.locator('#trendCharts svg[aria-label*="旧制席次计算票得票率趋势"]');await list.waitFor({timeout:120000});
 const listNames=await names(list);assert.ok(listNames.includes('台湾民众党'));assert.ok(listNames.includes('其他政党'));assert.ok(!listNames.includes('台湾基进'),'County list votes cannot inherit nationally elected seats or a fixed party list');
 await assertGaps(list);
});


test('Vote-share legends include parties reaching five percent without elected seats and retain historical peaks',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);await page.locator('#historyScale').selectOption('town');
 await page.locator('#historyCounty').selectOption('台北市');await page.locator('#categoryAnalysis').click();
 const chart=page.locator('#trendCharts svg[aria-label*="候选人票得票率趋势"]');await chart.waitFor({timeout:120000});
 const names=()=>chart.locator('[data-trend-legend-label]').allTextContents();
 assert.ok((await names()).includes('新党'),'1994 New Party mayor vote exceeded 5 percent without winning');
 const newParty=chart.locator('[data-trend-series="新党"]');
 assert.ok(Number(await newParty.locator('circle[data-trend-year="1994"]').getAttribute('data-trend-value'))>30);
 await chart.screenshot({path:'artifacts/browser-regression/taipei-mayor-share-threshold.png'});
 await page.evaluate(()=>HistoryTrendsUI.restoreRouteYears('1998'));
 await page.waitForFunction(()=>document.querySelector('#trendStatus')?.textContent.startsWith('1 届'));
 assert.ok((await names()).includes('新党'));
 assert.ok(Number(await newParty.locator('circle').getAttribute('data-trend-value'))>1);
 const table=page.locator('#trendCharts .history-table-wrap').filter({hasText:'候选人票得票率逐届明细'});
 assert.match(await table.locator('thead').textContent(),/新党/);
 const download=page.waitForEvent('download');await chart.locator('..').locator('.chart-download summary').click();await chart.locator('..').getByRole('button',{name:'SVG',exact:true}).click();
 assert.match(await readFile(await (await download).path(),'utf8'),/新党/);
});


test('Candidate hover cards use formal ballot affiliation and preserve independent totals',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await openHistory2022Fixture(page);await page.locator('#historyScale').selectOption('town');await page.locator('#historyCounty').selectOption('台北市');await page.locator('#categoryAnalysis').click();
 const chart=page.locator('#trendCharts svg[aria-label*="候选人票得票率趋势"]');await chart.waitFor({timeout:120000});
 const point=chart.locator('[data-trend-series="无党籍"] circle[data-trend-year="2022"]');await point.scrollIntoViewIfNeeded();await point.hover();
 const tip=page.locator('#historyTrendTooltip');await tip.waitFor({state:'visible'});
 assert.equal(await point.locator('title').count(),0,'No duplicate native tooltip');
 assert.match(await tip.textContent(),/无党籍合计/);assert.equal(await tip.locator('[data-candidate-name]').count(),6);
 const huang=tip.locator('[data-candidate-name="黄珊珊"]');assert.match(await huang.textContent(),/无党籍/);assert.doesNotMatch(await huang.textContent(),/当时党籍/);assert.equal(await tip.locator('.trend-tooltip-rank').count(),0);assert.match(await huang.textContent(),/342,141 票/);
 const expected=await page.evaluate(()=>predictionParty('无党籍').color.toLowerCase());
 assert.equal(await huang.evaluate(n=>n.style.getPropertyValue('--candidate-color').toLowerCase()),expected);
 assert.ok((await tip.locator('[data-candidate-name]').evaluateAll(ns=>ns.slice(1).map(n=>n.style.getPropertyValue('--candidate-color')))).every(c=>c==='#000000'));
 await tip.hover();await page.waitForTimeout(250);assert.ok(await tip.isVisible());
 const bounds=await tip.boundingBox();assert.ok(bounds.x>=12&&bounds.y>=12&&bounds.x+bounds.width<=1440-11&&bounds.y+bounds.height<=950-11);
 await tip.screenshot({path:'artifacts/browser-regression/candidate-card-taipei-2022.png'});
 await page.keyboard.press('Escape');await tip.waitFor({state:'hidden'});
 await point.focus();await tip.waitFor({state:'visible'});await page.keyboard.press('Escape');await tip.waitFor({state:'hidden'});
 await point.click();await tip.waitFor({state:'visible'});assert.equal(await point.getAttribute('aria-describedby'),'historyTrendTooltip');await page.mouse.wheel(0,30);await page.waitForTimeout(250);assert.ok(await tip.isVisible(),'Pinned card survives readout layout changes and small scrolls');await tip.getByRole('button',{name:'关闭候选人明细'}).click();await tip.waitFor({state:'hidden'});
 await page.setViewportSize({width:390,height:844});await point.evaluate(n=>n.scrollIntoView({block:'center',inline:'center'}));await point.click();await tip.waitFor({state:'visible'});
 const mobile=await tip.boundingBox();assert.ok(mobile.x>=11&&mobile.x+mobile.width<=379&&mobile.y>=11&&mobile.y+mobile.height<=833);
 await page.screenshot({path:'artifacts/browser-regression/candidate-card-mobile.png'});
 await tip.getByRole('button',{name:'关闭候选人明细'}).click();
 const download=page.waitForEvent('download');await chart.locator('..').locator('.chart-download summary').click();await chart.locator('..').getByRole('button',{name:'SVG',exact:true}).click();const svg=await readFile(await (await download).path(),'utf8');assert.doesNotMatch(svg,/historyTrendTooltip|trend-tooltip-candidate/);
 assert.ok(await chart.locator('[data-trend-series="无党籍"]').count());
});

test('Village canvas uses current geometry and retains independent fills',async t=>{
 const page=await pageFor(t);await page.locator('#categoryFuture').click();
 await page.locator('#county').selectOption('台北市');
 await page.locator('#villageLevel').click();
 await page.waitForFunction(()=>data.currentVillageMetadata?.date==='2026-11-26'&&document.querySelectorAll('#regions path[data-region]').length>100,{},{timeout:90000});
 assert.equal(await page.locator('#villageLevel').getAttribute('aria-pressed'),'true');
 const town=await page.locator('#villageTown option').nth(1).getAttribute('value');
 await page.locator('#villageTown').selectOption(town);
 const first=page.locator('#regions path[data-region]').first();
 const id=await first.getAttribute('data-region');assert.match(id,/^\d{11}$/);
 await first.dispatchEvent('click');
 const color=await page.evaluate(id=>state.fills.villages[id],id);assert.ok(color);
 await page.locator('#townLevel').click();await page.locator('#villageLevel').click();
 await page.locator('#villageTown').selectOption(town);
 assert.equal(await page.evaluate(id=>state.fills.villages[id],id),color);
 assert.equal(await page.locator('#regions path[data-region="'+id+'"]').count(),1);
 assert.match(await page.locator('#mapVersionNote').textContent(),/2026-11-26/);
});

test('Village canvas mobile layout, undo and SVG export use the selected township',async t=>{
 const page=await pageFor(t,{width:390,height:844},false);
 await page.locator('#categoryFuture').click();
 await page.locator('#county').selectOption('台北市');
 await page.locator('#villageLevel').click();
 await page.waitForFunction(()=>data.currentVillageMetadata?.date==='2026-11-26'&&document.querySelectorAll('#regions path[data-region]').length>100,{},{timeout:90000});
 const town=await page.locator('#villageTown option').nth(1).getAttribute('value');
 await page.locator('#villageTown').selectOption(town);
 const first=page.locator('#regions path[data-region]').first(),id=await first.getAttribute('data-region');
 const before=await page.evaluate(id=>state.fills.villages[id]??null,id);
 await first.dispatchEvent('click');
 assert.notEqual(await page.evaluate(id=>state.fills.villages[id]??null,id),before);
 await page.locator('#undo').click();
 assert.equal(await page.evaluate(id=>state.fills.villages[id]??null,id),before);
 await first.dispatchEvent('click');
 const expected=await first.getAttribute('fill');
 const svg=await exportSvg(page);
 assert.ok(svg.includes('data-region="'+id+'"'),'Export must include the painted village');
 assert.ok(svg.includes(expected),'Export must include the paint color');
 assert.match(svg,/data-shared-boundary="villages"/);
 const counts=await page.evaluate(()=>({rendered:document.querySelectorAll('#regions path[data-region]').length,expected:data.villages.filter(f=>f.townId===state.villageTown).length}));
 assert.equal(counts.rendered,counts.expected);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true,'No horizontal page overflow');
});

test('Village canvas label hierarchy matches geographic scope',{timeout:180000},async t=>{
 const page=await pageFor(t,{width:1440,height:950},false);
 await page.locator('#categoryFuture').click();await page.locator('#county').selectOption('');await page.locator('#villageLevel').click();
 await page.waitForFunction(()=>data.currentVillageMetadata?.count===7780&&document.querySelectorAll('#regions path[data-region]').length===7780,{},{timeout:90000});
 async function check(level,min,exportCheck=false){
  const r=await page.evaluate(level=>{
   const features=level==='county'?data.counties:level==='town'?data.towns.filter(f=>f.county===state.county):data.villages.filter(f=>f.townId===state.villageTown);
   const ids=new Set(features.map(f=>String(f.id))),labels=[...document.querySelectorAll('#labels text[data-label]')];
   return {count:labels.length,wrong:labels.filter(el=>!ids.has(el.dataset.label)).map(el=>el.textContent),numeric:labels.filter(el=>el.hasAttribute('data-number-key')).length,leaders:document.querySelectorAll('#labels [data-label-leader]').length,ids:[...ids],pointer:labels.map(el=>el.style.pointerEvents)};
  },level);
  assert.ok(r.count>=min,level+' labels: '+r.count);assert.deepEqual(r.wrong,[]);assert.ok(r.pointer.every(x=>x==='auto'));
  const index=await page.evaluate(()=>[...document.querySelectorAll('#labels [data-number-key]')].map(el=>({id:el.dataset.label,number:el.dataset.numberKey,match:[...document.querySelectorAll('#mapNumberKeyRows tr')].some(row=>row.dataset.region===el.dataset.label&&row.querySelector('th').textContent===el.dataset.numberKey)})));assert.ok(index.every(q=>q.match));assert.equal(index.length,r.numeric);assert.equal(new Set(index.map(q=>q.number)).size,index.length);
  if(exportCheck){const svg=await exportSvg(page),ids=[...svg.matchAll(/<text\b[^>]*\bdata-label="([^"]+)"/g)].map(m=>m[1]);assert.ok(ids.length>=min);assert.ok(ids.every(id=>r.ids.includes(id)));}
 }
 await check('county',18);
 const initial=await page.evaluate(()=>JSON.stringify(state.fills.villages));const taipeiId=await page.evaluate(()=>data.villages.find(f=>f.county==='台北市').id);
 await page.locator('#regions path[data-region="'+taipeiId+'"]').dispatchEvent('click');assert.equal(await page.evaluate(()=>state.county),'台北市');assert.equal(await page.evaluate(()=>JSON.stringify(state.fills.villages)),initial);await page.waitForFunction(()=>state.county==='台北市'&&document.querySelectorAll('#regions path[data-region]').length<1000&&document.querySelectorAll('#regions path[data-region]').length>100);
 await check('town',9,true);
 const town=await page.evaluate(()=>data.towns.filter(f=>f.county==='台北市').sort((a,b)=>data.villages.filter(v=>v.townId===b.id).length-data.villages.filter(v=>v.townId===a.id).length)[0].id);
 const target=await page.evaluate(town=>data.villages.find(f=>f.townId===town).id,town);await page.locator('#regions path[data-region="'+target+'"]').dispatchEvent('click');assert.equal(await page.evaluate(()=>state.villageTown),town);assert.equal(await page.evaluate(()=>JSON.stringify(state.fills.villages)),initial);
 await page.waitForFunction(()=>state.villageTown&&document.querySelectorAll('#regions path[data-region]').length===data.villages.filter(f=>f.townId===state.villageTown).length);
 await check('village',1,true);
 const labelsBefore=await page.locator('#labels [data-number-key]').evaluateAll(nodes=>nodes.map(n=>[n.dataset.label,n.dataset.numberKey]));await page.locator('#zoomIn').click();await page.waitForTimeout(250);assert.deepEqual(await page.locator('#labels [data-number-key]').evaluateAll(nodes=>nodes.map(n=>[n.dataset.label,n.dataset.numberKey])),labelsBefore);await page.locator('#fit').click();
 const locatable=await page.evaluate(()=>{const ids=new Set([...document.querySelectorAll('#labels text[data-label]')].map(n=>n.dataset.label).concat([...document.querySelectorAll('#mapNumberKeyRows tr[data-region]')].map(n=>n.dataset.region)));return [...document.querySelectorAll('#regions path[data-region]')].every(n=>ids.has(n.dataset.region));});
 assert.ok(locatable,'Every actual village must be locatable by map label or index');
 const numbered=page.locator('#mapNumberKeyRows tr:not([data-unplaced-label])').first(),unplaced=page.locator('#mapNumberKeyRows tr[data-unplaced-label]').first(),index=await numbered.count()?numbered:unplaced;
 if(await index.count()){const id=await index.getAttribute('data-region');await index.locator('button').click();assert.ok(await page.evaluate(id=>state.fills.villages[id],id),'Index selects exact village');}
 else{const label=page.locator('#labels text[data-label]').first(),id=await label.getAttribute('data-label');await label.dispatchEvent('click');assert.ok(await page.evaluate(id=>state.fills.villages[id],id),'Full name selects exact village when all names fit');}
 await page.locator('#undo').click();assert.equal(await page.evaluate(()=>JSON.stringify(state.fills.villages)),initial);
 await page.locator('#villageTown').selectOption('');await check('town',9);
 await page.locator('#county').selectOption('');await page.waitForFunction(()=>document.querySelectorAll('#regions path[data-region]').length===7780,{},{timeout:90000});await check('county',18);
});

test('Canvas links direct village and town picks to parent scope, route and back navigation',{timeout:90000},async t=>{
 const p=await pageFor(t,{width:1440,height:940},false);
 await p.click('#categoryFuture');await p.click('#villageLevel');
 await p.waitForFunction(()=>document.querySelector('#canvasVillage').options.length>7000);
 const target=await p.evaluate(()=>data.villages.find(f=>f.county==='台北市'&&f.town==='信义区'));
 await p.selectOption('#canvasVillage',target.id);
 const check=async(county,town,village)=>assert.deepEqual(await p.evaluate(()=>['county','villageTown','canvasVillage'].map(id=>document.getElementById(id).value)),[county,town,village]);
 await check(target.county,target.townId,target.id);
 await p.waitForFunction(id=>location.hash.includes('villageUnit='+id),target.id);
 await p.reload();await p.waitForFunction(()=>document.querySelector('#canvasVillage').options.length>1);
 await check(target.county,target.townId,target.id);
 assert.equal(await p.locator('#regions [data-region]').count(),1);
 assert.ok((await p.locator('#scopeTitle').textContent()).includes(target.name));
 await p.click('#returnParentMap');await check(target.county,target.townId,'');
 await p.click('#returnTaiwanMap');await check('','','');
 await p.click('#townLevel');assert.equal(await p.locator('#canvasVillage').isVisible(),false);
 await p.selectOption('#villageTown',target.townId);
 await check(target.county,target.townId,'');
 assert.equal(await p.locator('#regions [data-region]').count(),1);
 await p.click('#returnParentMap');await check(target.county,'','');
 await p.click('#returnParentMap');await check('','','');
});


test('Mobile nationwide historical combined map uses width-limited canvas without shrinking panels',{timeout:180000},async t=>{
 for(const width of [320,390,480]){
  const page=await pageFor(t,{width,height:844},false);
  await page.goto(base+'#/history/council/2026');
  await page.waitForFunction(()=>window.History2022View?.routeReady({office:'council',year:2026})&&document.querySelector('#mapWithKey.map-legend-below #canvas.history-combined-mode.nationwide-mode')&&document.querySelector('#mapRailLegend>#legend [data-compact-seat-chart]'),null,{timeout:90000});
  await page.locator('#fit').click();
  const first=await page.evaluate(()=>{
   const c=document.getElementById('canvas'),m=document.getElementById('map'),rail=document.getElementById('mapDataRail'),bounds=c.getBoundingClientRect(),r=m.getBoundingClientRect(),vb=m.viewBox.baseVal;
   return {height:bounds.height,scale:m.getScreenCTM().a,widthScale:r.width/vb.width,view:m.getAttribute('viewBox'),below:rail.getBoundingClientRect().top>=bounds.bottom-1,panels:document.querySelectorAll('#regions>g[data-electorate]').length,paths:document.querySelectorAll('#regions path[data-region]').length,legend:document.querySelectorAll('#mapRailLegend [data-seat-dot]').length};
  });
  assert.ok(first.height>=400&&first.height<=530,'portrait combined map height');
  assert.ok(first.scale>=first.widthScale*.98,'fit must remain width-limited');assert.ok(first.below&&first.panels>=3&&first.paths>0);assert.equal(first.legend,919);
  await page.locator('#zoomIn').click();await page.waitForFunction(v=>document.querySelector('#map').getAttribute('viewBox')!==v,first.view);
  await page.locator('#fit').click();await page.waitForFunction(v=>document.querySelector('#map').getAttribute('viewBox')===v,first.view);
  assert.equal(await page.locator('#mapRailLegend [data-seat-dot]').count(),919);
 }
});


test('Option finder matches separate keywords and disambiguates identical option names',async t=>{
 for(const width of [320,390,1440]){
  const context=await browser.newContext({viewport:{width,height:844}});t.after(()=>context.close());
  const page=await context.newPage();
  await page.setContent('<label for="compareCounty">地图范围</label><select id="compareCounty"><option>全部地区</option><optgroup label="台北市"><option value="a">大安区</option><option>中山区</option></optgroup><optgroup label="台中市"><option value="b">大安区</option><option>西区</option></optgroup><optgroup disabled label="台北市"><option>大安区</option></optgroup>'+Array.from({length:20},(_,i)=>'<option>其他地区'+i+'</option>').join('')+'</select><label for="partyArchiveCounty">政党档案范围</label><select id="partyArchiveCounty">'+Array.from({length:20},(_,i)=>'<option>地区'+i+'</option>').join('')+'</select>');
  await page.evaluate(()=>{window.changes=0;document.getElementById('compareCounty').addEventListener('change',()=>window.changes++)});
  await page.addScriptTag({content:await readFile(new URL('../option-finder.js',import.meta.url),'utf8')});
  const trigger=page.locator('[data-find-select="compareCounty"]'),q=page.locator('#optionFinderQuery'),results=page.locator('#optionFinderResults button');
  assert.equal(await page.locator('[data-find-select="partyArchiveCounty"]').count(),0,'Party archive must not have redundant option finder');
  await trigger.click();await q.fill('臺北 大安');assert.equal(await results.count(),1);assert.match(await results.first().textContent(),/台北市/);
  await q.press('Enter');assert.equal(await page.locator('#compareCounty').inputValue(),'a');assert.equal(await page.evaluate(()=>window.changes),1);
  await trigger.click();await q.fill('大安 臺中');assert.equal(await results.count(),1);await q.press('Enter');assert.equal(await page.locator('#compareCounty').inputValue(),'b');
  await trigger.click();await q.fill('大安');assert.equal(await results.count(),2);await q.press('Enter');assert.equal(await page.locator('#optionFinderDialog').evaluate(e=>e.open),true);await q.press('Escape');await page.locator('#optionFinderDialog').waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>window.changes),2);
 }
});

test('Workspace module logos load above the labels on desktop and mobile',async t=>{
 for(const viewport of [{width:1440,height:950},{width:390,height:844}]){
  const page=await pageFor(t,viewport,false);
  const tabs=page.locator('.workspace-categories button');
  assert.equal(await tabs.count(),3);
  assert.deepEqual(await tabs.evaluateAll(nodes=>nodes.map(node=>node.childNodes[0].textContent.trim())),['岛屿图鉴','岛屿色谱','岛屿画布']);
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('.workspace-tab-logo')).length===3&&Array.from(document.querySelectorAll('.workspace-tab-logo')).every(img=>img.complete&&img.naturalWidth===80));
  for(const tab of await tabs.all()){
   const logo=await tab.locator('.workspace-tab-logo').boundingBox(),hint=await tab.locator('.workspace-tab-hint').boundingBox();
   assert.ok(logo&&hint&&logo.y+logo.height<hint.y,'Logo must appear above the label and hint');
  }
 }
});


test('Homepage opens the 2026 county mayor winner map on desktop and mobile and supports candidate navigation',async t=>{
 for(const viewport of [{width:1440,height:950},{width:390,height:844}]){
  const context=await browser.newContext({viewport});t.after(()=>context.close());
  await context.route('https://static.cloudflareinsights.com/beacon.min.js*',route=>route.fulfill({contentType:'application/javascript',body:''}));
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);
  await page.waitForFunction(()=>window.History2022View?.routeReady({office:'mayor',year:2026})&&!document.documentElement.classList.contains('atlas-boot')&&!document.querySelector('#categoryHistory').hasAttribute('aria-busy'),null,{timeout:90000});
  assert.equal(new URL(page.url()).hash,'');
  const route=await page.evaluate(()=>History2022View.routeSelection());
  assert.deepEqual([route.office,route.year,route.county,route.level,route.metric,route.view],['mayor',2026,'','county','party','map']);
  assert.equal(await page.locator('#categoryHistory').getAttribute('aria-selected'),'true');
  assert.equal(await page.locator('#regions path[data-region]').count(),22);
  await page.locator('#historyViewCandidates').click();
  await page.waitForFunction(()=>SiteRouting.parse(location.hash)?.view==='candidates');
  assert.equal(await page.locator('#historyCandidatesPanel').isVisible(),true);
  await page.locator('#categoryFuture').click();await page.locator('#freeLayerPicker').waitFor();
  await page.goto(base+'#/history/mayor/2022/'+encodeURIComponent('台北市'));
  await page.waitForFunction(()=>window.History2022View?.routeReady({office:'mayor',year:2022})&&History2022View.routeSelection().county==='台北市',null,{timeout:90000});
  assert.deepEqual(errors,[]);
 }
});

test('Root atlas retry recovers a failed base map without reloading the document',async t=>{
 const context=await browser.newContext();t.after(()=>context.close());
 let fail=true;
 await context.route('https://static.cloudflareinsights.com/beacon.min.js*',route=>route.fulfill({contentType:'application/javascript',body:''}));
 await context.route('**/assets/map-base.json*',route=>fail?route.fulfill({status:503,body:'temporary test failure'}):route.continue());
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base);
 await page.locator('#atlasBootRetry').waitFor({state:'visible',timeout:90000});
 await page.evaluate(()=>{window.__atlasRetryMarker='same document'});
 fail=false;
 await page.locator('#atlasBootRetry').click();
 await page.waitForFunction(()=>!document.documentElement.classList.contains('atlas-boot')&&window.History2022View?.routeReady({office:'mayor',year:2026}),null,{timeout:90000});
 assert.equal(await page.evaluate(()=>window.__atlasRetryMarker),'same document');
 assert.equal(new URL(page.url()).hash,'');
 assert.equal(await page.locator('#regions path[data-region]').count(),22);
 assert.deepEqual(errors,[]);
});

test('Observation candidate result opens in place and maps return to the preserved search including by-elections',async t=>{
 const page=await pageFor(t,{width:1440,height:950},false);
 await page.locator('#categoryAnalysis').click();
 await page.locator('[data-observation="candidate"]').click();
 const q=page.locator('#observationContent input[type=search]'),submit=page.locator('#observationContent button[type=submit]');
 const office=page.locator('#observationContent select').filter({has:page.locator('option[value="president"]')});
 const dialog=page.locator('#historyResultDialog');
 assert.equal(await q.getAttribute('placeholder'),'输入姓名');
 await office.selectOption('president');await q.fill('赖清德');await submit.click();
 const president=page.locator('#observationContent .search-result-card').filter({hasText:'赖清德'}).first();
 await president.waitFor({timeout:90000});
 await president.getByRole('button',{name:'查看结果',exact:true}).click();
 await dialog.waitFor({state:'visible'});assert.equal(await page.locator('#categoryAnalysis').getAttribute('aria-selected'),'true');
 assert.match(await page.locator('#historyDialogRows').textContent(),/赖清德.*萧美琴/);
 assert.match(await page.locator('#historyDialogRows').textContent(),/5,586,019/);
 assert.equal(await page.locator('#historyDialogRows tr').count(),3);
 await page.locator('#historyDialogOverview').click();await dialog.waitFor({state:'hidden'});assert.equal(await q.inputValue(),'赖清德');
 await president.getByRole('link',{name:'查看地图',exact:true}).click();
 await page.locator('#returnCandidateHistory').waitFor({state:'visible'});
 await page.locator('#returnCandidateHistory').click();
 await president.waitFor({timeout:90000});assert.equal(await q.inputValue(),'赖清德');assert.equal(await office.inputValue(),'president');
 await office.selectOption('legislative');await q.fill('林静仪');await submit.click();
 const by=page.locator('#observationContent .search-result-card').filter({hasText:'2022-01-09'});
 await by.waitFor({timeout:90000});assert.match(await by.textContent(),/立法机构民代补选/);
 await by.getByRole('button',{name:'查看结果',exact:true}).click();await dialog.waitFor({state:'visible'});
 assert.match(await page.locator('#historyDialogTitle').textContent(),/补选结果/);
 assert.match(await page.locator('#historyDialogRows').textContent(),/88,752/);
 assert.equal(await page.locator('#historyDialogRows tr').count(),5);
 await page.locator('#historyDialogOverview').click();await dialog.waitFor({state:'hidden'});
 await by.getByRole('link',{name:'查看地图',exact:true}).click();await page.locator('#returnCandidateHistory').waitFor({state:'visible'});
 await page.locator('#returnCandidateHistory').click();await by.waitFor({timeout:90000});
 assert.equal(await q.inputValue(),'林静仪');assert.equal(await office.inputValue(),'legislative');
});

test('Region archive keeps 22 county families and separate historical jurisdictions in the live UI',async t=>{
 const page=await pageFor(t,{width:1440,height:950});
 await page.locator('#categoryAnalysis').click();
 await page.locator('#observationRegionOpen').click();
 const county=page.locator('#regionArchiveCounty');
 await page.waitForFunction(()=>document.querySelectorAll('#regionArchiveCounty option[value]:not([value=""])').length===22);
 const options=await county.locator('option').evaluateAll(ns=>ns.filter(n=>n.value).map(n=>[n.value,n.textContent]));
 assert.equal(options.length,22);assert.equal(new Set(options.map(x=>x[0])).size,22);
 for(const [modern,old,label] of [['新北市','台北县','新北市（原台北县）'],['桃园市','桃园县','桃园市（原桃园县）'],['台中市','台中县','台中市（原台中市+原台中县）'],['台南市','台南县','台南市（原台南市+原台南县）'],['高雄市','高雄县','高雄市（原高雄市+原高雄县）']]){
  assert.equal(options.find(x=>x[0]===modern)?.[1],label);assert.ok(!options.some(x=>x[0]===old));
 }
 await page.locator('#regionArchiveOffice').selectOption('mayor');
 await county.selectOption('台中市');
 await page.waitForFunction(()=>document.querySelector('#regionArchiveStatus')?.textContent?.includes('台中市：')&&document.querySelector('#regionArchiveStatus')?.textContent?.includes('条当届行政区结果可核实'),{},{timeout:90000});
 const table=page.locator('#regionArchiveResults table.history-candidate-table').first();await table.waitFor({timeout:90000});
 const rows=await table.locator('tbody > tr').evaluateAll(ns=>ns.filter(n=>n.cells.length===6).map(n=>[n.cells[0].textContent,n.cells[1].textContent]));
 for(const label of ['原台中县','原台中市','合并后台中市'])assert.ok(rows.some(r=>r[1]===label),'missing '+label);
 const oldCounty=rows.filter(r=>r[1]==='原台中县').map(r=>r[0]),oldCity=rows.filter(r=>r[1]==='原台中市').map(r=>r[0]);
 assert.ok(oldCounty.some(y=>oldCity.includes(y)),'same-cycle original jurisdictions must have separate rows');
 await page.locator('.region-trend-disclosure summary').first().click();
 const charts=page.locator('.region-trend-output svg[data-trend-line-chart]');
 await page.waitForFunction(()=>document.querySelectorAll('.region-trend-output svg[data-trend-line-chart]').length===3,{},{timeout:90000});
 assert.equal(await charts.count(),3);
 const slotLabels=await charts.locator('circle[data-trend-slot-label]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('data-trend-slot-label')));
 assert.ok(slotLabels.length>0);assert.ok(slotLabels.every(x=>/^\d{4}(?:\s|$)/.test(x)&&! /\d{4}\/\d{4}/.test(x)),slotLabels.join(', '));
 for(const y of ['1993','1997','2001','2005'])assert.ok(slotLabels.some(x=>x.startsWith(y+' ')||x===y),'missing actual local year '+y);
 const [event]=await Promise.all([page.waitForEvent('download'),page.locator('#regionArchiveResults').getByRole('button',{name:'导出地区档案 CSV',exact:true}).click()]);
 const csv=await readFile(await event.path(),'utf8');
 for(const label of ['原台中县','原台中市','合并后台中市'])assert.ok(csv.includes(label),'CSV scope missing '+label);
 assert.match(csv,/(?:^|,)["]?台中县["]?(?:,|$)/m);assert.match(csv,/(?:^|,)["]?台中市["]?(?:,|$)/m);
 console.log('Verified 22 county-family options; three original/merged chart scopes; actual historical county keys in CSV');
});


test('Historical single-contest map legend ranks candidates by vote share and marks official winners',async t=>{
 const page=await pageFor(t,{width:1440,height:950},false);
 const ok=await page.evaluate(()=>window.SiteWorkspaceCategories.openHistory({mode:'history',office:'mayor',year:2006,county:'台中市',level:'county',metric:'party',view:'map'}));
 assert.equal(ok,true);
 const labels=page.locator('#legend [data-history-legend-candidate]:not([data-history-legend-candidate=""])');
 await page.waitForFunction(()=>document.querySelectorAll('#legend [data-history-legend-candidate]:not([data-history-legend-candidate=""])').length===4,{},{timeout:90000});
 const rows=await labels.evaluateAll(nodes=>nodes.map(n=>[n.getAttribute('data-history-legend-candidate'),n.getAttribute('data-history-legend-elected'),n.textContent]));
 assert.deepEqual(rows.map(r=>r[0]),['胡志强','林佳龙','沈智慧','李贵富']);
 assert.deepEqual(rows.map(r=>r[1]),['true','false','false','false']);
 assert.match(rows[0][2],/✓\s*当选/);
});


test('Cross-cycle overview removes website status column and shows ballot-colored rates and party trends',async t=>{
 const context=await browser.newContext({viewport:{width:1440,height:950}});t.after(()=>context.close());
 await context.route('https://static.cloudflareinsights.com/beacon.min.js*',route=>route.fulfill({contentType:'application/javascript',body:''}));
 const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.stack||error.message));t.after(()=>assert.deepEqual(errors,[],'No application exceptions'));
 // The test exercises the real bookmarked analysis route rather than holding a
 // page.evaluate promise across opening the workspace (which can destroy its
 // execution context during browser navigation). The destination is unchanged.
 await page.goto(base+'#/history/legislative/2024?electorate=all&view=trends&analysis=overview');
 await page.waitForFunction(()=>window.SiteWorkspaceCategories?.group()==='analysis'&&window.History2022View?.snapshot()?.year===2024&&window.HistoryObservation?.tab()==='overview',{},{timeout:90000});
 assert.equal(await page.locator('#historyOffice').inputValue(),'legislative');
 assert.equal(await page.locator('#historyYear').inputValue(),'2024');
 const panel=page.locator('#observationContent'),headers=panel.locator('table').first().locator('thead th');
 await page.waitForFunction(()=>[...document.querySelectorAll('#observationContent table thead th')].some(n=>n.textContent==='当选率（%）'),{},{timeout:90000});
 assert.ok((await headers.allTextContents()).includes('当选率（%）'));assert.ok(!(await headers.allTextContents()).includes('资料状态'));
 const colors=await panel.locator('table').first().locator('[data-overview-ballot]').evaluateAll(ns=>[...new Set(ns.map(n=>n.style.color))]);
 assert.ok(colors.length>=4);
 await page.getByRole('checkbox',{name:'选举年份 2020',exact:true}).check();
 await page.waitForFunction(()=>[...document.querySelectorAll('#observationContent table:first-of-type tbody tr')].some(r=>r.cells[0]?.textContent==='2020'),{},{timeout:90000});
 const trend=panel.locator('[data-overview-party-trend]');
 await trend.locator('svg[data-trend-line-chart]').first().waitFor({timeout:90000});
 assert.ok(await trend.locator('svg[data-trend-line-chart]').count()>=1);
 assert.match(await trend.textContent(),/政党得票率.*政党席次率/s);
 const years=await trend.locator('circle[data-trend-year]').evaluateAll(ns=>[...new Set(ns.map(n=>n.getAttribute('data-trend-year')))]);
 assert.ok(years.includes('2020')&&years.includes('2024'),JSON.stringify(years));
});

test('Official 2020 Taoyuan district panel uses the election-year village scope', {timeout:65000}, async t=>{
 const context=await browser.newContext({viewport:{width:1440,height:950}});t.after(()=>context.close());
 const p=await context.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/legislative/2020');
 await p.waitForFunction(()=>window.History2022View?.year()===2020&&History2022View.snapshot()?.year===2020);
 await p.selectOption('#historyElectorate','regional');await p.selectOption('#historyCounty','桃园市');
 await p.selectOption('#historyScale','district');
 await p.waitForFunction(()=>History2022View.items().some(f=>f.county==='桃园市'&&Number(f.number)===3));
 const six=await p.evaluate(()=>History2022View.items().filter(f=>f.county==='桃园市').map(f=>[f.number,f.geometryPeriod,f.geometryQuality,f.geometryReferenceSourceCount]));
 assert.deepEqual(six.sort((a,b)=>a[0]-b[0]),[84,106,73,66,77,98].map((c,i)=>[i+1,'2019-11-21','historical-reference',c]));
 const id=await p.evaluate(()=>History2022View.items().find(f=>f.county==='桃园市'&&Number(f.number)===3).id);
 await p.locator('#regions [data-region]').first().waitFor();
 await p.evaluate(id=>document.querySelector('#regions [data-region="'+CSS.escape(id)+'"]')?.dispatchEvent(new MouseEvent('click',{bubbles:true})),id);
 const scope=p.locator('#historyDialogScope');await scope.waitFor();
 const label=await scope.innerText();assert.match(label,/中坜区.*73里/);assert.doesNotMatch(label,/青溪里|兴华里|兴福里/);
 assert.match(await p.locator('#historyDialogMessage').innerText(),/2019年11月村里图.*不作投票日精确法定界线/);
 assert.equal(await scope.getByRole('link',{name:'2020年当届选区公告'}).getAttribute('href'),'https://web.cec.gov.tw/api/file/7cd04cb7-f961-48b3-a62d-44241fec9b38.pdf#page=7');
 assert.deepEqual(errors,[]);
});

test('2020 offshore district shapes and results are reachable on desktop and mobile', {timeout:70000},async()=>{
 await Promise.all([{width:1440,height:950},{width:412,height:915}].map(async viewport=>{
 const p=await browser.newPage({viewport});const e=[];p.on('pageerror',x=>e.push(x.message));
 await p.goto(base+'#/history/legislative/2020');
 await p.waitForFunction(()=>window.History2022View?.year()===2020&&History2022View.snapshot()?.year===2020);
 await selectHistoryScopeOption(p,'#historyElectorate','regional');
 for(const [county,count] of [['连江县',22],['金门县',37],['澎湖县',96]]){
  await selectHistoryScopeOption(p,'#historyCounty',county);await selectHistoryScopeOption(p,'#historyScale','district');
  await p.waitForFunction(([c,n])=>History2022View.items().some(f=>f.county===c&&f.geometryReferenceSourceCount===n),[county,count]);
  const id=await p.evaluate(c=>History2022View.items().find(f=>f.county===c).id,county);
  const target=p.locator('#regions path[data-region="'+id+'"]');await target.waitFor(); assert.ok(await target.getAttribute('d'));
  await target.dispatchEvent('click');await p.locator('#historyDialogMessage').waitFor();
  assert.match(await p.locator('#historyDialogMessage').innerText(),/历史参考，非投票日法定界线/);
  assert.ok(await p.locator("#historyDialogRows tr").count()>0,"existing candidate rows still render");
  await p.keyboard.press('Escape');
 }
 assert.deepEqual(e,[]);await p.close();
 }));
});

test('2020 Taichung three screened districts use historical outlines and correct notice pages',{timeout:70000},async t=>{
 await Promise.all([{width:1440,height:950},{width:412,height:915}].map(async viewport=>{
  const c=await browser.newContext({viewport});t.after(()=>c.close());const p=await c.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));await p.goto(base+'#/history/legislative/2020');
  await p.waitForFunction(()=>window.History2022View?.snapshot()?.year===2020);
  await selectHistoryScopeOption(p,'#historyElectorate','regional');await selectHistoryScopeOption(p,'#historyCounty','台中市');await selectHistoryScopeOption(p,'#historyScale','district');
  await p.waitForFunction(()=>History2022View.items().filter(f=>f.county==='台中市'&&f.geometryQuality==='historical-reference').length===3);
  const info=await p.evaluate(()=>History2022View.items().filter(f=>f.county==='台中市').map(f=>[f.number,f.geometryReferenceSourceCount??null]).sort((a,b)=>a[0]-b[0]));
  assert.deepEqual(info,[[1,null],[2,null],[3,null],[4,64],[5,78],[6,72],[7,null],[8,null]]);
  const num=viewport.width>500?4:6,id=await p.evaluate(n=>History2022View.items().find(f=>f.county==='台中市'&&f.number===n).id,num);
  const path=p.locator('#regions [data-region="'+id+'"]');await path.waitFor();await path.dispatchEvent('click');
  const scope=p.locator('#historyDialogScope');await scope.waitFor();assert.match(await scope.textContent(),num===4?/西屯区、南屯区/:/西区、中区、东区、南区/);
  assert.match(await p.locator('#historyDialogMessage').innerText(),/非投票日法定界线/);
  assert.match(await scope.getByRole('link',{name:'2020年当届选区公告'}).getAttribute('href'),num===4?/#page=8$/:/#page=9$/);
  assert.ok(await p.locator('#historyDialogRows tr').count()>0);assert.deepEqual(errors,[]);
 }));
});


// New 1991 Lienchiang scopes must be exercised by the existing ^[MN] protected
// browser suite, not only a standalone optional script.
for(const width of [1200,430])test('National assembly 1991 Lienchiang original vote groups and early route '+width,{timeout:90000},async t=>{
 const context=await browser.newContext({viewport:{width,height:840}});t.after(()=>context.close());
 const p=await context.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/national-assembly/1991/'+encodeURIComponent('连江县')+'?level=village&villageBallot=regional');
 await p.locator('#villageMatsu1991Scope').waitFor({state:'attached',timeout:90000});
 // Wait for the visible scope heading and actual map together, not a transient text node while geometry is loading.
 const waitMatsu=async()=>{
  try{await p.waitForFunction(()=>/^1991年“国大代表”选举结果 · 马祖 · 村里$/.test(document.querySelector('#scopeTitle')?.innerText||'')&&document.querySelectorAll('#villageMap [data-combined-members]').length===7&&window.HistoryVillages?.getData()?.shards?.some(s=>s.countyCode==='09007'&&s.coverageScope==='matsu1991_contemporary_village_group_returns'));}
  catch(e){const diagnostic=await p.evaluate(()=>{const d=window.HistoryVillages?.getData?.(),g=d?.geometryByCounty?.get('09007');return {title:document.querySelector('#scopeTitle')?.innerText,scope:document.querySelector('#villageMatsu1991Scope')?.innerText,combinedPaths:[...document.querySelectorAll('#villageMap [data-combined-members]')].map(x=>x.dataset.unit),paths:[...document.querySelectorAll('#villageMap path[data-unit]')].map(x=>x.dataset.unit),units:d?.units?.length,matches:d?.matches?.size,combined:d?.combined?.size,geometry:g?.status,files:g?.files,route:location.hash,town:document.querySelector('#villageTownFilter')?.value,state:window.HistoryVillages?.getState?.(),load:document.querySelector('#historyLoadStatus')?.innerText};});console.error('Matsu 1991 browser diagnostics',JSON.stringify({width,errs,...diagnostic}));throw e;}
 };
 await waitMatsu();
 assert.match(await p.locator('#scopeTitle').innerText(),/^1991年“国大代表”选举结果 · 马祖 · 村里$/);
 assert.deepEqual(await p.evaluate(()=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get('09007');return [d.units.length,d.matches.size,d.combined.size,g.status,g.exactElectionDayBoundary]}),[13,6,7,'historical_reference',false]);
 await p.waitForFunction(()=>document.querySelectorAll('#villageMap [data-combined-members]').length===7);
 assert.equal(await p.locator('#villageMap [data-combined-members]').count(),7);
 for(const id of ['matsu:1991:assembly:0005','matsu:1991:assembly:0006']){const group=p.locator('#villageMap path[data-unit="'+id+'"][data-combined-members]');assert.equal(await group.count(),1);assert.ok(await group.getAttribute('d'));}
 assert.equal(await p.locator('#villageMap path[data-unit="matsu:1991:assembly:0004"]').count(),1);
 await selectHistoryScopeOption(p,'#villageTownFilter','09007010');const loc=p.locator('#villageMap path[data-unit="matsu:1991:assembly:0001"]');await loc.waitFor();await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();const d=(await p.locator('#historyResultDialog').innerText()).replace(/,/g,'');for(const n of ['354','61','84'])assert.ok(d.includes(n),d);assert.match(d,/1991/);assert.ok(!d.includes('300席仅全国分配'));
 await p.locator('#closeHistoryResult').click();await selectHistoryScopeOption(p,'#historyScale','county');await p.locator('#earlyHistoryMap').waitFor();await p.locator('#villageWorkspace').waitFor({state:'hidden'});assert.equal(await p.locator('#villageWorkspace').isVisible(),false);
 await selectHistoryScopeOption(p,'#historyScale','village');await p.locator('#villageMatsu1991Scope').waitFor({state:'attached'});await waitMatsu();assert.match(await p.locator('#scopeTitle').innerText(),/^1991年“国大代表”选举结果 · 马祖 · 村里$/);assert.deepEqual(errs,[]);
});
test('National assembly 1991 Lienchiang four township returns use whole historical township reference without seats',{timeout:90000},async t=>{
 const context=await browser.newContext({viewport:{width:1200,height:850}});t.after(()=>context.close());
 const p=await context.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/national-assembly/1991/'+encodeURIComponent('连江县')+'?level=town&metric=share');
 const paths=p.locator('#earlyHistoryMap path[data-early-boundary="town"][data-map-status="result"]');await paths.first().waitFor({timeout:90000});assert.equal(await paths.count(),4);
 assert.match(await p.locator('#earlyHistoryLegend').innerText(),/2011参考图非当届法定边界/);
 const n=paths.filter({hasText:'南竿乡'});await n.first().focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();const body=(await p.locator('#historyResultDialog').innerText()).replace(/,/g,'');for(const v of ['854','256','223'])assert.ok(body.includes(v),body);await p.locator('#closeHistoryResult').click();
 await p.click('#historyViewOverview');assert.match(await p.locator('#historyCoverage').innerText(),/四乡选举人数3162与县级闭合/);assert.ok((await p.locator('#historyOverviewCharts').innerText()).includes('1,333'));assert.deepEqual(errs,[]);
});

// Protected suite for the 1989 joint election's original four-town local returns.
for(const width of [1200,430])test('Nineteen eighty-nine Lienchiang four-town historical reference map '+width,{timeout:90000},async t=>{
 const context=await browser.newContext({viewport:{width,height:840}});t.after(()=>context.close());const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/legislative/1989/'+encodeURIComponent('连江县')+'?level=town&electorate=regional&metric=share');
 await p.locator('#earlyHistoryMap path[data-early-boundary="town"][data-map-status="result"]').first().waitFor({timeout:90000});assert.equal(await p.locator('#earlyHistoryMap path[data-early-boundary="town"][data-map-status="result"]').count(),4);
 assert.equal(await p.locator('#historyScale').inputValue(),'town');assert.match(await p.locator('#earlyHistoryLegend').innerText(),/2011参考图非当届法定边界/);
 const loc=p.locator('#earlyHistoryMap path[data-early-boundary="town"]').filter({hasText:'南竿乡'});await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();const d=(await p.locator('#historyResultDialog').innerText()).replace(/,/g,'');for(const v of ['834','155','60','86'])assert.ok(d.includes(v),d);
 await p.locator('#closeHistoryResult').click();await selectHistoryScopeOption(p,'#historyScale','county');assert.equal(await p.locator('#historyScale').inputValue(),'county');await selectHistoryScopeOption(p,'#historyScale','town');assert.equal(await p.locator('#earlyHistoryMap path[data-early-boundary="town"][data-map-status="result"]').count(),4);assert.deepEqual(errors,[]);
});

for(const [office,votes] of [['legislative',['3768','574']],['provincial-council',['4748','1369']]])test('Map 1989 Penghu '+office+' five town vote colors and missing Magong',{timeout:90000},async t=>{
 const context=await browser.newContext({viewport:{width:1200,height:840}});t.after(()=>context.close());
 const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/'+office+'/1989/'+encodeURIComponent('澎湖县')+'?level=town&electorate=regional&metric=share');
 const paths=p.locator('#earlyHistoryMap path[data-early-boundary="town"]');await paths.filter({hasText:'湖西乡'}).waitFor({timeout:90000});
 assert.equal(await paths.count(),6);assert.equal(await p.locator('#earlyHistoryMap path[data-early-boundary="town"][data-map-status="result"]').count(),5);
 assert.equal(await paths.filter({hasText:'马公市'}).getAttribute('data-map-status'),'missing');
 assert.match(await p.locator('#earlyHistoryLegend').innerText(),/2011参考图非当届法定边界/);
 await paths.filter({hasText:'湖西乡'}).focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();
 const d=(await p.locator('#historyResultDialog').innerText()).replace(/,/g,'');for(const v of votes)assert.ok(d.includes(v),d);assert.match(d,/同期报载票/);await p.locator('#closeHistoryResult').click();
 await p.click('#historyViewOverview');assert.match(await p.locator('#historyCoverage').innerText(),/马公市及全县差异不反推/);
 await p.selectOption('#historyScale','county');assert.equal(await p.locator('#historyScale').inputValue(),'county');
 await p.selectOption('#historyScale','town');await paths.filter({hasText:'湖西乡'}).waitFor();assert.equal(await paths.count(),6);assert.deepEqual(errors,[]);
});

test('Map 1989 Taoyuan six town vote colors, seven missing and historical reference caveat',{timeout:90000},async t=>{
 const context=await browser.newContext({viewport:{width:1200,height:840}});t.after(()=>context.close());
 const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/legislative/1989/'+encodeURIComponent('桃园县')+'?level=town&electorate=regional&metric=share');
 const paths=p.locator('#earlyHistoryMap path[data-early-boundary="town"]');await paths.filter({hasText:'中坜市'}).waitFor({timeout:90000});
 assert.equal(await paths.count(),13);assert.equal(await p.locator('#earlyHistoryMap path[data-early-boundary="town"][data-map-status="result"]').count(),6);
 assert.equal(await paths.filter({hasText:'桃园市'}).getAttribute('data-map-status'),'missing');assert.match(await p.locator('#earlyHistoryLegend').innerText(),/原印比例不采用/);
 await paths.filter({hasText:'中坜市'}).focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();
 const d=(await p.locator('#historyResultDialog').innerText()).replace(/,/g,'');for(const v of ['29913','13536','26999','26465'])assert.ok(d.includes(v),d);assert.match(d,/原印比例不采用/);await p.locator('#closeHistoryResult').click();
 await p.click('#historyViewOverview');assert.match(await p.locator('#historyCoverage').innerText(),/七乡数据待核/);
 await p.selectOption('#historyScale','county');assert.equal(await p.locator('#historyScale').inputValue(),'county');await p.selectOption('#historyScale','town');await paths.filter({hasText:'中坜市'}).waitFor();assert.equal(await paths.count(),13);assert.deepEqual(errors,[]);
});

test('Map 1990 Penghu council six district and town scopes expose reconciled statistics',{timeout:90000},async t=>{
 const context=await browser.newContext({viewport:{width:1200,height:840}});t.after(()=>context.close());
 const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/council/1990/'+encodeURIComponent('澎湖县')+'?level=district&electorate=regional&metric=share');
 const paths=p.locator('#earlyHistoryMap path[data-early-boundary="town"][data-map-status="result"]');await paths.first().waitFor({timeout:90000});
 assert.equal(await paths.count(),6);assert.equal(await p.locator('#historyScale').inputValue(),'district');assert.match(await p.locator('#earlyHistoryLegend').innerText(),/2011参考图非当届法定边界/);
 const magong=paths.filter({hasText:'马公市'});await magong.focus();await p.keyboard.press('Enter');const dialog=p.locator('#historyResultDialog[open]');await dialog.waitFor();assert.match((await dialog.innerText()).replace(/,/g,''),/2840/);assert.match(await dialog.innerText(),/第1选区/);await p.locator('#closeHistoryResult').click();
 await p.click('#historyViewOverview');assert.match(await p.locator('#historyCoverage').innerText(),/42785/);const text=(await p.locator('#historyOverviewCharts').innerText()).replace(/,/g,'');for(const v of ['33900','25367','24868','499','9499','6111','5812','299'])assert.ok(text.includes(v),text);
 await p.selectOption('#historyScale','town');await paths.first().waitFor();assert.equal(await paths.count(),6);assert.equal(await p.locator('#historyScale').inputValue(),'town');
 await p.selectOption('#historyScale','county');assert.equal(await p.locator('#historyScale').inputValue(),'county');assert.deepEqual(errors,[]);
});

test('Matsu 1993 mayor village combined groups are integrated into the 1993/94 election cycle',{timeout:90000},async t=>{
 const context=await browser.newContext({viewport:{width:1200,height:850}});t.after(()=>context.close());
 const p=await context.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/mayor/1994/'+encodeURIComponent('连江县')+'?level=village&villageBallot=regional');
 await p.locator('#villageMatsu1993MayorScope').waitFor({state:'attached',timeout:90000});
 await p.waitForFunction(()=>window.HistoryVillages?.getData()?.shards?.some(s=>s.countyCode==='09007'&&s.year===1993&&s.coverageScope==='matsu1993_mayor_official_combined_scope'));
 assert.deepEqual(await p.evaluate(()=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get('09007');return [d.units.length,d.matches.size,d.combined.size,g.status,g.exactElectionDayBoundary]}),[7,0,7,'historical_reference',false]);
 await p.waitForFunction(()=>document.querySelectorAll('#villageMap [data-combined-members]').length===7);
 // At county scope the first activation drills into the township. The second opens the combined-unit result.
 const loc=p.locator('#villageMap path[data-unit="matsu:1993:mayor:0002"]');await loc.waitFor();assert.equal(await loc.getAttribute('tabindex'),'-1');
 await loc.focus();await p.keyboard.press('Enter');
 await p.waitForFunction(()=>document.querySelector('#villageTownFilter')?.value==='09007010'&&document.querySelector('#villageMap path[data-unit="matsu:1993:mayor:0002"]')?.getAttribute('tabindex')==='0');
 assert.equal(await p.locator('#villageMap [data-combined-members]').count(),2);assert.equal(await p.locator('#historyResultDialog').evaluate(d=>d.open),false);
 await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();
 const body=(await p.locator('#historyResultDialog').innerText()).replace(/,/g,'');assert.match(body,/曹常顺/);assert.match(body,/387/);assert.match(body,/整组显示、不拆票/);
 const stats=await p.locator('.village-detail table').last().locator('tbody tr td').allTextContents();assert.deepEqual(stats.map(x=>x.replace(/,/g,'')),['670','427','387','40']);assert.deepEqual(errs,[]);
});

test('Map 1989 Taoyuan provincial council six reference towns and seven missing towns',{timeout:90000},async t=>{
 const context=await browser.newContext({viewport:{width:1200,height:840}});t.after(()=>context.close());
 const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/provincial-council/1989/'+encodeURIComponent('桃园县')+'?level=town&electorate=regional&metric=share');
 const paths=p.locator('#earlyHistoryMap path[data-early-boundary="town"]');await paths.filter({hasText:'中坜市'}).waitFor({timeout:90000});
 assert.equal(await paths.count(),13);assert.equal(await p.locator('#earlyHistoryMap path[data-early-boundary="town"][data-map-status="result"]').count(),6);
 assert.equal(await paths.filter({hasText:'桃园市'}).getAttribute('data-map-status'),'missing');assert.match(await p.locator('#earlyHistoryLegend').innerText(),/11候选人票和/);
 await paths.filter({hasText:'中坜市'}).focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();const d=(await p.locator('#historyResultDialog').innerText()).replace(/,/g,'');for(const v of ['30726','18222','17209','14601'])assert.ok(d.includes(v),d);assert.match(d,/11候选人票和/);await p.locator('#closeHistoryResult').click();
 await p.click('#historyViewOverview');assert.match(await p.locator('#historyCoverage').innerText(),/七乡数据待核/);await p.selectOption('#historyScale','county');assert.equal(await p.locator('#historyScale').inputValue(),'county');await p.selectOption('#historyScale','town');await paths.filter({hasText:'中坜市'}).waitFor();assert.equal(await paths.count(),13);assert.deepEqual(errors,[]);
});

test('National assembly 1991 Hsinchu three district reference maps and held Xiangshan valid votes',{timeout:90000},async t=>{
 const context=await browser.newContext({viewport:{width:1200,height:840}});t.after(()=>context.close());
 const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/national-assembly/1991/'+encodeURIComponent('新竹市')+'?level=town&electorate=regional&metric=share');
 const paths=p.locator('#earlyHistoryMap path[data-early-boundary="town"][data-map-status="result"]');await paths.filter({hasText:'香山区'}).waitFor({timeout:90000});
 assert.equal(await paths.count(),3);assert.match(await p.locator('#earlyHistoryLegend').innerText(),/20643待核/);
 await paths.filter({hasText:'香山区'}).focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();const d=(await p.locator('#historyResultDialog').innerText()).replace(/,/g,'');for(const v of ['6844','5792','3269','20643','20634'])assert.ok(d.includes(v),d);await p.locator('#closeHistoryResult').click();
 await p.click('#historyViewOverview');assert.match(await p.locator('#historyCoverage').innerText(),/仍不填正式有效票/);await p.selectOption('#historyScale','county');assert.equal(await p.locator('#historyScale').inputValue(),'county');await p.selectOption('#historyScale','town');await paths.filter({hasText:'香山区'}).waitFor();assert.equal(await paths.count(),3);assert.deepEqual(errors,[]);
});

test('Yilan 1991 national assembly six reconciled towns color while original first district conflict remains table-only',{timeout:90000},async t=>{
 const context=await browser.newContext({viewport:{width:1200,height:840}});t.after(()=>context.close());
 const p=await context.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/national-assembly/1991/'+encodeURIComponent('宜兰县')+'?level=town&electorate=regional&metric=share');
 const paths=p.locator('#earlyHistoryMap path[data-early-boundary="town"]');await paths.filter({hasText:'罗东镇'}).waitFor({timeout:90000});
 assert.equal(await paths.count(),12);assert.equal(await p.locator('#earlyHistoryMap path[data-early-boundary="town"][data-map-status="result"]').count(),6);
 assert.notEqual(await paths.filter({hasText:'宜兰市'}).getAttribute('data-map-status'),'result');
 assert.match(await p.locator('#earlyHistoryLegend').innerText(),/第一选区差100票/);
 await paths.filter({hasText:'罗东镇'}).focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();const d=(await p.locator('#historyResultDialog').innerText()).replace(/,/g,'');for(const v of ['12550','6382','5059'])assert.ok(d.includes(v),d);assert.match(d,/第二选区官方/);await p.locator('#closeHistoryResult').click();
 await paths.filter({hasText:'宜兰市'}).focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.match((await p.locator('#historyResultDialog').innerText()).replace(/,/g,''),/11824/);assert.match(await p.locator('#historyResultDialog').innerText(),/不着色/);await p.locator('#closeHistoryResult').click();
 await p.click('#historyViewOverview');assert.match(await p.locator('#historyCoverage').innerText(),/24421.*24321/);
 await p.selectOption('#historyScale','county');assert.equal(await p.locator('#historyScale').inputValue(),'county');await p.selectOption('#historyScale','town');await paths.filter({hasText:'罗东镇'}).waitFor();assert.equal(await paths.count(),12);assert.deepEqual(errs,[]);
});

for(const [office,year,county,total,colored,town,votes] of [
 ['national-assembly',1991,'台北县',29,29,'板桥市',['17680','7215','18567','42532']],
 ['national-assembly',1991,'高雄县',27,23,'凤山市',['3789','36222','30861','21972']],
 ['provincial-council',1989,'宜兰县',12,12,'宜兰市',['8989','12444','16136','4041']]
])test('Map '+year+' '+county+' '+office+' official township returns use checked historical references',{timeout:90000},async t=>{
 const context=await browser.newContext({viewport:{width:1200,height:840}});t.after(()=>context.close());const p=await context.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/'+office+'/'+year+'/'+encodeURIComponent(county)+'?level=town&electorate=regional&metric=share');
 const paths=p.locator('#earlyHistoryMap path[data-early-boundary="town"]'),target=paths.filter({hasText:town});await target.waitFor({timeout:90000});
 assert.equal(await paths.count(),total);assert.equal(await p.locator('#earlyHistoryMap path[data-early-boundary="town"][data-map-status="result"]').count(),colored);
 assert.match(await p.locator('#earlyHistoryLegend').innerText(),/2011参考非当届法定边界/);
 await target.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();const d=(await p.locator('#historyResultDialog').innerText()).replace(/,/g,'');for(const v of votes)assert.ok(d.includes(v),d);if(office==='national-assembly')for(const v of county==='台北县'?['319613','203288','198240','5048']:['179121','118209','116185','2024'])assert.ok(d.includes(v),d);await p.locator('#closeHistoryResult').click();
 if(county==='高雄县'){const held=paths.filter({hasText:'阿莲乡'});assert.notEqual(await held.getAttribute('data-map-status'),'result');await held.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.match(await p.locator('#historyResultDialog').innerText(),/3073|3,073/);assert.match(await p.locator('#historyResultDialog').innerText(),/推荐政党待核/);await p.locator('#closeHistoryResult').click();}
 await p.click('#historyViewOverview');assert.match(await p.locator('#historyCoverage').innerText(),/2011参考/);
 await p.selectOption('#historyScale','county');assert.equal(await p.locator('#historyScale').inputValue(),'county');await p.selectOption('#historyScale','town');await target.waitFor();assert.equal(await paths.count(),total);assert.deepEqual(errs,[]);
});

test('Map 1989 Taipei county provincial 29 township official returns retain original electorate correction',{timeout:90000},async t=>{
 const context=await browser.newContext({viewport:{width:1200,height:840}});t.after(()=>context.close());const p=await context.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(base+'#/history/provincial-council/1989/'+encodeURIComponent('台北县')+'?level=town&electorate=regional&metric=share');
 const paths=p.locator('#earlyHistoryMap path[data-early-boundary="town"]'),target=paths.filter({hasText:'板桥市'});await target.waitFor({timeout:90000});
 assert.equal(await paths.count(),29);assert.equal(await p.locator('#earlyHistoryMap path[data-early-boundary="town"][data-map-status="result"]').count(),29);
 assert.match(await p.locator('#earlyHistoryLegend').innerText(),/2011参考非当届法定边界/);
 await target.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();const d=(await p.locator('#historyResultDialog').innerText()).replace(/,/g,'');for(const v of ['7423','39111','40022','303420','226133','216818','9315'])assert.ok(d.includes(v),d);await p.locator('#closeHistoryResult').click();
 await p.click('#historyViewOverview');assert.match(await p.locator('#historyCoverage').innerText(),/1762958.*1762968/);
 await p.selectOption('#historyScale','county');assert.equal(await p.locator('#historyScale').inputValue(),'county');await p.selectOption('#historyScale','town');await target.waitFor();assert.equal(await paths.count(),29);assert.deepEqual(errs,[]);
});

test('Taipei 2001 indigenous legislative historical maps preserve whole reporting groups and unknown statistics',{timeout:90000},async t=>{
 for(const ballot of ['plains','mountain']){
  const s=JSON.parse(await readFile(new URL('../assets/village-elections/2001-legislative-'+ballot+'/63000.json',import.meta.url),'utf8'));
  const p=await pageFor(t,{width:ballot==='mountain'?430:1200,height:840},false);
  await p.goto(base+'#/history/legislative/2001/'+encodeURIComponent('台北市')+'?level=village&villageBallot='+ballot);
  await p.locator('#villageTaipei2001IndigenousScope').waitFor({state:'attached'});
  await p.waitForFunction(b=>HistoryVillages.getData()?.shards?.[0]?.ballot===b,ballot);
  const observed=await p.evaluate(()=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get('63000');return {units:d.units.length,single:d.matches.size,combined:d.combined.size,status:g?.status,exact:g?.exactElectionDayBoundary}});
  assert.deepEqual(observed,{units:s.units.length,single:ballot==='mountain'?332:295,combined:4,status:'historical_reference',exact:false});
  assert.equal(await p.locator('#villageMap path[data-unit]').count(),ballot==='mountain'?336:299);
  // The three merged reference geometries are single original reporting units;
  // only the four distinct original reporting groups may be counted as combined data.
  const members=await p.locator('#villageMap path[data-combined-members]').evaluateAll(es=>es.map(e=>({id:e.dataset.unit,n:Number(e.dataset.combinedMembers)})));
  const actualGroups=Object.keys(s.historicalReferenceScope.combinedCodes).sort();
  assert.deepEqual(members.filter(m=>actualGroups.includes(m.id)).map(m=>m.id).sort(),actualGroups);
  assert.equal(actualGroups.length,4);
  assert.deepEqual(members.filter(m=>!actualGroups.includes(m.id)).map(m=>m.id.split(':').at(-1)).sort(),['0381','1160','1176']);
  assert.equal(members.length,7);
  assert.ok(members.every(m=>m.n>=2));
  assert.match(await p.locator('#villageTaipei2001IndigenousScope').textContent(),/合报不拆票/);
  assert.match(await p.locator('#villageTaipei2001IndigenousScope').textContent(),/选举人数、实投、无效未印/);
  const u=s.units.find(x=>Object.hasOwn(s.historicalReferenceScope.combinedCodes,x.id)&&x.statistics.valid_votes>0);
  assert.ok(u);await selectHistoryScopeOption(p,'#villageTownFilter',u.townCode);
  const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();await loc.focus();await p.keyboard.press('Enter');
  await p.locator('#historyResultDialog[open]').waitFor();
  assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));
  const got=await p.evaluate(id=>{const u=HistoryVillages.getData().units.find(x=>x.id===id);return [u.votes,u.statistics]},u.id);
  assert.deepEqual(got,[u.votes,u.statistics]);assert.equal(got[1].registered_voters,null);
  await p.locator('#closeHistoryResult').click();
  const single=s.units.find(x=>Object.hasOwn(s.historicalReferenceScope.unitCodes,x.id)&&x.statistics.valid_votes>0);
  await selectHistoryScopeOption(p,'#villageTownFilter',single.townCode);
  const sl=p.locator('#villageMap path[data-unit="'+single.id+'"]');await sl.waitFor();await sl.focus();await p.keyboard.press('Enter');
  await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(single.name));
 }
});

test('Presidential 2004 village initial count stays separate from national judicial recount',{timeout:90000},async t=>{
 const s=JSON.parse(await readFile(new URL('../assets/village-elections/2004-president-regional/63000.json',import.meta.url),'utf8'));
 const p=await pageFor(t,{width:1200,height:840},false);
 await p.goto(base+'#/history/president/2004/'+encodeURIComponent('台北市')+'?level=village');
 await p.locator('#villagePresident2004InitialScope').waitFor({state:'attached'});
 const d=await p.evaluate(()=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get('63000');return {units:d.units.length,matches:d.matches.size,combined:d.combined.size,status:g?.status,exact:g?.exactElectionDayBoundary}});
 assert.deepEqual(d,{units:449,matches:442,combined:0,status:'historical_reference',exact:false});
 assert.match(await p.locator('#villagePresident2004InitialScope').textContent(),/6,461,177.*6,435,614/);
 assert.match(await p.locator('#villagePresident2004InitialScope').textContent(),/下级司法重验票数未取得/);
 const u=s.units.find(x=>Object.hasOwn(s.historicalReferenceScope.unitCodes,x.id)&&x.statistics.valid_votes>0);
 await p.selectOption('#villageTownFilter',u.townCode);
 const path=p.locator('#villageMap path[data-unit="'+u.id+'"]');await path.waitFor();await path.focus();await p.keyboard.press('Enter');
 await p.locator('#historyResultDialog[open]').waitFor();
 const got=await p.evaluate(id=>{const u=HistoryVillages.getData().units.find(u=>u.id===id);return [u.votes,u.statistics,u.tallyBasis]},u.id);
 assert.deepEqual(got,[u.votes,u.statistics,'initial_opening_2004_03_20']);
 await p.locator('#closeHistoryResult').click();
 await p.goto(base+'#/history/president/2004');
 await p.locator('#history2004JudicialRecount').waitFor();
 assert.match(await p.locator('#history2004JudicialRecount').innerText(),/6,461,177.*6,435,614/);
 assert.match(await p.locator('#history2004JudicialRecount').innerText(),/6,471,970／6,442,452/);
});

test('Presidential 2004 Lienchiang original groups never split votes and disputed geometry stays table-only',{timeout:90000},async t=>{
 const s=JSON.parse(await readFile(new URL('../assets/village-elections/2004-president-regional/09007.json',import.meta.url),'utf8'));
 const p=await pageFor(t,{width:430,height:840},false);
 await p.goto(base+'#/history/president/2004/'+encodeURIComponent('连江县')+'?level=village');
 await p.locator('#villagePresident2004InitialScope').waitFor({state:'attached'});
 const d=await p.evaluate(()=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get('09007');return {units:d.units.length,matches:d.matches.size,combined:d.combined.size,status:g?.status,exact:g?.exactElectionDayBoundary}});
 assert.deepEqual(d,{units:8,matches:1,combined:6,status:'historical_reference',exact:false});
 assert.equal(await p.locator('#villageMap path[data-unit]').count(),7);
 assert.equal(await p.locator('#villageMap [data-combined-members]').count(),6);
 const u=s.units.find(u=>u.unitType==='combined'&&Object.hasOwn(s.historicalReferenceScope.combinedCodes,u.id));
 await selectHistoryScopeOption(p,'#villageTownFilter',u.townCode);
 const path=p.locator('#villageMap path[data-unit="'+u.id+'"]');await path.waitFor();await path.focus();await p.keyboard.press('Enter');
 await p.locator('#historyResultDialog[open]').waitFor();
 const got=await p.evaluate(id=>{const u=HistoryVillages.getData().units.find(u=>u.id===id);return [u.votes,u.statistics,u.unitType]},u.id);
 assert.deepEqual(got,[u.votes,u.statistics,'combined']);
});

test('Historical Penghu Huxi variant, Shili corroborated reference and Magong unchanged units color without allocating mergers',{timeout:90000},async t=>{
 for(const [year,ballot] of [[1992,'regional'],[2008,'party']]){
  const s=JSON.parse(await readFile(new URL('../assets/village-elections/'+year+'-legislative-'+ballot+'/10016.json',import.meta.url),'utf8'));
  const p=await pageFor(t,{width:year===2008?430:1200,height:840},false);
  await p.goto(base+'#/history/legislative/'+year+'/'+encodeURIComponent('澎湖县')+'?level=village&villageBallot='+ballot);
  await p.locator('#villagePenghuHistoricReferenceSupplement').waitFor({state:'attached'});
  const d=await p.evaluate(()=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get('10016');return {units:d.units.length,matches:d.matches.size,combined:d.combined.size,status:g?.status,exact:g?.exactElectionDayBoundary}});
  assert.deepEqual(d,{units:97,matches:94,combined:0,status:'historical_reference',exact:false});
  assert.equal(await p.locator('#villageMap path[data-unit]').count(),94);
  const shili=s.units.find(u=>u.id===s.penghuShiliReferenceSupplement.unitId);assert.ok(shili&&['時裡里','嵵裡里'].includes(shili.nameOfficial));
  assert.equal(await p.evaluate(id=>HistoryVillages.getData().matches.get(id)?.id,shili.id),'10016010031');
  assert.equal(await p.locator('#villageMap path[data-unit="'+shili.id+'"]').count(),1);
  assert.match(await p.locator('#villagePenghuHistoricReferenceSupplement').textContent(),/非当届法定边界/);
  const held=s.units.filter(u=>['新復里','復興里','長安里'].includes(u.nameOfficial));
  for(const u of held)assert.equal(await p.locator('#villageMap path[data-unit="'+u.id+'"]').count(),0);
  for(const name of [year===1992?'果葉村':'菓葉村','西文里',shili.nameOfficial]){
   const u=s.units.find(u=>u.nameOfficial===name);assert.ok(u);await selectHistoryScopeOption(p,'#villageTownFilter',u.townCode);
   const path=p.locator('#villageMap path[data-unit="'+u.id+'"]');await path.waitFor();await path.focus();await p.keyboard.press('Enter');
   await p.locator('#historyResultDialog[open]').waitFor();
   const got=await p.evaluate(id=>{const u=HistoryVillages.getData().units.find(u=>u.id===id);return [u.votes,u.statistics]},u.id);
   assert.deepEqual(got,[u.votes,u.statistics]);await p.locator('#closeHistoryResult').click();
  }
 }
});

test('History official recount shows court-reported invalid votes without deriving turnout',{timeout:90000},async t=>{
 const p=await pageFor(t,{width:1200,height:840},false);
 await p.goto(base+'#/history/mayor/2026/'+encodeURIComponent('花莲县'));
 await p.waitForFunction(()=>window.History2022View?.office()==='mayor'&&History2022View.year()===2026);
 await p.waitForFunction(()=>window.HistoryCEC2026Recount&&window.HistoryWorkspace?.result()?.contests?.some(c=>c.contest_id==='mayor:10015'));
 const info=await p.evaluate(async()=>{const raw=await (await fetch('assets/history-2026.json')).json(),v=HistoryCEC2026Recount.applyPublished(raw);return ['mayor:10015','council:66000:04','mayor:10009'].map(id=>{const c=v.contests.find(c=>c.contest_id===id);return [c.invalid_votes,c.ballots_cast,c.tally_basis]})});
 assert.deepEqual(info,[[2993,null,'certified_recount'],[1806,null,'certified_recount'],[null,null,'certified_recount']]);
 // The actual rendered county/contest comparison must identify the court source.
 const existing=p.locator('#historyRecountOverviewCourtInvalid');if(!(await existing.isVisible())){
  const regions=p.locator('#regions [data-region]');let count=await regions.count();
  for(let i=0;i<count;i++){const r=regions.nth(i),txt=await r.getAttribute('data-region');if(txt?.includes('花莲县')||txt?.includes('10015')){await r.focus();await p.keyboard.press('Enter');break}}
 }
 const note=p.locator('#historyRecountOverviewCourtInvalid:visible,#historyRecountDialogCourtInvalid:visible').first();
 await note.waitFor();assert.match(await note.innerText(),/2,993.*实投未单独公布/);assert.match(await note.locator('a').getAttribute('href'),/judicial\.gov\.tw/);
});

test('Taipei pre-2010 historical reference completes unaffected villages and preserves unsplit original voting units',{timeout:90000},async t=>{
 const s=JSON.parse(await readFile(new URL('../assets/village-elections/2002-mayor-regional/63000.json',import.meta.url),'utf8'));
 const p=await pageFor(t,{width:1200,height:840},false);
 await p.goto(base+'#/history/mayor/2002/'+encodeURIComponent('台北市')+'?level=village&villageBallot=regional');
 await p.waitForFunction(()=>window.HistoryVillages?.getData()?.geometryByCounty?.get('63000')?.taipeiPre2010ReferenceSupplement===true);
 const d=await p.evaluate(()=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get('63000');return [d.units.length,d.matches.size,g.exactElectionDayBoundary]});
 assert.deepEqual(d,[449,442,false]);
 const u=s.units.find(x=>x.nameOfficial==='萬興里');await p.selectOption('#villageTownFilter',u.townCode);
 const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();assert.equal(await loc.count(),1);await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();
 const data=await p.evaluate(id=>{const d=HistoryVillages.getData(),u=d.units.find(x=>x.id===id);return [u.votes,u.statistics,d.matches.get(id).memberIds]},u.id);
 assert.deepEqual(data.slice(0,2),[u.votes,u.statistics]);assert.equal(data[2].length,2);
 const held=s.units.find(x=>x.nameOfficial==='興豐里');assert.equal(await p.locator('#villageMap path[data-unit="'+held.id+'"]').count(),0);
 assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));
});


test('Taipei pre-2002 original village results use only unchanged historical reference boundaries',{timeout:90000},async t=>{
 const s=JSON.parse(await readFile(new URL('../assets/village-elections/1994-mayor-regional/63000.json',import.meta.url),'utf8'));
 const p=await pageFor(t,{width:1200,height:840},false);
 await p.goto(base+'#/history/mayor/1994/'+encodeURIComponent('台北市')+'?level=village&villageBallot=regional');
 await p.waitForFunction(()=>window.HistoryVillages?.getData()?.geometryByCounty?.get('63000')?.taipeiPre2002ReferenceSupplement===true);
 const d=await p.evaluate(()=>{const d=HistoryVillages.getData(),g=d.geometryByCounty.get('63000');return [d.units.length,d.matches.size,g.exactElectionDayBoundary]});assert.deepEqual(d,[435,370,false]);
 const u=s.units.find(x=>x.nameOfficial==='仁勇里'),held=s.units.find(x=>x.nameOfficial==='東昌里');
 assert.equal(await p.locator('#villageMap path[data-unit="'+held.id+'"]').count(),0);
 await p.selectOption('#villageTownFilter',u.townCode);const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));
 assert.deepEqual(await p.evaluate(id=>HistoryVillages.getData().units.find(u=>u.id===id).votes,u.id),u.votes);
});
test('Presidential 2004 Taichung West original 23 village rows and 22 reference maps remain separate from two disputed original codes',{timeout:90000},async t=>{
 const s=JSON.parse(await readFile(new URL('../assets/village-elections/2004-president-regional/10019.json',import.meta.url),'utf8'));
 const p=await pageFor(t,{width:1200,height:840},false);await p.goto(base+'#/history/president/2004/'+encodeURIComponent('台中市')+'?level=village&villageBallot=regional');
 await p.waitForFunction(()=>window.HistoryVillages?.getData()?.geometryByCounty?.get('10019')?.status==='historical_reference');
 // Two North District original records receive independently proven historical references in this batch.
 const broad=JSON.parse(await readFile(new URL('../reports/research-handoffs/20261224-president2004-broad-ris-reference/proof.json',import.meta.url),'utf8')).counties['10019'];
 assert.equal(broad.mapsBefore,172);assert.equal(broad.mapsAfter,174);
 const added=Object.entries(broad.added).map(([id,row])=>[id,row.mapId]);
 assert.deepEqual(added,[['10:019:00:050:0080','10019050022'],['10:019:00:050:0081','10019050024']]);
 assert.deepEqual(await p.evaluate(()=>{const d=HistoryVillages.getData();return [d.units.length,d.matches.size,d.geometryByCounty.get('10019').exactElectionDayBoundary]}),[211,174,false]);
 assert.deepEqual(await p.evaluate(rows=>rows.map(([id])=>[id,HistoryVillages.getData().matches.get(id)?.id]),added),added);
 const west=await p.evaluate(()=>{const d=HistoryVillages.getData(),u=d.units.filter(x=>x.townCode==='10019040');return [u.length,u.filter(x=>d.matches.has(x.id)).length,d.matches.has('10:019:00:040:0035')]});
 assert.deepEqual(west,[23,22,false]);
 const u=s.units.find(x=>x.townCode==='10019040'&&x.originalReportingCode==='0026');await p.selectOption('#villageTownFilter',u.townCode);const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));
 assert.deepEqual(await p.evaluate(id=>HistoryVillages.getData().units.find(u=>u.id===id).votes,u.id),u.votes);
});


test('Presidential 2004 north Taipei original town reconciliation preserves Wugu overlapping original groups without village coloring',{timeout:90000},async t=>{
 const s=JSON.parse(await readFile(new URL('../assets/village-elections/2004-president-regional/10001.json',import.meta.url),'utf8'));
 const p=await pageFor(t,{width:1200,height:840},false);await p.goto(base+'#/history/president/2004/'+encodeURIComponent('台北县')+'?level=village&villageBallot=regional');
 await p.waitForFunction(()=>window.HistoryVillages?.getData()?.geometryByCounty?.get('10001')?.status==='historical_reference');
 const proof=JSON.parse(await readFile(new URL('../reports/research-handoffs/20261224-president2004-bracketed-map-supplement/proof.json',import.meta.url),'utf8')).counties['10001'];
 assert.equal(Object.keys(proof.added).length,114);assert.equal(proof.mapsBefore,115);assert.equal(proof.mapsAfter,229);
 const supplement=JSON.parse(await readFile(new URL('../reports/research-handoffs/20261224-president2004-wanli-zhongpu-reference/proof.json',import.meta.url),'utf8')).counties['10001'];
 assert.equal(Object.keys(supplement.added).length,9);assert.equal(supplement.mapsBefore,proof.mapsAfter);assert.equal(supplement.mapsAfter,238);
 const broad=JSON.parse(await readFile(new URL('../reports/research-handoffs/20261224-president2004-broad-ris-reference/proof.json',import.meta.url),'utf8')).counties['10001'];
 assert.equal(Object.keys(broad.added).length,142);assert.equal(broad.mapsBefore,supplement.mapsAfter);assert.equal(broad.mapsAfter,380);
 const addedWestNorth=[["10:001:00:010:0026","10001010021",[["president:2004:台北县:1:陈水扁",1353],["president:2004:台北县:2:连战",1201]],{"registered_voters":3178,"ballots_cast":2624,"valid_votes":2554,"invalid_votes":70}],["10:001:00:280:1007","10001280008",[["president:2004:台北县:1:陈水扁",218],["president:2004:台北县:2:连战",187]],{"registered_voters":560,"ballots_cast":427,"valid_votes":405,"invalid_votes":22}],["10:001:00:120:0833","10001120028",[["president:2004:台北县:1:陈水扁",159],["president:2004:台北县:2:连战",271]],{"registered_voters":612,"ballots_cast":451,"valid_votes":430,"invalid_votes":21}],["10:001:00:120:0834","10001120027",[["president:2004:台北县:1:陈水扁",121],["president:2004:台北县:2:连战",132]],{"registered_voters":338,"ballots_cast":263,"valid_votes":253,"invalid_votes":10}]];
 const oldReferenceShapeFile='assets/village-history/2011-01-01/10001-2008-reference.json',oldShapes=JSON.parse(await readFile(new URL('../'+oldReferenceShapeFile,import.meta.url),'utf8'));
 const preserved=await p.evaluate(({s,oldShapes,addedWestNorth})=>{const d=HistoryVillages.getData(),C=HistoryVillageCore,prior={...s};delete prior.westNorth2004HistoricalReference;const plan=C.shardGeometrySelection(d.registry,prior),f=C.usableVillageFeatures(prior,oldShapes),priorMatches=C.shardReferenceMatches(prior,f),priorGroups=C.shardCombinedReferences(prior,f),priorLocations=C.displayLocations(prior,plan,f,priorMatches,priorGroups,d.registry);return {counts:[d.units.length,d.matches.size,d.combined.size,d.displayOnly.size,d.geometryByCounty.get('10001').exactElectionDayBoundary],priorCounts:[priorMatches.size,priorGroups.size,priorLocations.size],priorExact:[...priorMatches].every(([id,x])=>JSON.stringify(d.matches.get(id))===JSON.stringify(x)),groupExact:JSON.stringify([...d.combined])===JSON.stringify([...priorGroups]),locationExact:JSON.stringify([...d.displayOnly])===JSON.stringify([...priorLocations]),newRows:[...d.matches].filter(([id])=>!priorMatches.has(id)).map(([id,x])=>{const u=d.units.find(y=>y.id===id);return [id,x.id,u.votes,u.statistics];}),newReferences:addedWestNorth.every(([id,g])=>!priorMatches.has(id)&&!priorGroups.has(id)&&!priorLocations.has(id)&&d.matches.get(id)?.id===g&&!d.matches.get(id).exactElectionDayBoundary)};},{s,oldShapes,addedWestNorth});
 assert.deepEqual(preserved,{counts:[1013,384,0,467,false],priorCounts:[380,0,467],priorExact:true,groupExact:true,locationExact:true,newRows:addedWestNorth,newReferences:true});
 for(const [id] of addedWestNorth){const shape=p.locator('#villageMap path[data-unit="'+id+'"]');await shape.waitFor();assert.notEqual(await shape.getAttribute('data-location-only'),'true');assert.equal(await shape.count(),1);const fill=await shape.getAttribute('fill');assert.ok(fill&&fill!=='none'&&fill!=='transparent');}
 const expected=Object.entries({...proof.added,...supplement.added,...broad.added}).map(([id,row])=>[id,row.mapId]);
 assert.deepEqual(await p.evaluate(rows=>rows.map(([id])=>[id,HistoryVillages.getData().matches.get(id)?.id]),expected),expected);
 const wanli=s.units.find(x=>x.nameOfficial==='萬里村'&&Object.hasOwn(supplement.added,x.id));assert.ok(wanli);await p.selectOption('#villageTownFilter',wanli.townCode);const wanliPath=p.locator('#villageMap path[data-unit="'+wanli.id+'"]');await wanliPath.waitFor();await wanliPath.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(wanli.name));assert.deepEqual(await p.evaluate(id=>HistoryVillages.getData().units.find(u=>u.id===id).votes,wanli.id),wanli.votes);await p.locator('#closeHistoryResult').click();
 const added=s.units.find(x=>x.nameOfficial==='祖田里'&&x.townOfficial==='土城市');
 assert.ok(added);await p.selectOption('#villageTownFilter',added.townCode);const addedPath=p.locator('#villageMap path[data-unit="'+added.id+'"]');await addedPath.waitFor();await addedPath.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();
 assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(added.name));assert.deepEqual(await p.evaluate(id=>HistoryVillages.getData().units.find(u=>u.id===id).votes,added.id),added.votes);await p.locator('#closeHistoryResult').click();
 const u=s.units.find(x=>x.nameOfficial==='八賢村'&&x.townOfficial==='三芝鄉');await p.selectOption('#villageTownFilter',u.townCode);const loc=p.locator('#villageMap path[data-unit="'+u.id+'"]');await loc.waitFor();await loc.focus();await p.keyboard.press('Enter');await p.locator('#historyResultDialog[open]').waitFor();assert.ok((await p.locator('#historyDialogTitle').innerText()).includes(u.name));assert.deepEqual(await p.evaluate(id=>HistoryVillages.getData().units.find(u=>u.id===id).votes,u.id),u.votes);
 await p.locator('#closeHistoryResult').click();const a=s.units.find(x=>x.originalReportingCode==='0852'),b=s.units.find(x=>x.originalReportingCode==='0853');await p.selectOption('#villageTownFilter',a.townCode);assert.equal(await p.locator('#villageMap path[data-unit="'+a.id+'"]').count(),0);assert.equal(await p.locator('#villageMap path[data-unit="'+b.id+'"]').count(),0);assert.deepEqual(await p.evaluate(ids=>ids.map(id=>{const d=HistoryVillages.getData(),u=d.units.find(v=>v.id===id);return [id,d.matches.has(id),d.combined.has(id),u.votes,u.statistics]}),[a.id,b.id]),[a,b].map(u=>[u.id,false,false,u.votes,u.statistics]));assert.ok((await p.locator('#villageResultsSection').innerText()).includes(a.name));assert.ok((await p.locator('#villageResultsSection').innerText()).includes(b.name));
});


// Regression: same historical county extent must have the same on-screen size
// at county and township granularity; labels, legend, zoom and exports stay functional.
test('Archive geographic maps share a compact frame and prefer full township names',{timeout:180000},async t=>{
 for(const viewport of [{width:1920,height:911},{width:390,height:844}]){
  const p=await pageFor(t,viewport,false),route=base+'#/history/president/2024/'+encodeURIComponent('高雄市');
  await p.goto(route+'?level=county');
  await p.waitForFunction(()=>window.History2022View?.routeSelection().level==='county'&&state.county==='高雄市'&&document.querySelectorAll('#regions path[data-region]').length===1);
  const measure=()=>p.evaluate(()=>{
   const svg=document.getElementById('map'),layer=document.getElementById('regions'),r=svg.getBoundingClientRect(),b=layer.getBBox(),m=layer.getScreenCTM(),a=new DOMPoint(b.x,b.y).matrixTransform(m),z=new DOMPoint(b.x+b.width,b.y+b.height).matrixTransform(m);
   const labels=[...svg.querySelectorAll('#labels text[data-label]')],indexed=[...document.querySelectorAll('#mapNumberKeyRows tr[data-region]')].map(n=>n.dataset.region);
   return {width:z.x-a.x,height:z.y-a.y,frameWidth:r.width,frameHeight:r.height,geometry:svg.getAttribute('viewBox'),names:labels.filter(n=>!n.hasAttribute('data-number-key')).length,ids:new Set([...labels.map(n=>n.dataset.label),...indexed]).size,official:layer.querySelectorAll('path[data-region]').length,legend:document.querySelectorAll('#legend').length,legendDocked:!!document.querySelector('#mapRailLegend>#legend'),overflow:document.documentElement.scrollWidth>innerWidth+1};
  });
  const county=await measure();assert.ok(county.legendDocked&&county.legend===1&&!county.overflow);
  if(await p.locator('#compactScope[aria-expanded=false]').isVisible())await p.locator('#compactScope').click();
  await p.locator('#historyScale').selectOption('town');
  await p.waitForFunction(()=>window.History2022View?.routeSelection().level==='town'&&document.querySelectorAll('#regions path[data-region]').length===38);
  const town=await measure();assert.ok(Math.abs(county.height-town.height)<2&&Math.abs(county.width-town.width)<2,'Same geographic outline should retain its fitted size');
  assert.ok(town.names>=(viewport.width>700?29:18),'Prefer actual names to index numbers');
  assert.equal(town.ids,38,'Every township remains locatable by name, number or index');
  assert.ok(town.legendDocked&&town.legend===1&&!town.overflow);
  if(viewport.width>700)assert.ok(town.height/town.frameHeight>.82);else assert.ok(town.width/town.frameWidth>.76);
  await p.locator('#zoomIn').click();await p.locator('#fit').click();assert.ok((await measure()).geometry.split(/\s+/).map(Number).every((n,i)=>Math.abs(n-Number(town.geometry.split(/\s+/)[i]))<.01));
  const exported=await p.evaluate(()=>{const d=new DOMParser().parseFromString(preparedExportSvg(),'image/svg+xml');return{legend:!!d.querySelector('[data-export-map-legend]'),regions:d.querySelectorAll('[data-region]').length}});
  assert.ok(exported.legend&&exported.regions>=38);
  if(viewport.width>700){
   await p.locator('.map-rail-toggle').first().click();
   await p.waitForFunction(()=>document.querySelector('#mapWithKey.map-legend-below #mapRailLegend>#legend'));
   assert.equal(await p.locator('#legend').count(),1);
  }
 }
});


test('Archive all twenty-two counties retain fitted extent and every township remains locatable',{timeout:180000},async t=>{
 const p=await pageFor(t,{width:1440,height:900},false);
 await p.goto(base+'#/history/president/2024');
 await p.waitForFunction(()=>window.History2022View?.office()==='president'&&document.querySelectorAll('#regions path[data-region]').length===22);
 const counties=await p.locator('#historyCounty option').evaluateAll(nodes=>nodes.map(x=>x.value).filter(Boolean));assert.equal(counties.length,22);
 const measure=()=>p.evaluate(()=>{const l=document.querySelector('#regions'),b=l.getBBox(),m=l.getScreenCTM(),a=new DOMPoint(b.x,b.y).matrixTransform(m),z=new DOMPoint(b.x+b.width,b.y+b.height).matrixTransform(m),labels=[...document.querySelectorAll('#labels text[data-label]')],ids=new Set([...labels.map(x=>x.dataset.label),...document.querySelectorAll('#mapNumberKeyRows tr[data-region]')].map(x=>typeof x==='string'?x:x.dataset.region));return {extent:Math.max(z.x-a.x,z.y-a.y),names:labels.filter(n=>!n.hasAttribute('data-number-key')).length,ids:ids.size,paths:l.querySelectorAll('path[data-region]').length,overflow:document.documentElement.scrollWidth>innerWidth+1};});
 let zones=0,printed=0;
 for(const county of counties){
  await p.locator('#historyScale').selectOption('district');await p.locator('#historyCounty').selectOption(county);
  await p.waitForFunction(c=>state.county===c&&state.level==='counties'&&document.querySelectorAll('#regions path[data-region]').length===1,county);
  const c=await measure();await p.locator('#historyScale').selectOption('town');
  await p.waitForFunction(c=>state.county===c&&state.level==='towns'&&document.querySelectorAll('#regions path[data-region]').length>=1,county);
  const town=await measure();assert.ok(!c.overflow&&!town.overflow,county);
  assert.equal(town.ids,town.paths,county+' every township has a name, number or clickable index entry');
  assert.ok(c.extent/town.extent>.82&&c.extent/town.extent<1.18,county+' no drastic default extent change');zones+=town.paths;printed+=town.names;
 }
 assert.equal(zones,368);assert.ok(printed>=340,'full place names should dominate reference indices');
});

test('Village multi-ballot export lays out equal effective labels and locally calibrated scale bars',{timeout:120000},async t=>{
 const page=await pageFor(t,{width:1440,height:900},false);
 await page.goto(base+'#/history/council/2026/台北市?level=village&villageBallot=all');
 await page.waitForFunction(()=>document.querySelectorAll('[data-village-ballot-map]').length===3&&window.HistoryVillages?.preparedSvg,{},{timeout:90000});
 const panels=await page.evaluate(()=>{
  const d=new DOMParser().parseFromString(window.HistoryVillages.preparedSvg(),'image/svg+xml');
  return [...d.querySelectorAll('[data-export-village-map]')].map(m=>{
   const scale=Number(m.getAttribute('width'))/Number(m.getAttribute('viewBox').split(' ')[2]);
   const b=m.querySelector('[data-decoration="scale-bar"]'),n=m.querySelector('[data-decoration="north-arrow"] text');
   return {fonts:[...m.querySelectorAll('text[data-label-tier]')].map(n=>Number(n.getAttribute('font-size'))*scale),north:Number(n.getAttribute('font-size')),length:Number(b.dataset.length),km:Number(b.dataset.distanceKm),step:Number(b.dataset.pixelsPerKm),scale,tileHeight:Number(m.closest('[data-export-ballot-tile]').getAttribute('height'))};
  });
 });
 assert.equal(panels.length,3);
 assert.ok(Math.abs(panels[0].tileHeight-panels[1].tileHeight-panels[2].tileHeight-20)<=5,JSON.stringify(panels));
 assert.equal(panels[0].km,2);assert.equal(panels[1].km,5);assert.equal(panels[2].km,5);assert.ok(Math.max(...panels.map(p=>p.length))-Math.min(...panels.map(p=>p.length))<8);
 for(const p of panels){assert.ok(p.fonts.length>0);assert.ok(p.fonts.every(f=>Math.abs(f-13)<.05));assert.equal(p.north,13);assert.ok(p.length>=70&&p.length<=174.001);assert.ok(Number.isInteger(p.km<1?Math.round(p.km*1000000)/1000:p.km));assert.ok(Math.abs(p.length-p.km*p.step)<1e-6)}
});

test('T1994 township partial source records are visible without fabricating votes or colors',async t=>{
 const page=await pageFor(t,{width:1440,height:920},false);
 await page.goto(base+'#/history/township/1994/'+encodeURIComponent('台南县')+'?level=town');
 await page.waitForFunction(()=>window.History2022View?.routeReady({office:'township',year:1994})&&document.querySelector('#historyCounty')?.value==='台南县',{},{timeout:90000});
 const partial=page.locator('#historyPartialTownshipReturns');
 await partial.waitFor({state:'visible'});
 assert.equal(await partial.evaluate(n=>n.open),true);
 const profile=partial.locator('tr').filter({hasText:'七股乡'}).filter({hasText:'19,927'}).first();
 await profile.waitFor({state:'visible'});
 assert.match(await profile.innerText(),/19,927\s+16,494\s+16,271\s+223\s+82\.77%/);
 assert.match(await profile.innerText(),/陈启明/);
 const candidate=partial.locator('tr').filter({hasText:'七股乡'}).filter({hasText:'陈启明'}).filter({hasText:'当选'}).first();
 assert.deepEqual(await candidate.locator('td').allTextContents(),['七股乡','—','陈启明','男','','—','—','当选']);
 assert.equal(await candidate.locator('.incumbent-tag').count(),0);
 assert.ok(await partial.locator('.incumbent-tag').count()>0,'partial archives use the same 现任 badge as complete rows');
 await page.locator('#historyViewCandidates').click();assert.equal(await profile.isVisible(),true);
 await page.locator('#historyViewOverview').click();assert.equal(await profile.isVisible(),true);
 await page.locator('#historyTownFocus').selectOption('七股乡');
 await page.waitForFunction(()=>History2022View.items().length===1&&History2022View.items()[0].name==='七股乡');
 assert.equal(await page.evaluate(()=>History2022View.comparisonRows().length),0);
 assert.equal(await partial.getByText('仁德乡',{exact:true}).count(),0);
 const feature=await page.evaluate(()=>{const f=History2022View.items()[0];History2022View.openRegion(f);return {id:f.id,name:f.name}});
 assert.equal(feature.name,'七股乡');
 assert.ok(['missing','unresolved'].includes(await page.locator('#regions path[data-region="'+feature.id+'"]').getAttribute('data-map-status')),'partial record must remain uncolored');
 const dialog=page.locator('#historyPartialTownshipDialog');await dialog.waitFor({state:'visible'});
 assert.match(await dialog.innerText(),/19,927/);assert.match(await dialog.innerText(),/陈启明/);
 assert.equal(await page.locator('#historyDialogRows tr').count(),0);
 assert.match(await page.locator('#historyDialogMessage').innerText(),/完整票表待核/);
 await page.locator('#closeHistoryResult').click();
 await page.locator('#historyCounty').selectOption('南投县');
 await page.waitForFunction(()=>document.querySelector('#historyPartialTownshipReturns')?.textContent.includes('南投县'));
 assert.equal(await partial.getByText('七股乡',{exact:true}).count(),0);
 assert.match(await partial.innerText(),/南投市|埔里镇/);
 await page.locator('#historyCounty').selectOption('花莲县');
 await page.waitForFunction(()=>document.querySelector('#historyPartialTownshipReturns')?.textContent.includes('光复乡'));
 assert.match(await partial.locator('tr').filter({hasText:'花莲市'}).filter({hasText:'68,793'}).first().innerText(),/68,793/,'mixed winner + profile record retains both tables');
 await page.locator('#historyCounty').selectOption('');
 await page.locator('#historyScale').selectOption('town');
 await page.locator('#historyTownFocus').selectOption(JSON.stringify(['台南县','七股乡']));
 await page.waitForFunction(()=>document.querySelector('#historyCounty').value==='台南县'&&document.querySelector('#historyTownFocus').value==='七股乡');
 assert.match(await partial.innerText(),/19,927/);
});

test('1994 township overview follows exact county totals and all-area scope without inventing votes',async t=>{
 const page=await pageFor(t,{width:1200,height:850},false);
 await page.goto(base+'#/history/township/1994/'+encodeURIComponent('苗栗县')+'?level=town');
 await page.waitForFunction(()=>window.History2022View?.routeReady({office:'township',year:1994})&&document.querySelector('#historyCounty')?.value==='苗栗县',{},{timeout:90000});
 await page.locator('#historyViewOverview').click();
 const expected={'苗栗县':['44','41','3'],'桃园县':['29','28','1'],'台中县':['53','49','4'],'彰化县':['55','53','2'],'台南县':['86','84','2']};
 for(const [county,counts] of Object.entries(expected)){
  if(county!=='苗栗县')await page.locator('#historyOverviewCounty').selectOption(county);
  await page.waitForFunction(county=>document.querySelector('#historyOverviewTitle')?.textContent.includes(county)&&window.HistoryWorkspace?.selectedOverviewScope()?.county===county,county);
  assert.equal(await page.locator('#historyCounty').inputValue(),county);
  assert.doesNotMatch(await page.locator('#historyOverviewDescription').innerText(),/未举行|没有举行/);
  const cards=await page.locator('#historyOverviewCards .history-overview-card').evaluateAll(xs=>Object.fromEntries(xs.map(x=>[x.querySelector('span')?.textContent,x.querySelector('strong')?.textContent])));
  assert.deepEqual([cards.候选人数,cards.男性候选人,cards.女性候选人],counts);
  const result=await page.evaluate(()=>HistoryWorkspace.result().contests.length);
  assert.equal(result,county==='彰化县'?6:0);
 }
 await page.locator('#historyOverviewScope').selectOption('all');
 await page.waitForFunction(()=>document.querySelector('#historyOverviewTitle')?.textContent.includes('所有县市')&&HistoryWorkspace.selectedOverviewScope().scope==='all');
 assert.equal(await page.locator('#historyCounty').inputValue(),'');
 assert.doesNotMatch(await page.locator('#historyOverviewDescription').innerText(),/未举行|没有举行/);
 await page.locator('#historyViewCandidates').click();
 await page.locator('#historyCounty').selectOption('桃园县');
 await page.locator('#historyViewOverview').click();
 await page.waitForFunction(()=>document.querySelector('#historyOverviewTitle')?.textContent.includes('桃园县')&&HistoryWorkspace.selectedOverviewScope().scope==='county');
 assert.match(await page.locator('#historyOverviewCards').innerText(),/29/);
 await page.locator('#historyOverviewCounty').selectOption('台北市');
 await page.waitForFunction(()=>document.querySelector('#historyOverviewTitle')?.textContent.includes('台北市'));
 assert.match(await page.locator('#historyOverviewCards').innerText(),/未举行选举/);
});

test('Yilan 2005 post-election events remain visible with official evidence on desktop and mobile',{timeout:180000},async t=>{
 for(const viewport of [{width:1200,height:900},{width:430,height:850}]){
  const page=await pageFor(t,viewport,false);await openHistory2022Fixture(page);
  await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022);
  await page.locator('#historyCoverageOpen').click();await page.locator('#historyCoverageOffice').selectOption('council');
  const cell=page.locator('#historyCoverageMatrix button[aria-label^="宜兰县 2005/2006 "]');
  await cell.waitFor({timeout:120000});await cell.click();
  const detail=page.locator('#historyCoverageDetail');await detail.getByText(/任内异动（不改变初次选举结果）/).waitFor();
  const shown=await detail.innerText();for(const wanted of ['刘石纯','7,498','2007-12-31','杨政诚','4,470','2008-01-29'])assert.ok(shown.includes(wanted),wanted);
  const source=detail.getByRole('link',{name:'台湾地区选举事务主管机构第375次会议原件（第2–4页）',exact:true});assert.equal(await source.count(),1);assert.equal(await source.getAttribute('href'),'https://web.cec.gov.tw/api/file/9db403a2-8f94-4ae6-8c39-3d2c3439485d.pdf#page=2');assert.ok(await source.isVisible());
  const initial=await page.evaluate(async()=>{const s=await HistoryLocal.loadCycle(2006,'council');return s.candidacies.filter(c=>c.contest_id==='2005-council:宜兰县:regional:第8选举区'&&['3','4'].includes(c.ballot_number)).map(c=>[c.ballot_number,c.votes,c.elected_official]).sort((a,b)=>Number(a[0])-Number(b[0]));});assert.deepEqual(initial,[['3',4470,false],['4',7498,true]]);
  await page.locator('#historyCoverageMatrix button[aria-label^="宜兰县 1998 "]').click();assert.equal(await detail.getByRole('link',{name:'台湾地区选举事务主管机构第375次会议原件（第2–4页）',exact:true}).count(),0);assert.doesNotMatch(await detail.innerText(),/2007-12-31.*2008-01-29/);
  await page.locator('#historyCoverageMatrix button[aria-label^="花莲县 2005/2006 "]').click();assert.equal(await detail.getByRole('link',{name:'台湾地区选举事务主管机构第375次会议原件（第2–4页）',exact:true}).count(),0);
 }
});


test('1991 archive detail displays verified list allocations while independent quota notice remains pending',{timeout:90000},async t=>{
 const p=await browser.newPage({viewport:{width:1280,height:900}});t.after(()=>p.close());const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'#/history/legislative/2026');await p.locator('#historyCoverageOpen').click();await p.locator('#historyCoverageOffice').selectOption('national-assembly');
 await p.locator('#historyCoverageMatrix button[aria-label^="所有县市 1991"]').click();const d=p.locator('#historyCoverageDetail'),heading=d.getByRole('heading',{name:'不分区及侨选政党席次（非地域票种）'});await heading.waitFor();
 assert.equal(await d.getByText('名单及妇保汇总暂不可用：',{exact:false}).count(),0);
 const panel=heading.locator('..'),table=panel.getByRole('table');
 assert.equal(await table.locator('tbody tr').count(),8);assert.match(await panel.innerText(),/160个提名位置、100席/);assert.match(await panel.innerText(),/不分区妇保8名、侨选2名/);assert.match(await panel.innerText(),/独立配额公告仍待核（0\/4）/);
 const rows=await table.locator('tbody tr').evaluateAll(rs=>rs.map(r=>Array.from(r.querySelectorAll('td'),x=>x.textContent.trim())));assert.equal(rows.reduce((n,r)=>n+Number(r[2]),0),160);assert.equal(rows.reduce((n,r)=>n+Number(r[3]),0),100);assert.deepEqual(rows.filter(r=>Number(r[3])>0).map(r=>Number(r[4])).sort((a,b)=>a-b),[1,1,2,6]);assert.ok(rows.filter(r=>Number(r[3])===0).every(r=>r[4]==='不适用'));
 assert.match(await d.innerText(),/表列219席，其中215席当选身份/);assert.match(await d.innerText(),/当届原始选区边界\s*0\/56/);assert.deepEqual(errors,[]);
});

test('2022 South township source audit preserves two official personal glyphs in the public browser',{timeout:150000},async t=>{
 const page=await pageFor(t,{width:1440,height:950},false);
 await page.goto(base+'#/history/township/2022?county='+encodeURIComponent('云林县')+'&view=candidates');
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022&&History2022View.office()==='township');
 await page.locator('#historyCoverageOpen').click();
 await page.locator('#historyCoverageOffice').selectOption('township');
 const detail=page.locator('#historyCoverageDetail');
 for(const [county,n] of [['云林县',54],['屏东县',94]]){
  const cell=page.locator('#historyCoverageMatrix button[aria-label^="'+county+' 2022 "]');
  await cell.waitFor({timeout:90000});await cell.click();
  await detail.getByText('来源核验：已核验 · 名录核验：已核验',{exact:true}).waitFor({timeout:30000});
  const checks=detail.locator('tr').filter({hasText:/完整名录与七项候选资料逐人核对|2022南部两县乡镇长原始逐候选人票表及身份三源复验|2022南部两县乡镇长四统计独立原表复验/});
  assert.equal(await checks.count(),3);assert.equal(await checks.locator('td[data-verified="true"]').count(),3);
  assert.match(await checks.filter({hasText:'完整名录与七项候选资料逐人核对'}).innerText(),new RegExp(n+' 条逐人记录.*'+n+' 条逐人记录.*已核实','s'));
 }
 await page.locator('#historyCoverageDialog').getByRole('button',{name:'关闭',exact:true}).click();
 for(const [county,correct,wrong,votes] of [['云林县','吕老乾','吕老干','6,471'],['屏东县','林碧乾','林碧干','2,964']]){
  await page.goto(base+'#/history/township/2022?county='+encodeURIComponent(county)+'&view=candidates');
  await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022&&History2022View.office()==='township');
  if(await page.locator('#historyCandidatesPanel').isHidden())await page.locator('#historyViewCandidates').click();
  await page.locator('#historySearch').fill(correct);
  const out=page.locator('#historyResults');assert.match(await out.innerText(),new RegExp(correct));assert.doesNotMatch(await out.innerText(),new RegExp(wrong));assert.ok((await out.innerText()).includes(votes));
 }
});

test('2018 mayor Lienchiang protected personal glyph retains verified public source audit',{timeout:150000},async t=>{
 const page=await pageFor(t,{width:1440,height:950},false);
 await page.goto(base+'#/history/mayor/2018?county='+encodeURIComponent('连江县')+'&view=candidates');
 await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2018&&History2022View.office()==='mayor');
 if(await page.locator('#historyCandidatesPanel').isHidden())await page.locator('#historyViewCandidates').click();
 await page.locator('#historySearch').fill('魏耀乾');
 const results=page.locator('#historyResults');assert.match(await results.innerText(),/魏耀乾/);assert.doesNotMatch(await results.innerText(),/魏耀干/);assert.match(await results.innerText(),/336/);
 await page.locator('#historyCoverageOpen').click();
 await page.locator('#historyCoverageOffice').selectOption('mayor');
 const cell=page.getByRole('button',{name:'马祖 2018 核心完整',exact:true});
 await cell.waitFor({timeout:90000});await cell.click();
 const detail=page.locator('#historyCoverageDetail');
 await detail.getByText('来源核验：已核验 · 名录核验：已核验',{exact:true}).waitFor({timeout:30000});
 const checks=detail.locator('tr').filter({hasText:/2018县市长原始逐候选人三源复验|2018县市长四项县级原始统计三源复验/});
 assert.equal(await checks.count(),2);assert.equal(await checks.locator('td[data-verified="true"]').count(),2);
});

test('2022 Nantou Renai candidate protected CEC glyph and historical source audit in both public entries',{timeout:150000},async t=>{
 for(const entry of ['index.html','map-v60.html']){
  const page=await pageFor(t,{width:1440,height:960},false);
  await page.goto(base+entry+'?probe=tascukan#/history/township/2022/'+encodeURIComponent('南投县')+'?level=county&metric=party&view=candidates');
  await page.waitForFunction(()=>window.History2022View?.snapshot()?.year===2022&&History2022View.office()==='township');
  const search=page.getByRole('searchbox',{name:'搜索候选人、地区或政党'});await search.waitFor({timeout:60000});await search.fill('塔斯竹');
  const row=page.getByRole('row').filter({hasText:'塔斯竹幹．武浪 Tascukan．Wran'});await row.waitFor({timeout:30000});
  const rowText=await row.innerText();assert.match(rowText,/1,227/);assert.match(rowText,/13.70%/);assert.doesNotMatch(rowText,/塔斯竹干/);
  await page.getByRole('button',{name:'数据完整度',exact:true}).click();
  const county=page.getByRole('button',{name:'南投县 2022 核心完整',exact:true});await county.waitFor({timeout:60000});await county.click();
  const detail=page.locator('#historyCoverageDetail');await detail.getByText('来源核验：已核验 · 名录核验：已核验',{exact:true}).waitFor({timeout:30000});
  const checks=detail.locator('tr').filter({hasText:/完整名录与七项候选资料逐人核对|2022四县乡镇长原始逐候选人票表及身份三源复验|2022四县乡镇长四统计独立原表复验/});
  assert.equal(await checks.count(),3);assert.equal(await checks.locator('td[data-verified="true"]').count(),3);
 }
});

test('RIS 2026 village official code is visible as independently sourced, not printed vote-table code or cross-year boundary',{timeout:120000},async t=>{
 const proofPath='sources/history-expansion/research/2026-ris-cec-official-village-code-467/evidence.json';
 const s=JSON.parse(await readFile(new URL('../assets/village-elections/2026-council-regional/10018.json',import.meta.url),'utf8'));
 const u=s.units.find(x=>x.id==='2026-11-28:council:10018:01:東區:東門里');assert.equal(u.sourceCode,'10018010005');
 const p=await pageFor(t,{width:1240,height:850},false);
 await p.goto(base+'#/history/council/2026/'+encodeURIComponent('新竹市')+'?level=village&villageBallot=regional');
 await p.waitForFunction(id=>window.HistoryVillages?.getData()?.units?.some(x=>x.id===id&&x.sourceCode==='10018010005'),u.id);
 await p.selectOption('#villageTownFilter',u.townCode);
 const map=p.locator('#villageMap path[data-unit="'+u.id+'"]');await map.waitFor();await map.focus();await p.keyboard.press('Enter');
 const dialog=p.locator('#historyResultDialog[open]');await dialog.waitFor();
 assert.match(await dialog.innerText(),/同期户政官方村里代码（台湾地区选举事务主管机构辖里核对） 10018010005/);
 assert.ok(!(await dialog.innerText()).includes('原始统计单元编码 10018010005'));
 assert.equal(await dialog.getByText('官方编码核验证据 ↗',{exact:true}).getAttribute('href'),proofPath);
 assert.deepEqual(await p.evaluate(id=>HistoryVillages.getData().units.find(u=>u.id===id).votes,u.id),u.votes);
 await p.locator('#closeHistoryResult').click();
 const [event]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'导出当前范围 CSV',exact:true}).click()]);
 const csv=await readFile(await event.path(),'utf8');assert.ok(csv.includes('10018010005'));assert.ok(csv.includes('同期户政官方村里代码（原票表未列码，已核对台湾地区选举事务主管机构辖里）'));
 await p.goto(base+'#/history/council/2026/'+encodeURIComponent('新竹市')+'?level=village&villageBallot=regional&villageTown='+encodeURIComponent(u.townCode)+'&villageUnit='+encodeURIComponent(u.id)+'&villageView=trends');
 await p.getByText('按当届原始编码和名称检索（编码缺失时仅为同名线索）；这不是历史区划同一性证据。历史边界同一性未经核实，不代表可直接比较。',{exact:true}).waitFor();
 assert.ok((await p.locator('#villageResultsSection').innerText()).includes('待核，不连接'));
});
