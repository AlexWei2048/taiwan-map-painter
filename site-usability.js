/* Verified 2026 entry and plan file picker. */
(()=>{'use strict';const $=id=>document.getElementById(id);
 $('loadProject')?.addEventListener('click',()=>{if($('planDialog').open)$('planDialog').close()});
 const dialog=$('siteResultsStatusDialog'),message=$('siteResultsStatus'),retry=$('siteResultsRetry');let pending=false;
 if(!dialog||!message||!retry)return;
 async function check(){if(pending)return;pending=true;retry.disabled=true;message.textContent='正在核实2026年结果发布状态…';if($('siteSearchDialog').open)$('siteSearchDialog').close();if(!dialog.open)dialog.showModal();try{const view=await window.HistoryLoader.load();const available=await view.check2026Availability();if(!dialog.open)return;if(available){dialog.close();const hash='#/history/mayor/2026?view=map';if(location.hash===hash)await window.SiteWorkspaceCategories.openHistory({mode:'history',office:'mayor',year:2026,view:'map'});else location.hash=hash;return}message.textContent=view.publicationCheckStatus()==='awaiting'?'2026年正式选举结果尚未发布。可重新检查，或明确选择查看2022年结果。':'暂时无法核实2026年结果发布状态，请重试。'}catch(e){message.textContent='资料暂未载入，请重新检查。'}finally{pending=false;retry.disabled=false}}
 for(const id of ['latestElectionLink','searchLatestElection'])$(id)?.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();check()},{capture:true});
 retry.onclick=check;$('siteResultsPast').onclick=()=>{dialog.close();const hash='#/history/mayor/2022?view=map';if(location.hash===hash)window.SiteWorkspaceCategories?.openHistory({mode:'history',office:'mayor',year:2022,view:'map'});else location.hash=hash};
})();

/* Never present old results while their replacement loads. */
(()=>{
 'use strict';
 const get=id=>document.getElementById(id);
 const status=get('historyLoadStatus'),canvas=get('canvas');
 if(!status||!canvas)return;
 const overlay=document.createElement('div');
 overlay.className='history-load-overlay';overlay.hidden=true;
 const message=document.createElement('p');message.tabIndex=-1;
 const retry=document.createElement('button');
 retry.className='button quiet';retry.type='button';retry.textContent='重试';retry.hidden=true;
 overlay.append(message,retry);canvas.append(overlay);
 const results=get('historyResultSection'),resultsJump=get('mobileResultsJump');
 const blockedControls=[get('map'),get('mapNumberKey'),results,resultsJump,
  get('skipMap'),get('returnParentMap'),get('returnTaiwanMap'),canvas.querySelector('.zoom-controls'),
  document.querySelector('.header-menu.export-menu'),document.querySelector('.regions-panel')].filter(Boolean);
 // Only the office and year selectors may remain interactive while their dependent data is stale.
 const dependentIds=['historyElectorate','historyScale','historyCounty','historyFocus','historyTownFocus','historyTownBoundaries','historyMetric','historyParty','historyCandidateScope','historyCandidate','historyResetFilters'];
 function dependentControls(){
  return dependentIds.flatMap(id=>[get(id),...document.querySelectorAll('label[for="'+id+'"], [data-find-select="'+id+'"]')]).filter(Boolean);
 }
 retry.onclick=()=>{
  message.focus({preventScroll:true});
  get('historyYear')?.dispatchEvent(new Event('change',{bubbles:true}));
 };
 function sync(){
  const current=status.textContent.trim();
  const archive=document.body.classList.contains('history-mode')&&!status.hidden;
  const busy=archive&&current.startsWith('正在'),failed=archive&&/载入失败|未能载入/.test(current);
  const blocked=busy||failed;
  const restoreFocus=!blocked&&overlay.contains(document.activeElement);
  canvas.classList.toggle('history-loading',blocked);
  if(restoreFocus)get('scopeTitle')?.focus({preventScroll:true});
  canvas.classList.toggle('history-load-error',failed);
  overlay.hidden=!blocked;
  retry.hidden=!failed;
  message.textContent=failed?'选举资料暂时无法载入。':'正在载入所选选举…';
  get('map')?.setAttribute('aria-busy',String(busy));
  const dependent=dependentControls();
  if(blocked&&dependent.some(element=>element===document.activeElement))get('historyYear')?.focus({preventScroll:true});
  for(const element of [...blockedControls,...dependent])element.toggleAttribute('inert',blocked);
  if(resultsJump)resultsJump.disabled=blocked;
 }
 new MutationObserver(sync).observe(status,{attributes:true,attributeFilter:['hidden'],childList:true,subtree:true,characterData:true});
 new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});
 // Township controls and option-finder buttons can be created after loading starts.
 const controls=get('historyControls');if(controls)new MutationObserver(sync).observe(controls,{childList:true,subtree:true});
 sync();
})();

/* Keep the current metric discoverable even when its optional settings are folded. */
(()=>{
 const advanced=document.getElementById('historyAdvancedSettings'),metric=document.getElementById('historyMetric'),summary=document.getElementById('historyAdvancedSummary');
 if(!advanced||!metric||!summary)return;
 const sync=()=>{const label=metric.selectedOptions[0]?.textContent||'';summary.textContent=label.length>13?label.slice(0,13)+'…':label;summary.title=label;if(document.body.classList.contains('comparison-embedded'))advanced.open=true;};
 document.addEventListener('change',sync);
 window.addEventListener('site-route-change',sync);
 new MutationObserver(sync).observe(metric,{childList:true,subtree:true,characterData:true});
 new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});
 sync();
})();
