/* Responsive map-side data; never create a second copy of live index controls. */
(()=>{'use strict';
 const $=id=>document.getElementById(id),wide=matchMedia('(min-width: 1600px)'),desktop=matchMedia('(min-width: 1100px)');
 let preference=null;
 const allowed=()=>desktop.matches&&!document.body.classList.contains('comparison-embedded');
 const expanded=()=>allowed()&&(preference??wide.matches);
 const create=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
 const root=$('mapWithKey'),index=$('mapNumberKey'),rail=create('aside','map-data-rail'),summary=create('section','map-rail-summary'),cards=create('div','map-rail-metrics'),detail=create('button','small-action','查看详细结果 ↓');
 rail.id='mapDataRail';rail.setAttribute('aria-label','地图数据栏');summary.append(create('h3','','选举概况'),cards,detail);rail.append(summary);root.append(rail);
 const toggle=create('button','button quiet map-rail-toggle');toggle.type='button';toggle.setAttribute('aria-controls',rail.id);root.prepend(toggle);
 detail.type='button';detail.onclick=()=>{$('historyViewOverview')?.click();$('historyResultSection')?.scrollIntoView({block:'start',behavior:'instant'})};
 function bindToggle(button){button.onclick=()=>{preference=!expanded();refresh();window.dispatchEvent(new Event('island-map-rail-change'))}}
 bindToggle(toggle);
 function configure(button,open,available){button.hidden=!available;button.textContent=open?'收起数据栏 ›':'‹ 展开数据栏';button.setAttribute('aria-expanded',String(open))}
 function refresh(){
  const historical=document.body.classList.contains('history-mode')&&!document.body.classList.contains('by-election-mode'),hasIndex=!!index&&!index.hidden,hasSummary=historical&&cards.childElementCount>0&&!$('canvas').classList.contains('history-loading'),available=allowed()&&(hasIndex||hasSummary)&&!document.body.classList.contains('analysis-mode')&&!document.body.classList.contains('by-election-mode'),open=available&&expanded();
  summary.hidden=!hasSummary;configure(toggle,open,available);rail.hidden=!open;root.classList.toggle('map-rail-open',open);
  const parent=open?rail:root;if(index&&index.parentElement!==parent)parent.append(index);
 }
 function updateOverview(data){const list=data||[];const key=JSON.stringify(list);if(cards.dataset.signature!==key){cards.dataset.signature=key;cards.replaceChildren(...list.map(c=>{const item=create('div','map-rail-metric');item.append(create('span','',c.label),create('strong','',c.value));item.title=c.detail||'';return item}))}refresh()}
 function attachBy(wrapper,side,button){
  const sync=()=>{const open=expanded();wrapper.classList.toggle('map-rail-open',open);side.hidden=!open;configure(button,open,allowed())};
  bindToggle(button);sync();return sync;
 }
 const syncAll=()=>{refresh();window.dispatchEvent(new Event('island-map-rail-change'))};
 wide.addEventListener('change',syncAll);desktop.addEventListener('change',syncAll);
 new MutationObserver(refresh).observe(document.body,{attributes:true,attributeFilter:['class']});
 if(index)new MutationObserver(refresh).observe(index,{attributes:true,attributeFilter:['hidden']});
 new MutationObserver(refresh).observe($('canvas'),{attributes:true,attributeFilter:['class']});
 window.IslandMapLayout={expanded,allowed,refresh,updateOverview,attachBy,indexParent:()=>root.classList.contains('map-rail-open')?rail:root,pageScrollWheel:()=>allowed()};
 refresh();
})();
