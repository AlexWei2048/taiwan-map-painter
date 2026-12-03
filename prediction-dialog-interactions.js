/* Movable, four-corner-resizable election dialogs. */
(function(){
 'use strict';
 const PADDING=12;
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 const viewport=()=>({w:Math.max(280,window.innerWidth),h:Math.max(240,window.innerHeight)});
 const controllers=new WeakMap();
 function init(id,idealWidth,idealHeight=740){
  const dialog=document.getElementById(id);
  if(!dialog||dialog.classList.contains('floating-prediction-dialog'))return;
  dialog.classList.add('floating-prediction-dialog');
  const scroll=document.createElement('div');
  scroll.className='floating-dialog-scroll';
  while(dialog.firstChild)scroll.append(dialog.firstChild);
  const bar=document.createElement('div');
  bar.className='floating-dialog-drag';
  const move=document.createElement('button');
  move.type='button';move.className='floating-dialog-move';
  move.setAttribute('aria-label','移动窗口，使用方向键移动，按住标题栏空白处也可拖动');
  move.innerHTML='<span class="floating-dialog-grip" aria-hidden="true">⠿</span>';
  const dragHint=document.createElement('span');dragHint.textContent='按住标题栏空白处移动窗口';
  bar.append(move,dragHint);dragHint.className='floating-window-label';
  // Keep the coverage title and close form in the fixed drag bar.
  if(scroll.querySelector(':scope > .coverage-heading, :scope > .guestbook-header')){
   const heading=scroll.querySelector(':scope > .coverage-heading, :scope > .guestbook-header');
   if(heading){dragHint.remove();bar.append(...heading.children);heading.remove()}
  }
  // The close button belongs in the fixed header, never in the scrolling form.
  // Moving the existing DOM node retains its application close handler.
  const close=scroll.querySelector(':scope > .dialog-close');
  if(close)bar.append(close);
  const controls=document.createElement('div');controls.className='floating-window-controls';
  const command=(label,glyph)=>{const b=document.createElement('button');b.type='button';b.className='floating-window-command';b.setAttribute('aria-label',label);b.title=label;b.textContent=glyph;controls.append(b);return b};
  const minimize=command('最小化窗口','−'),maximize=command('最大化窗口','□');
  if(!close&&!bar.querySelector('form[method="dialog"]')){const dismiss=command('关闭窗口','×');dismiss.addEventListener('click',()=>requestClose())}
  bar.insertBefore(controls,close||Array.from(bar.children).find(c=>c.matches('form[method="dialog"]')||c.querySelector('form[method="dialog"]'))||null);
  dialog.append(bar,scroll);
  const handles={};
  for(const corner of ['nw','ne','sw','se']){
   const el=document.createElement('button');
   el.type='button';
   el.className='floating-dialog-corner';
   el.dataset.dialogResize=corner;
   const names={nw:'左上角',ne:'右上角',sw:'左下角',se:'右下角'};
   el.setAttribute('aria-label',names[corner]+'：拖动调整窗口大小，方向键微调');
   dialog.append(el);
   handles[corner]=el;
  }
  let frame=null;
  let pending=null,minimized=false,maximized=false,restoreFrame=null,minFrame=null,minWasMaximized=false;
  function requestClose(){const ev=new Event('cancel',{cancelable:true});if(dialog.dispatchEvent(ev))dialog.close()}
  function minSize(){
   const v=viewport();
   return{w:Math.min(420,v.w-2*PADDING),h:Math.min(280,v.h-2*PADDING)};
  }
  function constrain(next){
   const v=viewport(),min=minSize(),maxW=v.w-2*PADDING,maxH=v.h-2*PADDING;
   const w=clamp(next.w,min.w,maxW),h=minimized?Math.min(50,maxH):clamp(next.h,min.h,maxH);
   return{x:clamp(next.x,PADDING,v.w-PADDING-w),y:clamp(next.y,PADDING,v.h-PADDING-h),w,h};
  }
  function paint(next){
   frame=constrain(next);
   dialog.style.left=frame.x+'px';
   dialog.style.top=frame.y+'px';
   dialog.style.width=frame.w+'px';
   dialog.style.height=frame.h+'px';
  }
  function initial(){
   const v=viewport(),w=Math.min(idealWidth,v.w-2*PADDING),h=Math.min(idealHeight,v.h-2*PADDING);
   return{x:(v.w-w)/2,y:(v.h-h)/2,w,h};
  }
  paint(initial());
  function syncControls(){
   dialog.classList.toggle('is-window-minimized',minimized);dialog.classList.toggle('is-window-maximized',maximized);
   scroll.inert=minimized;scroll.hidden=minimized;
   minimize.textContent=minimized?'▣':'−';minimize.setAttribute('aria-label',minimized?'还原窗口':'最小化窗口');minimize.title=minimize.getAttribute('aria-label');
   maximize.textContent=maximized?'❐':'□';maximize.setAttribute('aria-label',maximized?'还原窗口大小':'最大化窗口');maximize.title=maximize.getAttribute('aria-label');
  }
  function restore(){if(!minimized)return;minimized=false;maximized=minWasMaximized;minWasMaximized=false;const v=viewport();paint(maximized?{x:PADDING,y:PADDING,w:v.w-2*PADDING,h:v.h-2*PADDING}:minFrame||initial());minFrame=null;syncControls()}
  function full(){restore();if(maximized){maximized=false;paint(restoreFrame||initial());restoreFrame=null}else{restoreFrame={...frame};maximized=true;const v=viewport();paint({x:PADDING,y:PADDING,w:v.w-2*PADDING,h:v.h-2*PADDING})}syncControls()}
  minimize.onclick=()=>{if(minimized){restore();return}minFrame={...frame};minWasMaximized=maximized;minimized=true;maximized=false;paint({...frame,h:50});syncControls();minimize.focus()};
  maximize.onclick=full;
  controllers.set(dialog,{restore});
  // Each corner controls its two adjacent edges. The opposite corner stays put.
  function resized(start,corner,dx,dy){
   const min=minSize(),v=viewport();
   let x=start.x,y=start.y,right=start.x+start.w,bottom=start.y+start.h;
   if(corner.includes('w'))x=clamp(start.x+dx,PADDING,right-min.w);
   if(corner.includes('e'))right=clamp(right+dx,x+min.w,v.w-PADDING);
   if(corner.includes('n'))y=clamp(start.y+dy,PADDING,bottom-min.h);
   if(corner.includes('s'))bottom=clamp(bottom+dy,y+min.h,v.h-PADDING);
   return{x,y,w:right-x,h:bottom-y};
  }
  function stop(){
   if(!pending)return;
   const {target,pointerId,move,end}=pending;
   target.removeEventListener('pointermove',move);
   target.removeEventListener('pointerup',end);
   target.removeEventListener('pointercancel',end);
   target.removeEventListener('lostpointercapture',end);
   if(target.hasPointerCapture(pointerId))target.releasePointerCapture(pointerId);
   pending=null;
  }
  function pointerStart(event,mode,corner){
   if(pending||(event.pointerType==='mouse'&&event.button!==0))return;
   if(!dialog.open||maximized||mode==='resize'&&minimized)return;
   // Clicking the close control must not start a drag or cancel its click.
   if(mode==='drag'&&event.target.closest('button, a, input, select, textarea')&&!event.target.closest('.floating-dialog-move'))return;
   event.preventDefault();
   const target=event.currentTarget,pointerId=event.pointerId;
   const origin={...frame},x=event.clientX,y=event.clientY;
   const move=e=>{
    if(e.pointerId!==pointerId)return;
    const dx=e.clientX-x,dy=e.clientY-y;
    if(mode==='drag')paint({...origin,x:origin.x+dx,y:origin.y+dy});
    else paint(resized(origin,corner,dx,dy));
   };
   const end=e=>{if(e.pointerId===pointerId)stop()};
   pending={target,pointerId,move,end};
   target.addEventListener('pointermove',move);
   target.addEventListener('pointerup',end);
   target.addEventListener('pointercancel',end);
   target.addEventListener('lostpointercapture',end);
   target.setPointerCapture(pointerId);
  }
  bar.addEventListener('pointerdown',e=>pointerStart(e,'drag'));
  for(const [corner,handle]of Object.entries(handles)){
   handle.addEventListener('pointerdown',e=>pointerStart(e,'resize',corner));
   handle.addEventListener('keydown',e=>{
    const keys={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if(!keys[e.key]||minimized||maximized)return;
    e.preventDefault();
    const step=e.shiftKey?30:10,[dx,dy]=keys[e.key];
    paint(resized(frame,corner,dx*step,dy*step));
   });
  }
  move.addEventListener('keydown',e=>{
   const keys={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
   if(!keys[e.key]||maximized)return;
   e.preventDefault();
   const step=e.shiftKey?30:10,[dx,dy]=keys[e.key];
   paint({...frame,x:frame.x+dx*step,y:frame.y+dy*step});
  });
  bar.addEventListener('dblclick',e=>{if(!e.target.closest('button,form'))full()});
  window.addEventListener('resize',()=>{if(maximized){const v=viewport();paint({x:PADDING,y:PADDING,w:v.w-2*PADDING,h:v.h-2*PADDING})}else paint(frame||initial())});
  // A focused search input consumes the browser's native Escape default.
  // Handle it explicitly so all election dialogs close consistently.
  dialog.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&dialog.open&&!e.isComposing){
    e.preventDefault();e.stopPropagation();requestClose();
   }
  },true);
  dialog.addEventListener('close',()=>{stop();restore()});
  const title=dialog.getAttribute('aria-labelledby')&&document.getElementById(dialog.getAttribute('aria-labelledby'));
  if(title){const update=()=>{const label=title.textContent.trim()||'选举资料';if(dragHint.isConnected){dragHint.textContent=label;dragHint.title=label}else title.title=label};update();new MutationObserver(update).observe(title,{subtree:true,childList:true,characterData:true})}
  const titleIds={predictionDialog:'predictionDialogTitle',localDialog:'localDialogTitle',historyResultDialog:'historyDialogTitle',historyCoverageDialog:'historyCoverageTitle'},focusTitle=document.getElementById(titleIds[id]);
  if(focusTitle){dialog.setAttribute('aria-labelledby',focusTitle.id);focusTitle.tabIndex=-1;focusTitle.setAttribute('autofocus','')}
 }
 const widths={predictionDialog:[920,740],localDialog:[850,740],historyResultDialog:[960,740],historyCoverageDialog:[1120,740],siteSearchDialog:[1080,740],regionArchiveDialog:[1040,740],partyArchiveDialog:[1080,740],historyCompareDialog:[1120,740],directoryDialog:[1000,740],planDialog:[840,700],voteDialog:[880,660],voteImportDialog:[620,480],resetChoiceDialog:[520,320],confirmDialog:[520,280],siteResultsStatusDialog:[560,360],guestbookDialog:[840,700],guestbookAdminDialog:[1040,740]};
 for(const d of document.querySelectorAll('dialog[id]'))init(d.id,...(widths[d.id]||[840,650]));
 window.IslandWindows={restore:dialog=>controllers.get(dialog)?.restore()};
 // The index is an in-flow panel by default; dragging detaches it without touching the map data.
 function attachIndex(index){const heading=index?.querySelector('.map-number-key-heading');
 if(index&&heading&&!index.dataset.indexWindowAttached){index.dataset.indexWindowAttached='true';
  const tools=document.createElement('div');tools.className='index-window-controls';
  const button=(label,symbol)=>{const b=document.createElement('button');b.type='button';b.className='floating-window-command';b.title=label;b.setAttribute('aria-label',label);b.textContent=symbol;tools.append(b);return b};
  const mini=button('最小化行政区索引','−'),expand=button('放大行政区索引','□'),dock=button('恢复索引原位','↩');heading.append(tools);
  const handle=document.createElement('button');handle.type='button';handle.className='index-resize-handle';handle.title='拖动调整索引大小';handle.setAttribute('aria-label','调整行政区索引大小');index.append(handle);
  let frame=null,collapsed=false,fullFrame=null,drag=null;
  const scroll=index.querySelector('.map-number-key-scroll');
  function draw(r){const v=viewport(),w=clamp(r.w,Math.min(260,v.w-24),v.w-24),h=clamp(r.h,Math.min(130,v.h-24),v.h-24);frame={x:clamp(r.x,12,v.w-12-w),y:clamp(r.y,12,v.h-12-(collapsed?52:h)),w,h};index.classList.add('index-window-floating');for(const [key,value] of Object.entries(frame))index.style.setProperty('--index-'+key,value+'px')}
  function current(){const r=index.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:Math.max(150,r.height)}}
  function reset(){frame=null;fullFrame=null;index.classList.remove('index-window-floating');for(const k of ['x','y','w','h'])index.style.removeProperty('--index-'+k)}
  function toggle(){collapsed=!collapsed;index.classList.toggle('index-window-minimized',collapsed);scroll.inert=collapsed;mini.textContent=collapsed?'▣':'−';mini.title=collapsed?'还原行政区索引':'最小化行政区索引';mini.setAttribute('aria-label',mini.title);if(frame)draw(frame)}
  mini.onclick=toggle;dock.onclick=()=>{if(collapsed)toggle();reset()};expand.onclick=()=>{if(collapsed)toggle();if(fullFrame){const prev=fullFrame;fullFrame=null;if(prev.docked)reset();else draw(prev)}else{fullFrame={...(frame||current()),docked:!frame};const v=viewport();draw({x:12,y:12,w:v.w-24,h:v.h-24})}};
  function start(e,resize){if(e.button!==0||!resize&&e.target.closest('button'))return;e.preventDefault();const target=e.currentTarget,origin=frame||current(),x=e.clientX,y=e.clientY;draw(origin);fullFrame=null;drag={target,id:e.pointerId};target.setPointerCapture(e.pointerId);
   const moving=m=>{if(m.pointerId!==e.pointerId)return;const dx=m.clientX-x,dy=m.clientY-y;draw(resize?{...origin,w:origin.w+dx,h:origin.h+dy}:{...origin,x:origin.x+dx,y:origin.y+dy})};
   const stop=m=>{if(m.pointerId!==e.pointerId)return;target.removeEventListener('pointermove',moving);target.removeEventListener('pointerup',stop);target.removeEventListener('pointercancel',stop);target.removeEventListener('lostpointercapture',stop);drag=null};
   target.addEventListener('pointermove',moving);target.addEventListener('pointerup',stop);target.addEventListener('pointercancel',stop);target.addEventListener('lostpointercapture',stop)
  }
  heading.addEventListener('pointerdown',e=>start(e,false));handle.addEventListener('pointerdown',e=>start(e,true));handle.addEventListener('keydown',e=>{const k={ArrowLeft:[-20,0],ArrowRight:[20,0],ArrowUp:[0,-20],ArrowDown:[0,20]}[e.key];if(!k)return;e.preventDefault();const r=frame||current();draw({...r,w:r.w+k[0],h:r.h+k[1]})});const onResize=()=>{if(frame&&index.isConnected)draw(frame)};window.addEventListener('resize',onResize);return ()=>window.removeEventListener('resize',onResize);
 }}
 window.IslandWindows.attachIndex=attachIndex;attachIndex(document.getElementById('mapNumberKey'));
})();
