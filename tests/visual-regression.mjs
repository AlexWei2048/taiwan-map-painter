/* Pixel-level regression of real map and SVG export, across desktop/mobile.
 * Compare current checkout against the previous main revision; save all diff
 * images and per-scene metrics. No hand-generated or stale golden screenshots.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import {chromium} from 'playwright';
import {PNG} from 'pngjs';
import pixelmatch from 'pixelmatch';

const curr=process.env.VISUAL_CURRENT_URL||'http://127.0.0.1:8765/';
const prev=process.env.VISUAL_BASE_URL||'http://127.0.0.1:8766/';
const output=process.env.VISUAL_OUTPUT||'reports/visual-regression';
const desktop={width:1440,height:900},mobile={width:390,height:844};
const scenarios=[
 {id:'canvas-counties-desktop',viewport:desktop,kind:'free',layer:'county'},
 {id:'canvas-counties-mobile',viewport:mobile,kind:'free',layer:'county',captureWorkspace:true},
 {id:'canvas-islands-filled-desktop',viewport:desktop,kind:'free',layer:'county',fillIslands:true},
 {id:'canvas-islands-filled-mobile',viewport:mobile,kind:'free',layer:'county',fillIslands:true,captureWorkspace:true},
 {id:'canvas-kinmen-filled-mobile',viewport:mobile,kind:'free',layer:'county',county:'金门县',fillIslands:true},
 {id:'canvas-kinmen-320-mobile',viewport:{width:320,height:844},kind:'free',layer:'county',county:'金门县',fillIslands:true,captureWorkspace:true},
 {id:'canvas-islands-filled-export',viewport:desktop,kind:'free',layer:'county',fillIslands:true,export:true},
 {id:'canvas-long-note-export',viewport:desktop,kind:'free',layer:'county',longNote:true,export:true},
 {id:'council-taipei-desktop',viewport:desktop,kind:'free',layer:'council',county:'台北市'},
 {id:'town-kaohsiung-mobile',viewport:mobile,kind:'free',layer:'town',county:'高雄市'},
 {id:'free-overview-mobile',viewport:mobile,kind:'free',layer:'town'},
 {id:'free-taitung-mobile',viewport:mobile,kind:'free',layer:'town',county:'台东县'},
 {id:'history-2004-taipei-desktop',viewport:desktop,kind:'history',year:2004,county:'台北市'},
 {id:'history-2024-national-mobile',viewport:mobile,kind:'history',year:2024},
 {id:'history-2026-council-legend-mobile',viewport:mobile,kind:'history',office:'council',year:2026,captureWorkspace:true},
 {id:'history-2026-council-legend-desktop',viewport:desktop,kind:'history',office:'council',year:2026,captureWorkspace:true},
 {id:'early-1989-mayor-desktop',viewport:desktop,kind:'early',office:'mayor',year:1989},
 {id:'early-1989-legislative-desktop',viewport:desktop,kind:'early',office:'legislative',year:1989},
 {id:'early-1990-council-desktop',viewport:desktop,kind:'early',office:'council',year:1990},
 {id:'early-1989-province-desktop',viewport:desktop,kind:'early',office:'provincial-council',year:1989},
 {id:'early-1989-province-taipei-export',viewport:desktop,kind:'early',office:'provincial-council',year:1989,county:'台北县',export:true},
 {id:'early-1991-assembly-mobile',viewport:mobile,kind:'early',office:'national-assembly',year:1991,county:'台北市'},
 {id:'early-1990-township-mobile',viewport:mobile,kind:'early',office:'township',year:1990,county:'苗栗县'},
 {id:'canvas-export-svg-desktop',viewport:desktop,kind:'free',layer:'county',export:true},
 {id:'history-2004-export-desktop',viewport:desktop,kind:'history',year:2004,county:'台北市',export:true}
];
const browser=await chromium.launch({headless:true});
const results=[];
await fs.mkdir(output,{recursive:true});

async function capture(base,scenario,suffix){
 const context=await browser.newContext({viewport:scenario.viewport,deviceScaleFactor:1,
  locale:'zh-CN',timezoneId:'Asia/Taipei',reducedMotion:'reduce',colorScheme:'light'});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/history-access.js*',route=>route.fulfill({contentType:'application/javascript',
  body:'window.HistoryAccess={ready:Promise.resolve(true),canAccess:()=>true,notice:()=>{}};'}));
 try{
  const response=await page.goto(base,{waitUntil:'domcontentloaded',timeout:60000});
  if(response?.status()!==200)throw new Error('HTML status '+response?.status());
  await page.locator('#regions path[data-region]').first().waitFor({timeout:60000});
  if(scenario.kind==='free'){
   await page.locator('#categoryFuture').click();
   await page.locator('#'+scenario.layer+'Level').click();
   if(scenario.county)await page.locator('#county').selectOption(scenario.county);
   if(scenario.fillIslands)await page.evaluate(()=>{for(const [name,id] of [['澎湖县','blue'],['金门县','green'],['连江县','aqua']]){const f=data.counties.find(f=>(f.name||f.county)===name);if(f)state.fills.counties[f.id]=id}state.countyBorderWidth=5;render()});
  }else if(scenario.kind==='early'){
   await page.locator('#categoryHistory').click();
   await page.waitForFunction(()=>window.History2022View?.active()&&window.History2022View.routeReady(window.History2022View.routeSelection())&&!document.querySelector('#categoryHistory').hasAttribute('aria-busy'),null,{timeout:90000});
   if(await page.locator('#compactScope[aria-expanded=false]').isVisible())await page.locator('#compactScope').click();
   await page.locator('#historyOffice').selectOption(scenario.office);
   await page.waitForFunction(y=>[...document.querySelector('#historyYear').options].some(o=>Number(o.value)===y),scenario.year,{timeout:60000});
   await page.locator('#historyYear').selectOption(String(scenario.year));
   await page.waitForFunction(({office,year})=>window.HistoryEarlyWorkspace?.ready({office,year})&&document.querySelector('#earlyHistoryMap path[data-map-status]'),scenario,{timeout:60000});
   if(scenario.county){await page.locator('#historyCounty').selectOption(scenario.county);await page.waitForFunction(c=>window.HistoryEarlyWorkspace?.route()?.county===c&&document.querySelector('#earlyHistoryMap path[data-map-status]'),scenario.county,{timeout:60000});}
  }else if(scenario.kind==='history'){
   await page.locator('#categoryHistory').click();
   await page.waitForFunction(()=>window.History2022View?.active()&&window.History2022View.routeReady(window.History2022View.routeSelection())&&!document.querySelector('#categoryHistory').hasAttribute('aria-busy'),null,{timeout:90000});
   if(await page.locator('#compactScope[aria-expanded=false]').isVisible())await page.locator('#compactScope').click();
   await page.locator('#historyOffice').selectOption(scenario.office||'legislative');
   await page.locator('#historyYear').selectOption(String(scenario.year));
   await page.waitForFunction(({year,office})=>typeof History2022View!=='undefined'&&
    History2022View.office()===(office||'legislative')&&History2022View.snapshot()?.year===year,
    scenario,{timeout:60000});
   if(scenario.county)await page.locator('#historyCounty').selectOption(scenario.county);
   if(await page.locator('#compactScope[aria-expanded=true]').isVisible())await page.locator('#compactScope').click();
  }
  if(scenario.kind==='free')await page.waitForFunction(({layer,county})=>state.workspaceMode==='free'&&state.level===({county:'counties',town:'towns',council:'council'}[layer])&&state.county===(county||''),scenario);
  if(scenario.kind!=='early')await page.waitForFunction(()=>document.querySelectorAll('#regions path[data-region]').length>0
    &&document.querySelector('#mapLoadingStatus')?.hidden!==false,null,{timeout:60000});
  if(scenario.longNote)await page.evaluate(()=>{state.exportSettings.note='地图说明：边界与海岸线使用独立图层，长文本保留全部说明。'.repeat(15);});
  await page.evaluate(()=>document.fonts.ready);
  await page.addStyleTag({content:'*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}'});
  // Wait for lazy workspace navigation and actual map size to settle.
  await page.waitForFunction(()=>!document.querySelector('.workspace-categories [aria-busy="true"]'),null,{timeout:60000});
  await page.locator('#canvas').scrollIntoViewIfNeeded();
  await page.evaluate(async()=>{
   const node=document.querySelector('#canvas');let previous='',stableSince=performance.now();
   const start=stableSince;
   while(performance.now()-start<8000){
    await new Promise(requestAnimationFrame);
    const box=node.getBoundingClientRect(),key=[box.width,box.height,node.querySelector('#earlyHistoryMap')?.getAttribute('viewBox')||node.querySelector('#map')?.getAttribute('viewBox')].join('|');
    if(key!==previous){previous=key;stableSince=performance.now()}
    else if(performance.now()-stableSince>=350)return;
   }
   throw Error('Map dimensions did not stabilize before screenshot');
  });
  const layout=await page.evaluate(early=>{
   const countyNames=[...document.querySelectorAll('#earlyHistoryMap [data-early-county-label-layer] text')];
   const townNames=[...document.querySelectorAll('#earlyHistoryMap [data-early-town-label-layer] text,#earlyHistoryMap > g[pointer-events="none"] > text')].filter(n=>/[乡镇市区]$/.test(n.textContent.trim()));
   const names=early?(countyNames.length?countyNames:townNames):[...document.querySelectorAll('#labels [data-label]')];
   return {
   regions:document.querySelectorAll(early?'#earlyHistoryMap path[data-map-status]':'#regions path[data-region]').length,
   labels:names.length,
   ...(early?{placeNames:names.map(n=>n.textContent.trim())}:{}),
   outside:document.querySelectorAll(early?'#earlyHistoryMap [data-badge-placement="external"]':'#labels [data-placement="outside"]').length,
   mapReady:document.querySelector('#loadError')?.hidden===true,
   width:document.querySelector('#canvas')?.getBoundingClientRect().width,
   height:document.querySelector('#canvas')?.getBoundingClientRect().height,
   canvasClasses:[...document.querySelector('#canvas').classList],
   viewBox:document.querySelector(early?'#earlyHistoryMap':'#map')?.getAttribute('viewBox'),
   nonfinite:[...document.querySelectorAll(early?'#earlyHistoryMap text':'#labels text')].filter(t=>{
    const r=t.getBoundingClientRect();
    return ![r.x,r.y,r.width,r.height].every(Number.isFinite)
   }).length
  }},scenario.kind==='early');
  if(!layout.mapReady||!layout.regions||layout.nonfinite)throw Error('Map missing or invalid SVG geometry '+JSON.stringify(layout));
  let png;
  if(scenario.export){
   let svg;
   if(scenario.kind==='early'){
    const [file]=await Promise.all([page.waitForEvent('download'),page.locator('#exportSvg').evaluate(n=>n.click())]);
    svg=await fs.readFile(await file.path(),'utf8');
   }else svg=await page.evaluate(async()=>{await ensureExportMapReady();return preparedExportSvg()});
   const check=svg.match(/<svg[^>]*width="([0-9.]+)"[^>]*height="([0-9.]+)"/);
   if(!check||Number(check[1])<400||Number(check[2])<400)throw Error('Export dimensions invalid');
   const imageData=Buffer.from(svg).toString('base64');
   const preview=await context.newPage();
   await preview.setContent('<!DOCTYPE html><html><body style="padding:0;margin:0;background:white"><img alt="export-preview" style="display:block;width:900px;height:1100px;object-fit:contain" src="data:image/svg+xml;base64,'+imageData+'"></body></html>');
   await preview.locator('img').evaluate(el=>el.decode());
   png=await preview.locator('img').screenshot({animations:'disabled'});
   await preview.close();
   layout.exportDimensions=[Number(check[1]),Number(check[2])];
  }else{
   png=await page.locator(scenario.captureWorkspace?'#mapWithKey':'#canvas').screenshot({animations:'disabled',caret:'hide'});
  }
  if(errors.length)throw Error('Uncaught JavaScript error: '+errors.join('; '));
  const name=scenario.id+'-'+suffix+'.png';
  await fs.writeFile(path.join(output,name),png);
  return {png,layout,name};
 }finally{await context.close()}
}
function diffImages(before,after){
 const a=PNG.sync.read(before),b=PNG.sync.read(after);
 if(a.width!==b.width||a.height!==b.height)return{fraction:1,reason:'dimensions differ',
  before:[a.width,a.height],after:[b.width,b.height]};
 const pixels=a.width*a.height,delta=new PNG({width:a.width,height:a.height});
 const changed=pixelmatch(a.data,b.data,delta.data,a.width,a.height,{threshold:0.16,includeAA:false});
 return{fraction:changed/pixels,pixels,changed,diff:PNG.sync.write(delta),
  before:[a.width,a.height],after:[b.width,b.height]};
}
try{
 for(const scenario of scenarios){
  const item={id:scenario.id};
  try{
   const baseline=await capture(prev,scenario,'before'),current=await capture(curr,scenario,'after');
   const compare=diffImages(baseline.png,current.png);
   if(compare.diff)await fs.writeFile(path.join(output,scenario.id+'-diff.png'),compare.diff);
   item.changedFraction=+compare.fraction.toFixed(5);
   item.before=baseline.layout;item.after=current.layout;
   item.status=item.changedFraction>0.08?'significant-change':
    item.changedFraction>0.015?'review-change':'consistent';
   item.reason=compare.reason||'';
   // A missing region or broken export is always a regression even if visuals change intentionally.
   if(current.layout.regions<baseline.layout.regions*.85)item.status='geometry-regression';
   const expected=scenario.id==='early-1989-province-desktop'?'澎湖县 南投县 台南县 台东县 花莲县 高雄县 屏东县 台北县 台中县 宜兰县 嘉义县 云林县 苗栗县 桃园县 新竹县 彰化县 台南市 台中市 基隆市 新竹市 嘉义市'.split(' '):scenario.id==='early-1990-township-mobile'?'苗栗市 苑里镇 通霄镇 竹南镇 头份镇 后龙镇 卓兰镇 大湖乡 公馆乡 铜锣乡 南庄乡 头屋乡 三义乡 西湖乡 造桥乡 三湾乡 狮潭乡 泰安乡'.split(' '):null;
   if(expected&&[baseline.layout,current.layout].some(l=>l.regions!==expected.length||l.labels!==expected.length||expected.some(n=>!l.placeNames.includes(n)))){
    item.status='geometry-regression';item.reason='Historical region or exact place-name set differs from expected inventory';
   }
  }catch(error){item.status='capture-error';item.error=String(error?.stack||error).slice(0,700)}
  results.push(item);
  console.log('VISUAL_CHECK',JSON.stringify(item));
 }
}finally{await browser.close()}
await fs.writeFile(path.join(output,'summary.json'),JSON.stringify({
 comparedAgainst:'previous git main revision, not a self-comparison',scenes:results,
 interpretation:'Visual changes need review; missing geometry and capture errors fail CI.'
},null,2));
const severe=results.filter(x=>x.status==='capture-error'||x.status==='geometry-regression');
if(severe.length){console.error('Visual regression failures:',severe.map(x=>x.id));process.exitCode=1}
const changed=results.filter(x=>x.status==='significant-change'||x.status==='review-change');
if(changed.length)console.warn('Visual change review required:',changed.map(x=>x.id));
