/* Responsive map-side data; never create a second copy of live index controls. */
(()=>{'use strict';
 const $=id=>document.getElementById(id),wide=matchMedia('(min-width: 1600px)'),desktop=matchMedia('(min-width: 1100px)');
 let preference=null;
 const allowed=()=>desktop.matches&&!document.body.classList.contains('comparison-embedded');
 const expanded=()=>allowed()&&(preference??wide.matches);
 const create=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
 const root=$('mapWithKey'),index=$('mapNumberKey'),map=$('map'),legend=$('legend'),rail=create('aside','map-data-rail'),summary=create('section','map-rail-summary'),scope=create('p','map-rail-scope'),cards=$('historyOverviewCards'),cardHome=document.createComment('overview cards home'),detail=create('button','small-action','查看详细结果 ↓');
 const legendSvg=document.createElementNS('http://www.w3.org/2000/svg','svg');legendSvg.id='mapRailLegend';legendSvg.setAttribute('role','group');legendSvg.setAttribute('aria-label','地图图例');
 rail.id='mapDataRail';rail.setAttribute('aria-label','地图数据栏');cards.before(cardHome);summary.append(create('h3','','选举概况'),scope,detail);rail.append(summary,legendSvg);root.append(rail);
 const toggle=create('button','button quiet map-rail-toggle');toggle.type='button';toggle.setAttribute('aria-controls',rail.id);root.prepend(toggle);
 detail.type='button';detail.onclick=()=>{$('historyViewOverview')?.click();$('historyResultSection')?.scrollIntoView({block:'start',behavior:'instant'})};
 function bindToggle(button){button.onclick=()=>{preference=!expanded();refresh();window.dispatchEvent(new Event('island-map-rail-change'))}}
 bindToggle(toggle);
 function configure(button,open,available){button.hidden=!available;button.textContent=open?'收起数据栏 ›':'‹ 展开数据栏';button.setAttribute('aria-expanded',String(open))}
 function refresh(){
  const historical=document.body.classList.contains('history-mode')&&!document.body.classList.contains('by-election-mode'),hasIndex=!!index&&!index.hidden,hasSummary=historical&&cards.dataset.hasOverview==='true'&&!$('canvas').classList.contains('history-loading'),frame=legend?.firstElementChild,box=frame?.localName==='rect'?['x','y','width','height'].map(k=>Number(frame.getAttribute(k))):null,hasLegend=!!box&&box.every(Number.isFinite)&&box[2]>0&&box[3]>0,available=allowed()&&(hasIndex||hasSummary||hasLegend)&&!document.body.classList.contains('analysis-mode')&&!document.body.classList.contains('by-election-mode'),open=available&&expanded();
  summary.hidden=!hasSummary;const dock=open&&hasSummary;if(dock&&cards.parentElement!==summary)summary.insertBefore(cards,detail);else if(!dock&&cards.parentElement!==cardHome.parentElement)cardHome.after(cards);configure(toggle,open,available);rail.hidden=!open;root.classList.toggle('map-rail-open',open);
  const parent=open?rail:root;if(index&&index.parentElement!==parent)parent.append(index);
  // Move the original legend group rather than duplicating SVG ids, party links or listeners.
  // Export explicitly clones #legend by id, so its native coordinates stay intact.
  const sideLegend=open&&hasLegend;legendSvg.toggleAttribute('hidden',!sideLegend);
  if(sideLegend){legendSvg.setAttribute('viewBox',box.join(' '));legendSvg.setAttribute('width',box[2]);legendSvg.setAttribute('height',box[3]);}
  const legendParent=sideLegend?legendSvg:map;if(legend&&legend.parentElement!==legendParent)legendParent.append(legend);
 }
 function rateBar(value,color){const rate=Number(value);if(value==null||!Number.isFinite(rate)||rate<0||rate>100)return null;const track=create('div','map-stat-track'),fill=create('div','map-stat-fill');track.setAttribute('aria-hidden','true');fill.style.width=rate+'%';if(color)fill.style.backgroundColor=color;track.append(fill);return track}
 function decorateMetrics(node){for(const card of node.querySelectorAll('.history-overview-card')){const value=card.querySelector('strong')?.textContent||'';if(!/^\d+(?:\.\d+)?%$/.test(value)||card.querySelector('.map-stat-track'))continue;const bar=rateBar(parseFloat(value));if(bar)card.append(bar)}}
 function updateOverview(data,title){scope.textContent=title||'';cards.dataset.hasOverview=String(!!data?.length);decorateMetrics(cards);refresh()}
 // A legend party is a shortcut to the existing exact-party filter, never a second filter state.
 function filterFromLegend(e){const row=e.target.closest?.('[data-history-party-filter]');if(!row||!legend.contains(row)||e.type==='keydown'&&!['Enter',' '].includes(e.key))return;const party=row.dataset.historyPartyFilter,select=$('historyResultParty');if(!select||![...select.options].some(o=>o.value===party))return;e.preventDefault();$('historyViewCandidates')?.click();const filter=$('historyResultParty');filter.value=filter.value===party?'':party;filter.dispatchEvent(new Event('change',{bubbles:true}));$('historyResultSection')?.scrollIntoView({block:'start',behavior:'instant'})}
 legend.addEventListener('click',filterFromLegend);legend.addEventListener('keydown',filterFromLegend);
 function attachBy(wrapper,side,button){
  const sync=()=>{const open=expanded();wrapper.classList.toggle('map-rail-open',open);side.hidden=!open;configure(button,open,allowed())};
  bindToggle(button);sync();return sync;
 }
 const syncAll=()=>{refresh();window.dispatchEvent(new Event('island-map-rail-change'))};
 wide.addEventListener('change',syncAll);desktop.addEventListener('change',syncAll);
 new MutationObserver(refresh).observe(document.body,{attributes:true,attributeFilter:['class']});
 if(index)new MutationObserver(refresh).observe(index,{attributes:true,attributeFilter:['hidden']});
 new MutationObserver(refresh).observe($('canvas'),{attributes:true,attributeFilter:['class']});
 if(legend)new MutationObserver(refresh).observe(legend,{childList:true,subtree:true});
 window.IslandMapLayout={expanded,allowed,refresh,updateOverview,decorateMetrics,rateBar,attachBy,indexParent:()=>root.classList.contains('map-rail-open')?rail:root,pageScrollWheel:()=>allowed()};
 refresh();
})();
