'use strict';
(()=>{
 const ids=['county','historyCounty','predictionRegion','predictionCountyPicker','historyFocus','historyTownFocus','historyCandidate','historyParty','localTownSelect','localCandidate','partyArchiveCounty','compareCounty'];
 const dialog=document.createElement('dialog');dialog.id='optionFinderDialog';dialog.className='option-finder-dialog';dialog.setAttribute('aria-labelledby','optionFinderTitle');
 dialog.innerHTML='<div class="finder-heading"><h2 id="optionFinderTitle">查找选项</h2><button type="button" id="optionFinderClose" class="button quiet">关闭</button></div><label for="optionFinderQuery">输入关键词</label><input type="search" id="optionFinderQuery" placeholder="输入关键词，空格分隔" autocomplete="off"><p id="optionFinderStatus" role="status"></p><div id="optionFinderResults" class="option-finder-results"></div>';
 document.body.append(dialog);
 const $f=id=>document.getElementById(id),query=$f('optionFinderQuery'),results=$f('optionFinderResults'),status=$f('optionFinderStatus');
 let select=null,trigger=null;
 const labelFor=s=>s.getAttribute('aria-label')||Array.from(s.labels||[],l=>{const copy=l.cloneNode(true);copy.querySelectorAll('select,input,textarea,button,datalist').forEach(n=>n.remove());return copy.textContent.trim()}).filter(Boolean).join(' ')||'选项';
 const usable=e=>!!(e?.isConnected&&!e.disabled&&!e.matches(':disabled')&&!e.closest('[hidden],[inert]')&&e.getClientRects().length);
 const eligible=s=>usable(s)&&!s.hasAttribute('data-election-fixed-choice');
 // Watch only the open finder's ancestry, including changes to a hidden or
 // inert container. The modal lives under body, outside those containers.
 const contextObserver=new MutationObserver(()=>{if(dialog.open&&!eligible(select))dialog.close()});
 function watchContext(s){contextObserver.disconnect();for(let n=s;n;n=n.parentElement)contextObserver.observe(n,{attributes:true,attributeFilter:['hidden','inert','disabled','class','style','data-election-fixed-choice'],childList:true})}
 const norm=s=>{const v=String(s||'');return (typeof simplify==='function'?simplify(v):v).replace(/臺/g,'台').replace(/縣/g,'县').replace(/\s+/g,'').toLowerCase()};
 function available(s){return [...s.options].filter(o=>{const group=o.closest('optgroup');return !o.disabled&&!o.hidden&&!group?.disabled&&!group?.hidden})}
 function chooseOption(target,option){
  if(!eligible(target)||!available(target).includes(option))return false;
  const index=Array.from(target.options).indexOf(option),changed=target.selectedIndex!==index;
  target.selectedIndex=index;dialog.close();
  if(changed)target.dispatchEvent(new Event('change',{bubbles:true}));
  return true;
 }
 function render(){if(!select)return;const terms=query.value.trim().split(/\s+/).map(norm).filter(Boolean),options=available(select).filter(o=>{const text=norm(o.textContent+' '+(o.closest('optgroup')?.label||''));return terms.every(term=>text.includes(term))});results.replaceChildren();status.textContent=options.length?'找到 '+options.length+' 项'+(options.length>120?'，显示前120项，请继续缩小范围。':''):'没有匹配项，请调整关键词。';
 for(const o of options.slice(0,120)){const b=document.createElement('button');b.type='button';b.className='option-finder-item';const group=o.closest('optgroup')?.label||'';b.textContent=group&&!norm(o.textContent).includes(norm(group))?group+' · '+o.textContent:o.textContent;b.setAttribute('aria-pressed',String(o.selected));b.onclick=()=>{if(!chooseOption(select,o)&&dialog.open&&!eligible(select))dialog.close()};results.append(b)}}
 function open(s,b){if(dialog.open||!eligible(s)||!available(s).length)return;select=s;trigger=b;$f('optionFinderTitle').textContent='查找'+(labelFor(s));query.value='';dialog.showModal();watchContext(s);render();query.focus()}
 query.addEventListener('input',render);
 const composing=e=>e.isComposing||e.keyCode===229;
 query.addEventListener('keydown',e=>{if(composing(e))return;if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();(e.key==='ArrowDown'?results.firstElementChild:results.lastElementChild)?.focus()}else if(e.key==='Enter'){e.preventDefault();if(results.childElementCount===1)results.firstElementChild.click()}});
 results.addEventListener('keydown',e=>{if(composing(e)||!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;const buttons=[...results.querySelectorAll('button')],i=buttons.indexOf(document.activeElement);if(i<0)return;e.preventDefault();if(e.key==='ArrowUp'&&i===0){query.focus();return}const next=e.key==='Home'?0:e.key==='End'?buttons.length-1:Math.min(buttons.length-1,Math.max(0,i+(e.key==='ArrowDown'?1:-1)));buttons[next]?.focus()});
 dialog.addEventListener('keydown',e=>{if(e.key==='Escape'&&!composing(e)&&dialog.open){e.preventDefault();e.stopPropagation();dialog.close()}},true);
 $f('optionFinderClose').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{if(!dialog.open){const b=trigger,target=select;contextObserver.disconnect();select=null;trigger=null;if(usable(b))b.focus({preventScroll:true});else if(usable(target))target.focus({preventScroll:true})}});
 const bindings=new Map();
 function bind(id){
  const s=$f(id),previous=bindings.get(id);
  if(previous?.select===s)return;
  if(previous){previous.observer.disconnect();previous.button.remove();bindings.delete(id);if(select===previous.select&&dialog.open)dialog.close()}
  if(!s)return;
  const b=document.createElement('button');b.type='button';b.className='option-finder-trigger';b.dataset.findSelect=id;b.textContent='查找选项';b.setAttribute('aria-label','查找'+labelFor(s));b.setAttribute('aria-haspopup','dialog');s.after(b);
  const update=()=>{
   b.hidden=s.disabled||s.matches(':disabled')||available(s).length<15||s.hasAttribute('data-election-fixed-choice');
   if(dialog.open&&select===s){
    if(!eligible(s)||!available(s).length)dialog.close();
    else{const focused=results.contains(document.activeElement);render();if(focused)query.focus()}
   }
  };
  b.onclick=()=>open(s,b);
  const observer=new MutationObserver(update);observer.observe(s,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','hidden','data-election-fixed-choice','inert','label']});
  bindings.set(id,{select:s,button:b,observer});update();
 }
 for(const id of ids)bind(id);
 // The historic township selector is created after the history bundle loads.
 // Restrict discovery to that existing control panel, not the entire document.
 const historyControls=$f('historyControls');
 if(historyControls)new MutationObserver(()=>bind('historyTownFocus')).observe(historyControls,{childList:true,subtree:true});
})();
