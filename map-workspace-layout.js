/* Responsive map-side data; never create a second copy of live index controls. */
(()=>{'use strict';
 const $=id=>document.getElementById(id),wide=matchMedia('(min-width: 1600px)'),desktop=matchMedia('(min-width: 1100px)');
 let preference=null,allParties=true;
 const allowed=()=>desktop.matches&&!document.body.classList.contains('comparison-embedded');
 const expanded=()=>allowed()&&(preference??wide.matches);
 const mobileLegendMode=()=>!desktop.matches&&!document.body.classList.contains('comparison-embedded')&&!document.body.classList.contains('history-mode')&&!document.body.classList.contains('analysis-mode')&&!document.body.classList.contains('by-election-mode')&&$('categoryFuture')?.getAttribute('aria-selected')==='true';
 const legendBelowMode=()=>mobileLegendMode()||(!expanded()&&!document.body.classList.contains('comparison-embedded')&&document.body.classList.contains('history-mode')&&!document.body.classList.contains('analysis-mode')&&!document.body.classList.contains('by-election-mode')&&(window.History2022View?.seatLegendDockMode?.()===true||typeof compactArchiveMap==='function'&&compactArchiveMap()));
 const create=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
 const root=$('mapWithKey'),index=$('mapNumberKey'),map=$('map'),legend=$('legend'),rail=create('aside','map-data-rail'),summary=create('section','map-rail-summary'),scope=create('p','map-rail-scope'),cards=$('historyOverviewCards'),cardHome=document.createComment('overview cards home'),detail=create('button','small-action map-rail-detail','查看选举概况 ↓'),more=create('button','small-action map-rail-more','展开全部指标'),partyMore=create('button','small-action map-rail-party-more','展开全部政党'),filterNotice=create('div','map-filter-notice'),clear=create('button','small-action','取消筛选');
 const legendSvg=document.createElementNS('http://www.w3.org/2000/svg','svg');legendSvg.id='mapRailLegend';legendSvg.setAttribute('role','group');legendSvg.setAttribute('aria-label','地图图例');
 rail.id='mapDataRail';rail.setAttribute('aria-label','地图数据栏');cards.before(cardHome);summary.append(create('h3','','选举概况'),scope,detail,more);partyMore.type='button';partyMore.hidden=true;partyMore.setAttribute('aria-controls','mapRailLegend');partyMore.setAttribute('aria-expanded','false');rail.append(summary,filterNotice,legendSvg,partyMore);root.append(rail);

 // The split is a presentation preference only, independent of saved election plans.
 const splitKey='island-map-rail-share-v1',splitters=new WeakMap();
 let railShare=null;
 try{const saved=localStorage.getItem(splitKey),value=Number(saved);if(saved!==null&&Number.isFinite(value)&&value>=0&&value<=1)railShare=value}catch{}
 function splitBounds(wrapper){
  const width=wrapper.clientWidth,available=Math.max(0,width-14);
  const min=Math.min(280,width*.42),max=Math.max(min,Math.min(width*.65,available-380));
  return {width,available,min,max};
 }
 function updateSplit(wrapper){
  const entry=splitters.get(wrapper);if(!entry)return;
  const {handle,side}=entry,open=wrapper.classList.contains('map-rail-open')&&allowed()&&!side.hidden;
  handle.hidden=!open;
  if(railShare===null)wrapper.style.removeProperty('--map-rail-width');
  else wrapper.style.setProperty('--map-rail-width',(railShare*100)+'%');
  if(!open){entry.finish();return}
  const {width,available,min,max}=splitBounds(wrapper);if(!width)return;
  const asMapPercent=right=>Math.round((available-right)/Math.max(1,available)*100);
  const actual=side.getBoundingClientRect().width;
  handle.setAttribute('aria-valuemin',String(asMapPercent(max)));
  handle.setAttribute('aria-valuemax',String(asMapPercent(min)));
  handle.setAttribute('aria-valuenow',String(asMapPercent(Math.min(max,Math.max(min,actual)))));
  handle.setAttribute('aria-valuetext','地图 '+asMapPercent(actual)+'%，数据栏 '+Math.round(actual/Math.max(1,available)*100)+'%');
 }
 function saveSplit(){try{if(railShare===null)localStorage.removeItem(splitKey);else localStorage.setItem(splitKey,String(railShare))}catch{}}
 function setRailWidth(wrapper,pixels){
  const {width,min,max}=splitBounds(wrapper);if(!width)return;
  railShare=Math.min(max,Math.max(min,pixels))/width;updateSplit(wrapper);
 }
 function mountSplitter(wrapper,side,mapId){
  const handle=create('div','map-rail-splitter');handle.hidden=true;handle.tabIndex=0;
  handle.setAttribute('role','separator');handle.setAttribute('aria-orientation','vertical');
  handle.setAttribute('aria-label','调整地图与数据栏宽度');handle.setAttribute('aria-controls',mapId+' '+side.id);
  handle.title='左右拖动调整宽度；双击恢复默认；也可使用方向键';
  side.before(handle);
  let pointer=null,frame=0,target=null,startX=0,startWidth=0;
  const flush=()=>{frame=0;if(target!==null){setRailWidth(wrapper,target);target=null}};
  function settled(){saveSplit();wrapper.dispatchEvent(new Event('island-map-split-settled'))}
  function finish(){
   if(pointer===null)return;
   const id=pointer;pointer=null;
   if(frame){cancelAnimationFrame(frame);flush()}
   wrapper.classList.remove('map-rail-resizing');
   if(handle.hasPointerCapture(id))handle.releasePointerCapture(id);
   settled();
  }
  handle.addEventListener('pointerdown',e=>{
   if(e.button!==0||pointer!==null||handle.hidden)return;
   e.preventDefault();handle.focus({preventScroll:true});pointer=e.pointerId;startX=e.clientX;startWidth=side.getBoundingClientRect().width;
   handle.setPointerCapture(pointer);wrapper.classList.add('map-rail-resizing');
  });
  handle.addEventListener('pointermove',e=>{if(e.pointerId!==pointer)return;target=startWidth+startX-e.clientX;if(!frame)frame=requestAnimationFrame(flush)});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(event,e=>{if(e.pointerId===pointer)finish()});
  function reset(){railShare=null;updateSplit(wrapper);settled()}
  handle.addEventListener('dblclick',e=>{e.preventDefault();reset()});
  handle.addEventListener('keydown',e=>{
   if(handle.hidden)return;
   const {min,max}=splitBounds(wrapper),current=side.getBoundingClientRect().width,step=e.shiftKey?80:24;
   let next;
   if(e.key==='ArrowLeft')next=current+step;else if(e.key==='ArrowRight')next=current-step;
   else if(e.key==='Home')next=max;else if(e.key==='End')next=min;
   else if(e.key==='Enter'){e.preventDefault();reset();return}else return;
   e.preventDefault();setRailWidth(wrapper,next);settled();
  });
  splitters.set(wrapper,{handle,side,finish});updateSplit(wrapper);
 }
 window.addEventListener('resize',()=>{for(const wrapper of document.querySelectorAll('.map-rail-open'))updateSplit(wrapper)});

 mountSplitter(root,rail,'canvas');
 const toggle=create('button','button quiet map-rail-toggle');toggle.type='button';toggle.setAttribute('aria-controls',rail.id);root.prepend(toggle);
 detail.type='button';detail.onclick=()=>{if(window.HistoryWorkspace?.selection().view!=='overview')$('historyViewOverview')?.click();$('historyResultSection')?.scrollIntoView({block:'start',behavior:'instant'})};
 more.type='button';more.setAttribute('aria-expanded','false');more.onclick=()=>{const open=summary.classList.toggle('map-rail-all-metrics');more.setAttribute('aria-expanded',String(open));more.textContent=open?'收起次要指标':'展开全部指标'};
 partyMore.onclick=()=>{allParties=!allParties;window.History2022View?.refreshLegend?.();refresh()};
 const filterLabel=create('span');filterNotice.setAttribute('role','status');filterNotice.hidden=true;clear.type='button';clear.onclick=()=>setHistoryParty('');filterNotice.append(filterLabel,clear);
 function setHistoryParty(party){const filter=$('historyResultParty');if(!filter||![...filter.options].some(o=>o.value===party))return;filter.value=party;filter.dispatchEvent(new Event('change',{bubbles:true}));syncHistoryParty()}
 let lastHistoryParty;
 function syncHistoryParty(){const party=document.body.classList.contains('history-mode')&&!document.body.classList.contains('by-election-mode')?$('historyResultParty')?.value||'':'';filterNotice.hidden=!party;filterLabel.textContent=party?'候选人筛选：'+party:'';for(const row of legend.querySelectorAll('[data-history-party-filter]')){row.setAttribute('role','button');row.setAttribute('aria-pressed',String(!!party&&row.dataset.historyPartyFilter===party))}if(party!==lastHistoryParty){lastHistoryParty=party;window.dispatchEvent(new CustomEvent('island-party-filter-change',{detail:party}));}}
 function backToMap(){(document.body.classList.contains('by-election-mode')?$('byElectionTitle'):document.querySelector('.map-topbar'))?.scrollIntoView({block:'start',behavior:'instant'})}
 const back=create('button','button quiet map-back-link','↑ 返回地图');back.type='button';back.onclick=backToMap;document.querySelector('#historyResultSection .history-result-heading')?.append(back);
 document.addEventListener('change',e=>{if(e.target.id==='historyResultParty')syncHistoryParty()});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&$('historyResultParty')?.value&&!document.body.classList.contains('by-election-mode'))setHistoryParty('')});
 function bindToggle(button){button.onclick=()=>{preference=!expanded();refresh();window.dispatchEvent(new Event('island-map-rail-change'))}}
 bindToggle(toggle);
 function configure(button,open,available){button.hidden=!available;button.textContent=open?'收起数据栏 ›':'‹ 展开数据栏';button.setAttribute('aria-expanded',String(open))}
 function refresh(){
  const historical=document.body.classList.contains('history-mode')&&!document.body.classList.contains('by-election-mode'),hasIndex=!!index&&!index.hidden,hasSummary=historical&&cards.dataset.hasOverview==='true'&&!$('canvas').classList.contains('history-loading'),frame=legend?.firstElementChild,box=frame?.localName==='rect'?['x','y','width','height'].map(k=>Number(frame.getAttribute(k))):null,hasLegend=!!box&&box.every(Number.isFinite)&&box[2]>0&&box[3]>0,available=allowed()&&(hasIndex||hasSummary||hasLegend)&&!document.body.classList.contains('analysis-mode')&&!document.body.classList.contains('by-election-mode'),open=available&&expanded();
  const dock=open&&hasSummary;summary.hidden=!dock;if(dock&&cards.parentElement!==summary)summary.insertBefore(cards,detail);else if(!dock&&cards.parentElement!==cardHome.parentElement)cardHome.after(cards);configure(toggle,open,available);const below=legendBelowMode()&&hasLegend;rail.hidden=!(open||below);root.classList.toggle('map-rail-open',open);root.classList.toggle('map-legend-below',below);updateSplit(root);
  const parent=open?rail:root;if(index&&index.parentElement!==parent)parent.append(index);
  // Move the original legend group rather than duplicating SVG ids, party links or listeners.
  // Export explicitly clones #legend by id, so its native coordinates stay intact.
  const sideLegend=(open||below)&&hasLegend;legendSvg.toggleAttribute('hidden',!sideLegend);
  const omitted=Number(legend.dataset.partyCollapseCount)||0;partyMore.hidden=!(sideLegend&&historical&&omitted>0);partyMore.setAttribute('aria-expanded',String(allParties));partyMore.textContent=allParties?'收起次要政党':'展开其余 '+omitted+' 个政党';
  if(sideLegend){legendSvg.setAttribute('viewBox',box.join(' '));legendSvg.setAttribute('width',box[2]);legendSvg.setAttribute('height',box[3]);legendSvg.style.aspectRatio=box[2]+' / '+box[3];}
  const legendParent=sideLegend?legendSvg:map;if(legend&&legend.parentElement!==legendParent)legendParent.append(legend);
  syncHistoryParty();refreshRailLegend();
 }
 function rateBar(value,color){const rate=Number(value);if(value==null||!Number.isFinite(rate)||rate<0||rate>100)return null;const track=create('div','map-stat-track'),fill=create('div','map-stat-fill');track.setAttribute('aria-hidden','true');fill.style.width=rate+'%';if(color)fill.style.backgroundColor=color;track.append(fill);return track}
 function metricCardState(label,value,group,separateBallots=false){
  const isRate=['投票率','有效率'].includes(label),primary=label!=='当选率'&&(['people','scope'].includes(group)||isRate||['选举人数','候选人数','当选人数'].includes(label)),unknown=['暂无资料','—','待核','统计待核'].includes(value);
  return {isRate,primary,unknown,separate:separateBallots&&isRate};
 }
 function decorateMetrics(node,{separateBallots=false,peopleNote=''}={}){
  let missing=false,extra=false;const missingFields=[];
  for(const card of node.querySelectorAll('.history-overview-card')){const value=card.querySelector('strong')?.textContent||'';const label=card.querySelector('span')?.textContent||'';const {primary,isRate,unknown,separate}=metricCardState(label,value,card.dataset.group,separateBallots);
  card.classList.toggle('map-rail-primary',primary);card.classList.toggle('map-rail-rate',isRate);card.classList.toggle('map-rail-separate',separate);card.classList.toggle('map-rail-missing',unknown);
  if(unknown&&!separate){missing=true;if(label)missingFields.push(label)}
  // Do not rewrite the original card text: these cards move into the full overview.
  // Keep a disclosure available for a secondary metric even if its value is unknown.
  if(!primary&&!separate)extra=true;
  if(!/^\d+(?:\.\d+)?%$/.test(value)||card.querySelector('.map-stat-track'))continue;const bar=rateBar(parseFloat(value));if(bar)card.append(bar)}
  node.querySelector('.map-rail-metric-note')?.remove();
  node.classList.toggle('map-rail-separated-ballots',separateBallots);
  const notes=[...(separateBallots?['投票统计按票种分别列示']:[]),...(missing?[missingFields.length?missingFields.join('、')+'待补或待核，详见选举概况':'部分统计待核']:[]),...(peopleNote?[peopleNote.replace(/。$/,'')]:[])];
  if(notes.length)node.append(create('p','map-rail-metric-note',notes.join('；')+'。'));
  return extra;
 }
 function updateOverview(data,title,options){scope.textContent=(title||'').replace('选举概况','');cards.dataset.hasOverview=String(!!data?.length);more.hidden=!decorateMetrics(cards,options);if(more.hidden){summary.classList.remove('map-rail-all-metrics');more.setAttribute('aria-expanded','false');more.textContent='展开全部指标'}refresh()}
 // A legend party is a shortcut to the existing exact-party filter, never a second filter state.
 function filterFromLegend(e){const row=e.target.closest?.('[data-history-party-filter]');if(!row||!legend.contains(row)||e.type==='keydown'&&!['Enter',' '].includes(e.key))return;const party=row.dataset.historyPartyFilter,select=$('historyResultParty');if(!select||![...select.options].some(o=>o.value===party))return;e.preventDefault();const old=select.value;if(window.HistoryWorkspace?.selection().view!=='candidates')$('historyViewCandidates')?.click();setHistoryParty(old===party?'':party)}
 map.addEventListener('dblclick',e=>{if(e.target.closest?.('[data-region],#legend,[data-label]'))return;const fitButton=$('fit');if(fitButton){e.preventDefault();fitButton.click()}});
 legend.addEventListener('click',filterFromLegend);legend.addEventListener('keydown',filterFromLegend);
 function attachBy(wrapper,side,button){
  mountSplitter(wrapper,side,'byElectionMapWithKey');
  const sync=()=>{const open=expanded();wrapper.classList.toggle('map-rail-open',open);side.hidden=!open;configure(button,open,allowed());updateSplit(wrapper)};
  bindToggle(button);sync();return sync;
 }
 const syncAll=()=>{refresh();window.dispatchEvent(new Event('island-map-rail-change'))};
 let lastLegendWidth=0,legendResizeFrame=0;
 function refreshRailLegend(){if(root.classList.contains('map-rail-resizing'))return;const width=rail.hidden?0:rail.clientWidth;if(width===lastLegendWidth)return;lastLegendWidth=width;cancelAnimationFrame(legendResizeFrame);legendResizeFrame=requestAnimationFrame(()=>{if(window.History2022View?.active()&&!document.body.classList.contains('by-election-mode'))window.History2022View.refreshLegend?.();else if(typeof renderLegend==='function'&&!document.body.classList.contains('by-election-mode')&&typeof data!=='undefined'&&data)renderLegend()})}
 // Rail width changes are caused by viewport resizing, rail refresh/toggle,
 // or the explicitly settled splitter. Avoid observing the element we move
 // legend nodes into, a resize-observer feedback loop in WebKit.
 window.addEventListener('resize',refreshRailLegend);
 root.addEventListener('island-map-split-settled',refreshRailLegend);
 wide.addEventListener('change',syncAll);desktop.addEventListener('change',syncAll);
 // Legend relocation and rail class changes resize observed elements.
 // Batch mutation-triggered writes in the next frame instead of mutating
 // the observed layout while the engine is delivering resize notifications.
 let refreshFrame=0;
 function scheduleRefresh(){if(!refreshFrame)refreshFrame=requestAnimationFrame(()=>{refreshFrame=0;refresh()})}
 new MutationObserver(scheduleRefresh).observe(document.body,{attributes:true,attributeFilter:['class']});
 if(index)new MutationObserver(scheduleRefresh).observe(index,{attributes:true,attributeFilter:['hidden']});
 new MutationObserver(scheduleRefresh).observe($('canvas'),{attributes:true,attributeFilter:['class']});
 if(legend)new MutationObserver(scheduleRefresh).observe(legend,{childList:true,subtree:true});
 window.IslandMapLayout={expanded,allowed,mobileLegendMode,legendBelowMode,refresh,updateOverview,decorateMetrics,rateBar,backToMap,attachBy,showAllParties:()=>allParties,indexParent:()=>root.classList.contains('map-rail-open')?rail:root,pageScrollWheel:()=>allowed()};
 refresh();
})();
