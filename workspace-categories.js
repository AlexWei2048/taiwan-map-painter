'use strict';
(()=>{
 const $c=id=>document.getElementById(id);
 const future=$c('categoryFuture'),history=$c('categoryHistory'),analysis=$c('categoryAnalysis'),futureModes=$c('futureModes');
 if(!future||!history||!futureModes)return;
 const tabs={future,history,analysis};
 const tabList=[history,analysis,future].filter(Boolean);
 // Arrow keys move focus; Enter/Space activate the focused workspace.
 tabList.forEach((tab,i)=>tab.addEventListener('keydown',event=>{let next;if(event.key==='ArrowRight')next=(i+1)%tabList.length;else if(event.key==='ArrowLeft')next=(i+tabList.length-1)%tabList.length;else if(event.key==='Home')next=0;else if(event.key==='End')next=tabList.length-1;else return;event.preventDefault();tabList[next].focus()}));
 let group='future',navigation=0,transitioning=0;
 const busyRequests=new Map();
 // Store only validated query selections, never prediction data or open dialog state.
 const remembered={history:null,analysis:null};
 function currentRoute(){
  if(window.HistoryEarlyWorkspace?.active())return window.HistoryEarlyWorkspace.route();
  if(window.HistoryByElection?.active())return window.HistoryByElection.route();
  const view=window.History2022View;
  if(!view?.active())return null;
  const route=view.routeSelection();
  if(!view.routeReady(route)||$c('historyOffice').value!==route.office||Number($c('historyYear').value)!==route.year)return null;
  const {area,detailCounty,identity,detailDistrict,contest,...query}=route;
  return {...query,mode:'history',analysis:query.view==='trends'?(window.HistoryObservation?.tab()||'trends'):undefined};
 }
 function remember(){
  if(group==='future'||transitioning)return;
  const route=currentRoute();
  if(route)remembered[group]=route;
 }
 const baseKeys=['office','year','county','level','metric','electorate','focus','townFocus','candidateScope','candidate','party'];
 function sameBase(a,b){return !!a&&!!b&&baseKeys.every(k=>String(a[k]??'')===String(b[k]??''))}
 function forGroup(route,target){
  const next={...route,view:target==='analysis'?'trends':route.view==='trends'?'map':route.view||'map',analysis:target==='analysis'?(route.analysis||'trends'):undefined};
  if(target==='analysis'){delete next.nature;delete next.byContest;delete next.byTown}
  if(next.view!=='overview')for(const key of ['scope','overviewCounty','overviewArea'])delete next[key];
  if(next.view!=='trends')delete next.years;
  return next;
 }
 function notify(){window.dispatchEvent(new Event('site-route-change'))}

 function select(next){
  group=next;
  syncNature();
  for(const [key,tab] of Object.entries(tabs))if(tab){tab.classList.toggle('active',key===group);tab.setAttribute('aria-selected',String(key===group));tab.tabIndex=key===group?0:-1}
  futureModes.hidden=true;
  document.body.classList.toggle('analysis-mode',group==='analysis');
  if($c('analysisViews'))$c('analysisViews').hidden=group!=='analysis';
  if($c('analysisResultSection'))$c('analysisResultSection').hidden=group!=='analysis';
  if($c('historyControlTitle'))$c('historyControlTitle').textContent='选举与范围';
  if($c('mobileSettingsJump'))$c('mobileSettingsJump').textContent=group==='future'?'地图与设置':'筛选设置';
  if($c('mobileMapJump'))$c('mobileMapJump').textContent=group==='analysis'?'查看分析':'查看地图';
  if($c('mobileResultsJump')){$c('mobileResultsJump').hidden=group==='analysis';$c('mobileResultsJump').textContent=group==='history'?'结果列表':'地图填色'}
  const yearLabel=document.querySelector('label[for="historyYear"]');if(yearLabel)yearLabel.textContent=group==='analysis'&&window.HistoryObservation?.tab()==='trends'?'行政区划参照年份':'选举年份';
  const referenceHelp=$c('historyReferenceYearHelp');if(referenceHelp)referenceHelp.hidden=group!=='analysis'||window.HistoryObservation?.tab()!=='trends';
  const reset=$c('historyResetFilters');if(reset){const text=group==='analysis'&&window.HistoryObservation?.tab()!=='trends'?'重置地区':'重置地区与指标';reset.textContent=text;reset.title='保留选举类别与年份，'+text}
  const metricLabel=document.querySelector('label[for="historyMetric"]');if(metricLabel)metricLabel.textContent=group==='analysis'?'统计指标':'地图显示内容';
  const countyLabel=document.querySelector('label[for="historyCounty"]');if(countyLabel)countyLabel.textContent=group==='analysis'?'统计范围':'县市';
  const scaleLabel=document.querySelector('label[for="historyScale"]');if(scaleLabel)scaleLabel.textContent=group==='analysis'?'统计层级':'地图层级';
 }
 // Share the same controls and events across desktop and compact layouts.
 const filters=$c('historyControls'),toggle=document.createElement('button');
 toggle.id='compactScope';toggle.type='button';toggle.setAttribute('aria-controls','historyControls');
 filters.before(toggle);
 $c('historyAdvancedSettings')?.after($c('historyResetFilters'));
 const about=$c('siteAbout');
 if(about){
  const disclosure=document.createElement('details'),summary=document.createElement('summary');
  summary.textContent='关于本站';disclosure.className='spectrum-fold';
  about.before(disclosure);disclosure.append(summary,about);
  $c('aboutSiteTitle').hidden=true;
 }
 function compact(open){
  document.body.classList.toggle('scope-expanded',open);
  toggle.setAttribute('aria-expanded',String(open));
  const national=group==='analysis'&&window.HistoryObservation?.tab()==='trends'&&!$c('historyCounty')?.value&&$c('historyScale')?.value==='county';
  filters.classList.toggle('national-trends',national);
  const values=['historyYear','historyOffice','historyCounty','historyScale'].map(id=>$c(id)?.selectedOptions[0]?.textContent);
  if(national)values.shift();
  toggle.textContent=(open?'收起筛选':'筛选')+' · '+values.filter(Boolean).join(' · ');
 }
 compact(false);
 toggle.onclick=()=>compact(!document.body.classList.contains('scope-expanded'));
 filters.addEventListener('change',()=>requestAnimationFrame(()=>compact(document.body.classList.contains('scope-expanded'))));
 const refreshScope=()=>compact(document.body.classList.contains('scope-expanded'));
 for(const id of ['historyYear','historyOffice','historyCounty','historyScale'])new MutationObserver(refreshScope).observe($c(id),{childList:true});
 window.addEventListener('site-route-change',refreshScope);
 $c('mobileSettingsJump')?.addEventListener('click',()=>{if(group!=='future')compact(true)});
 for(const id of ['mobileMapJump','mobileResultsJump'])$c(id)?.addEventListener('click',()=>compact(false),true);
 const appearance=document.querySelector('.settings-panel .section-label');
 if(appearance){
  const button=document.createElement('button');button.type='button';button.className='button quiet appearance-toggle';
  const set=open=>{appearance.parentElement.classList.toggle('appearance-closed',!open);button.textContent=open?'收起':'展开';button.setAttribute('aria-expanded',String(open))};
  set(false);button.onclick=()=>set(button.getAttribute('aria-expanded')!=='true');appearance.append(button);
 }
 window.addEventListener('site-route-commit',refreshScope);
 function selectFuture(){navigation++;transitioning=0;select('future')}
 future.addEventListener('click',()=>{
  remember();
  window.HistoryByElection?.close();
  const wasHistory=window.History2022View?.active();
  selectFuture();
  // History already keeps a complete copy of the editable canvas state.
  // Restore it directly, without forcing prediction mode or creating undo entries.
  if(wasHistory)window.HistoryWorkspace?.deactivate?.();
  if(state.workspaceMode!=='free'||state.fillMode==='prediction')$c('workspaceFree').click();
  notify();
 });
 // Direct prediction/free buttons also need to capture the departing query before
 // the history module's capture-phase deactivation restores the canvas.
 for(const id of ['workspacePrediction','workspaceFree'])$c(id).addEventListener('click',remember,{capture:true});
 async function openHistory(route=null,isCurrent=()=>true,target=null){
  remember();
  const request=++navigation,desired=target||(route?.view==='trends'?'analysis':'history'),tab=tabs[desired]||history;
  transitioning=request;busyRequests.set(tab,request);tab.setAttribute('aria-busy','true');
  try{
   const view=await window.HistoryLoader.load();
   if(request!==navigation||!isCurrent())return false;
   const prior=currentRoute();
   // Fresh atlas entry uses the latest published local election; explicit links
   // and the visitor's own atlas selection retain priority.
   let destination=route||remembered[desired]||(desired==='history'?{mode:'history',office:'mayor',year:2026,county:'',level:'county',metric:'party',view:'map'}:prior?forGroup(prior,desired):null);
   // Archive and village rows use the overview adapters, never the modern trend denominator.
   let detail=null;
   if(desired==='analysis'&&destination){
    const {office,year,county,level,villageTown,villageUnit,villageBallot,electorate}=destination;
    const archive=window.HistoryElectionCatalog.archiveMap(office,Number(year));
    if(archive||(level==='village'&&destination.villageView!=='trends')){
     detail={mode:level==='village'?'village':'early',seed:{office,year:window.HistoryLocal.cycleYear(Number(year),office),county:county||'',town:villageTown||'',unit:villageUnit||'',ballot:villageBallot||electorate||''}};
     destination={mode:'history',office,year:archive?window.HistoryElectionCatalog.mapYears(office,window.HISTORY_2026_RESULTS_AVAILABLE===true).at(-1):year,county:'',view:'trends',analysis:'overview'};
    }
   }
   select(desired);
   if(desired==='history'&&destination?.nature==='by-election'&&!['president','governor','national-assembly','provincial-council'].includes(destination.office)){
    window.HistoryEarlyWorkspace?.close();
    await window.HistoryLoader.loadByElections();
    if(request!==navigation||!isCurrent())return false;
    if(!view.active())view.activate();
    await window.HistoryByElection.open(destination,()=>request===navigation&&isCurrent());
    if(request!==navigation||!isCurrent())return false;
    notify();return true;
   }
   window.HistoryByElection?.close();
   if(desired==='analysis'&&window.HistoryEarlyWorkspace?.active())window.HistoryEarlyWorkspace.close();
   if(destination&&(route||prior?.nature==='by-election'||!sameBase(prior,destination))){
    await view.restoreRoute(destination,()=>request===navigation&&isCurrent());
    if(request!==navigation||!isCurrent()||!view.routeReady(destination))return false;
   }else{
    if(!view.active())view.activate();
    window.HistoryWorkspace?.restoreRouteView?.(destination||{view:desired==='analysis'?'trends':'map'});
    if(destination?.view==='trends'&&destination.years!==undefined)window.HistoryTrendsUI?.restoreRouteYears?.(destination.years);
   }
   if(request!==navigation||!isCurrent())return false;
   if(detail)window.HistoryObservation.detailMode(detail.mode,detail.seed,false);
   else if(desired==='analysis'&&window.HistoryObservation?.tab()!==(destination?.analysis||'trends'))window.HistoryObservation?.choose(destination?.analysis||'trends',false);
   notify();
   return true;
  }catch(error){if(request===navigation)toast(error.message||'历史资料载入失败，请稍后重试')}
  finally{if(transitioning===request){transitioning=0;remember()}if(busyRequests.get(tab)===request){busyRequests.delete(tab);tab.removeAttribute('aria-busy')}}
 }
 window.SiteWorkspaceCategories={openHistory,group:()=>group};
 $c('historyResetFilters')?.addEventListener('click',async()=>{
  const route=currentRoute();if(!route||transitioning)return;
  if(window.History2022View?.villageActive()){
   window.HistoryVillages.restore({villageBallot:route.villageBallot});
   window.History2022View.setVillageRange();return;
  }
  const target={mode:'history',office:route.office,year:route.year,yearLabel:route.yearLabel,county:'',metric:'party',view:route.view,analysis:route.analysis,years:route.years};
  if(route.office==='legislative')target.electorate='all';
  else if(route.office==='council')target.electorate='all';
  const button=$c('historyResetFilters');button.disabled=true;
  try{if(await openHistory(target,()=>true,group))toast('已'+button.textContent+'，保留选举类别和年份')}
  finally{button.disabled=false}
 });
 $c('historyOpenTrends')?.addEventListener('click',()=>{
  const route=currentRoute();if(!route||transitioning)return;
  openHistory({...forGroup(route,'analysis'),analysis:'trends',years:undefined},()=>true,'analysis');
 });
 history.addEventListener('click',()=>openHistory());
 analysis?.addEventListener('click',()=>openHistory(null,()=>true,'analysis'));
 const nature=$c('historyNature'),office=$c('historyOffice');
 function syncNature(){if(!nature)return;$c('historyNatureBox').hidden=false;const regularOnly=['president','governor'].includes(office.value)||group==='analysis';nature.disabled=regularOnly;$c('historyNatureBox').hidden=regularOnly;if(regularOnly||!window.HistoryByElection?.active())nature.value='regular'}
 // Numeric early years use the normal query route.
 $c('historyYear')?.addEventListener('change',event=>{
  if(group!=='history'||window.HistoryByElection?.active())return;
  const year=Number(event.currentTarget.value),early=window.HistoryElectionCatalog.archiveMap(office.value,year);
  if(!early&&!window.HistoryEarlyWorkspace?.active())return;
  event.stopImmediatePropagation();
  openHistory({mode:'history',office:office.value,year,view:'map'},()=>true,'history');
 },true);
 nature?.addEventListener('change',()=>{
  if(nature.value==='by-election'){
   const target=office.value;
   if(['national-assembly','provincial-council'].includes(target)){
    nature.value='regular';window.HistoryCoverage?.openDialog({office:target,nature:'by-election'});return;
   }
   openHistory({mode:'history',office:target,nature:'by-election',year:null,view:'map'},()=>true,'history').then(ok=>{if(!ok)syncNature()});
  }else if(window.HistoryByElection?.active()){
   const target=office.value;
   openHistory({mode:'history',office:target,year:target==='legislative'?2024:2022,view:'map'});
  }
 });
 office?.addEventListener('change',event=>{
  if(window.HistoryByElection?.active()){
   event.stopImmediatePropagation();
   const target=office.value;
   openHistory(['president','governor','national-assembly','provincial-council'].includes(target)?{mode:'history',office:target,year:target==='provincial-council'?1994:target==='national-assembly'?2005:target==='governor'?1994:2024,view:'map'}:{mode:'history',office:target,nature:'by-election',year:null,view:'map'},()=>true,'history');
  }
  if(group==='history'&&window.HistoryEarlyWorkspace?.active()){
   event.stopImmediatePropagation();const target=office.value,ys=window.HistoryElectionCatalog.workspaceYears(target,window.HISTORY_2026_RESULTS_AVAILABLE===true),y=Number($c('historyYear').value);openHistory({mode:'history',office:target,year:ys.includes(y)?y:ys.at(-1),view:'map'},()=>true,'history');return;
  }
  syncNature();
 },true);
 window.addEventListener('site-route-change',syncNature);
 window.addEventListener('historysnapshotready',syncNature);
 syncNature();
 window.addEventListener('historyselectionchange',event=>{
  if(transitioning||group==='future'||window.HistoryByElection?.active()||!window.History2022View?.active())return;
  if(event.detail?.view==='trends')select('analysis');
  else if(group==='analysis')select('history');
  syncNature();
 });
 $c('workspacePrediction').addEventListener('click',selectFuture);
 $c('workspaceFree').addEventListener('click',selectFuture);
 select(document.documentElement.classList.contains('atlas-boot')||document.body.classList.contains('history-mode')?'history':'future');
})();
