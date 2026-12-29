const correctCandidateName=value=>window.CandidateNameNormalization?.correct(value)??String(value??'');
/* The map sidebar is the only election/scope/metric selector. */
(function(){
'use strict';
const T=window.HistoryTrends,C=window.HistoryCore,S=window.HistoryTrendSummary,$=id=>document.getElementById(id);
const offices={president:'台湾地区领导人',legislative:'立法机构民代',mayor:'县市长',council:'县市议员',township:'乡镇市区长'};
const ns='http://www.w3.org/2000/svg';
let zoomClipId=0;const hiddenTrendSeries=new Set();
let panel=null,request=0,summaryCache=window.HistoryQueryCache.createCache(12),models=[],baselineModels=new Map(),activeKey='',selection=null,renderedKey='',loading=false,closed=true,lastRows=[],lastSeries=[],lastTitle='',legislativeExport=null,voteShareExport=null,selectedYears=new Set(),knownYears=[];
const norm=v=>simplify(String(v||'')).replaceAll('臺','台').replace(/^中国台湾少数民族党$/,'中国台湾原住民党');
 const legislativeTrendCache=T.createLegislativeTrendCache({normalize:norm,buildList:(year,snapshot)=>HistoryLegislativeParty.build(year,snapshot)});
const fmt=(v,pct=false)=>Number.isFinite(v)?pct?v.toFixed(2)+'%':v.toLocaleString('zh-CN',{maximumFractionDigits:2}):'—';
const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
const svg=(tag,attrs={},text)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text!==undefined)n.textContent=text;return n};
const displayParty=p=>isIndependentParty(p)?'无党籍':T.partyTrendLabel(p);
const color=p=>displayParty(p)==='无党籍'?'#000000':p==='并列'?'#9ba69f':p==='其他政党'?'#aebbb2':predictionParty(p).color;
// Distinct chart-only fallback colors, not historical official party colors.
const listFallbackColors={'民主联盟':'#5366B7'};
const listColor=p=>{const original=color(p);return original.toLowerCase()==='#738772'?(listFallbackColors[p.replace(/[“”]/g,'')]||original):original};
// Preserve configured party colors; assign repeatable chart-only colors to unconfigured historical parties.
const seatColor=p=>{const original=listColor(p);if(original.toLowerCase()!=='#738772')return original;let hash=0;for(const c of p.replace(/[“”]/g,''))hash=(Math.imul(hash,31)+c.codePointAt(0))>>>0;const h=hash%360,s=.57,l=.43,c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs(h/60%2-1)),m=l-c/2,rgb=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];return '#'+rgb.map(v=>Math.round((v+m)*255).toString(16).padStart(2,'0')).join('')};
const yearsFor=o=>o==='president'?HistoryPresidential.YEARS:o==='legislative'?HistoryLegislative.YEARS:HistoryLocal.years(o,window.HISTORY_2026_RESULTS_AVAILABLE===true);
const applicableYears=conf=>yearsFor(conf.office).filter(y=>conf.office!=='township'||!conf.county||T.townshipElectionScopes(y,norm(conf.county)).length>0);
const label=(y,o)=>o==='council'&&[1994,1998,2002].includes(Number(y))?String(y):HistoryLocal.yearLabel(y,o);
const optionText=id=>$(id)?.selectedOptions?.[0]?.textContent||'';
function settings(){return selection||{}}
function create(){
 if(panel)return;panel=$('historyTrendsPanel');if(!panel)return;
 $('historyTrendModuleStatus')?.remove();
 const heading=node('div','trend-heading');heading.append(node('h3','','跨届选举趋势'));
 const scope=node('p','data-help');scope.id='trendScope';
 const controls=node('div','trend-year-controls');controls.id='trendYearControls';const yearTitle=node('div','trend-year-title');yearTitle.append(node('strong','','比较届次'));for(const [id,text] of [['trendSelectAll','全选'],['trendRecent3','最近三届'],['trendRecent5','最近五届'],['trendSelectNone','清空']]){const b=node('button','button quiet',text);b.type='button';b.id=id;yearTitle.append(b)}const years=node('div','trend-year-picker');years.id='trendYears';controls.append(yearTitle,years);
 const actions=node('div','trend-actions');for(const [id,title] of [['trendRetry','重新载入'],['trendCsv','导出当前趋势 CSV']]){const b=node('button','button quiet',title);b.type='button';b.id=id;actions.append(b)}
 const status=node('p','data-help');status.id='trendStatus';status.setAttribute('role','status');
 const output=node('div','trend-charts');output.id='trendCharts';
 panel.append(heading,scope,controls,actions,status,output);
 $('trendSelectAll').onclick=()=>changeYears(knownYears);
 $('trendSelectNone').onclick=()=>changeYears([]);$('trendRecent3').onclick=()=>changeYears(knownYears.slice(-3));$('trendRecent5').onclick=()=>changeYears(knownYears.slice(-5));
 $('trendRetry').onclick=()=>{summaryCache.clear();legislativeTrendCache.clear();activeKey='';renderedKey='';load()};
 $('trendCsv').onclick=exportCsv;
 const excel=node('button','button quiet','Excel');excel.type='button';excel.onclick=()=>{if(!$('trendCsv').disabled)exportCsv('xlsx')};$('trendCsv').after(excel);
 const syncExcel=()=>{excel.disabled=$('trendCsv').disabled};syncExcel();new MutationObserver(syncExcel).observe($('trendCsv'),{attributes:true,attributeFilter:['disabled']});
}
function readSelection(s){
 const filters=History2022View.trendFilters?.()||{};
 const ballot=$('historyElectorate')?.value;
 return {...s,...filters,...(s.office==='council'&&['all','regional','minority','plains','mountain','indigenous'].includes(ballot)?{electorate:ballot}:{}),normalize:norm};
}
function setYears(conf,reset){
 const ys=applicableYears(conf);if(reset)selectedYears=new Set(ys);else for(const y of ys)if(!knownYears.includes(y))selectedYears.add(y);knownYears=[...ys];
 const cat=window.HistoryElectionCatalog,archive=document.createElement('div');
 archive.id='trendArchives';archive.className='trend-actions';
 const early=cat.selectionYears(conf.office).filter(y=>cat.archiveMap(conf.office,y));
 if(early.length){
  archive.append(node('span','data-help','早期档案 · 单独查看，未核全的票数不计入趋势'));
  for(const year of early){
   const link=node('button','button quiet',cat.label(conf.office,year)+' 年');
   link.type='button';link.onclick=()=>window.HistoryObservation.detailMode('early',{office:conf.office,year,county:settings().county||''});
   archive.append(link);
  }
 }
 $('trendArchives')?.remove();if(early.length)$('trendYearControls').after(archive);
 const displayYears=[...ys].reverse();
 const host=$('trendYears'),existing=[...host.querySelectorAll('input')];
 if(existing.length===ys.length&&existing.every((input,i)=>Number(input.value)===displayYears[i]&&input.nextElementSibling?.textContent===label(displayYears[i],conf.office))){
  for(const input of existing)input.checked=selectedYears.has(Number(input.value));
 }else{
  host.replaceChildren();
  for(const y of displayYears){const l=node('label','trend-year'),input=node('input');input.type='checkbox';input.value=String(y);input.checked=selectedYears.has(y);input.onchange=()=>{const next=new Set(selectedYears);if(input.checked)next.add(y);else next.delete(y);changeYears(next)};l.append(input,node('span','',label(y,conf.office)));host.append(l)}
 }
 $('trendSelectAll').disabled=ys.every(y=>selectedYears.has(y));
 $('trendSelectNone').disabled=!ys.some(y=>selectedYears.has(y));
}
function changeYears(values,notify=true){
 const next=new Set([...values].filter(y=>knownYears.includes(y)));
 if(next.size===selectedYears.size&&[...next].every(y=>selectedYears.has(y)))return false;
 selectedYears=next;setYears(settings(),false);load();
 if(notify)window.dispatchEvent(new Event('site-route-change'));
 return true;
}
async function snapshot(office,year){return window.HistoryQuery.snapshot(office,year)}
const range=conf=>applicableYears(conf).filter(y=>selectedYears.has(y));
const listVoteChart=conf=>conf.office==='legislative'&&['all','party'].includes(conf.electorate);
const trendDataKey=conf=>[conf.office,S.key(conf),range(conf).join(','),range(conf).includes(2026)?window.HISTORY_2026_RESULT_VERSION||'unpublished':'',conf.county||'',conf.electorate||'',conf.metric==='party'&&['mayor','president','township'].includes(conf.office)?'participation':'summary'].join('|');
async function loadSummary(conf){
 const key=S.key(conf);if(!key)return null;
 return summaryCache.get(key,async()=>{
  const response=await fetch('assets/history-trend-summary-v1/'+key+'.json?v='+('algorithm-'+T.summaryAlgorithmVersion));if(!response.ok)throw Error('summary unavailable');
  const payload=await response.json();return S.compatible(payload,conf,HistoryLocal,T,HistoryPresidential)?payload:null;
 }).catch(()=>null);
}
function knownNoTownshipElection(item,conf){
 return conf.office==='township'&&!!conf.county&&!T.townshipElectionScopes(item.year,norm(conf.county)).length;
}
async function load(){
 if(!selection||panel.hidden)return;
 hideTrendTooltip();
 const conf=settings(),ys=range(conf),key=trendDataKey(conf),token=++request;
 activeKey=key;renderedKey='';loading=true;models=[];lastRows=[];lastSeries=[];legislativeExport=null;voteShareExport=null;
 $('trendStatus').textContent='正在载入所选范围的历届正式结果…';$('trendCharts').replaceChildren();$('trendCsv').disabled=true;
 if(!ys.length){loading=false;$('trendStatus').textContent=applicableYears(conf).length?'请至少勾选一个届次。':'当前范围未举行该类型选举，无适用届次。';return}
 try{
  // Seat cards require original candidate records; older summary files omit candidate counts.
  const needsParticipation=['council','legislative','mayor','president','township'].includes(conf.office);
  const summary=!needsParticipation&&S.summaryYears(conf.office,ys).length?await loadSummary(conf):null;if(token!==request)return;
  // Historical vote-share peaks must not change when comparison years are unchecked.
  const loadYears=applicableYears(conf);
  const result=new Array(loadYears.length);let next=0,finished=0;
  // A bounded work queue avoids waiting for the slowest request in each old batch.
  async function worker(){while(token===request&&next<loadYears.length){
   const i=next++,year=loadYears[i];
   try{
    const derived=!needsParticipation&&S.summaryYears(conf.office,[year]).length?summary?.years?.[year]:null;
    if(S.yearValid(derived,conf))result[i]={year,summary:derived};
    else {
     // Load the already-published independent ballot profiles before caching
     // county trends; unavailable profiles do not invent a denominator.
     const [shard]=await Promise.all([snapshot(conf.office,year),conf.office==='legislative'&&conf.county?window.HistoryLegislativeTurnout?.load(year).catch(()=>null):null]);
     result[i]={year,snapshot:shard};
    }
   }catch(e){result[i]={year,error:e.message}}
   if(token!==request)return;
   $('trendStatus').textContent='已载入 '+(++finished)+' / '+loadYears.length+' 届（含历史得票率与上届对比资料）…';
  }}
  await Promise.all(Array.from({length:Math.min(4,loadYears.length)},worker));
  if(token!==request)return;baselineModels=new Map(result.map(item=>[item.year,item]));models=result.filter(item=>ys.includes(item.year)&&!knownNoTownshipElection(item,conf));loading=false;if(!models.length){$('trendStatus').textContent='所选届次及范围均未举行该类型选举。';$('trendCharts').append(node('p','data-help','没有适用的届次。'));return}render()
 }catch(e){if(token===request){loading=false;$('trendStatus').textContent='趋势载入失败：'+e.message}}
}
function fullLegislature(conf){return conf.office==='legislative'&&!conf.county&&!conf.focus&&(conf.metric==='seats'||conf.metric==='party'&&['regional','all'].includes(conf.electorate))}
function description(conf){
 const selected=conf.candidateScope==='candidate'&&(conf.metric==='share'||conf.metric==='votes');
 return [offices[conf.office],conf.office==='legislative'&&conf.electorate==='all'?'全部类型（总席次；不分区票得票率）':['council','legislative'].includes(conf.office)?optionText('historyElectorate'):'',conf.county||'全部地区（含金门、马祖）',optionText('historyScale'),conf.focus,['legislative','council'].includes(conf.office)?'当选席次与得票率':optionText('historyMetric'),conf.metric==='seats'?conf.party:selected?(conf.candidate?.name||conf.candidate?.party||'未指定候选人'):''].filter(Boolean).join(' · ');
}
function exportFile(content,name,mime){const url=URL.createObjectURL(new Blob([content],{type:mime}));const a=node('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
async function chartExport(graph,title,png,context={}){
 const office=context.office||offices[settings().office]||'',name=((context.prefix||'历史趋势')+'-'+office+'-'+title).replace(/[\\/:*?"<>|]/g,'_');
 const copy=graph.cloneNode(true);for(const described of copy.querySelectorAll('[aria-describedby]'))described.removeAttribute('aria-describedby');for(const mark of copy.querySelectorAll('[data-trend-series]')){mark.removeAttribute('opacity');for(const path of mark.querySelectorAll('path'))path.setAttribute('stroke-width','1.4')}copy.setAttribute('xmlns',ns);const full=graph.getAttribute('data-trend-export-viewbox');if(full){copy.setAttribute('viewBox',full);copy.removeAttribute('data-trend-export-viewbox')}
 // One request per distinct emblem, even when many years share the same logo.
 const logos=new Map();let url;
 try{
  await Promise.all([...copy.querySelectorAll('image[href]')].map(async image=>{
   const href=image.getAttribute('href');if(!href||href.startsWith('data:'))return;
   if(!logos.has(href))logos.set(href,(async()=>{const response=await fetch(href);if(!response.ok)throw Error('党徽读取失败');const blob=await response.blob();return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('党徽读取失败'));reader.readAsDataURL(blob)})})());
   image.setAttribute('href',await logos.get(href));
  }));
  const decorated=window.HistoryExport.decorate(copy),width=decorated.width,height=decorated.height;
  const source=new XMLSerializer().serializeToString(decorated.out);
  if(!png){exportFile(source,name+'.svg','image/svg+xml;charset=utf-8');return}
  const pdf=png==='PDF',blob=await (pdf?window.HistoryExport.pdfBlob(source,width,height):window.HistoryExport.pngBlob(source,width,height));const a=node('a');a.href=URL.createObjectURL(blob);a.download=name+(pdf?'.pdf':'.png');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
 }catch(e){const status=context.status||$('trendStatus');if(status)status.textContent=e.message||'图表导出失败，请重试。';else if(typeof toast==='function')toast(e.message||'图表导出失败，请重试。')}finally{if(url)URL.revokeObjectURL(url)}
}
// One floating card is shared by all charts and never becomes part of SVG exports.
let trendTooltip=null,trendTooltipPoint=null,trendTooltipPinned=false,trendTooltipTimer=null,trendTooltipSkipFocus=false;
function hideTrendTooltip(){
 clearTimeout(trendTooltipTimer);if(trendTooltip)trendTooltip.hidden=true;
 trendTooltipPoint?.removeAttribute('aria-describedby');trendTooltipPoint=null;trendTooltipPinned=false;
}
function deferTrendTooltip(){clearTimeout(trendTooltipTimer);if(!trendTooltipPinned)trendTooltipTimer=setTimeout(hideTrendTooltip,180)}
function positionTrendTooltip(){
 if(!trendTooltipPoint?.isConnected){hideTrendTooltip();return}
 const anchor=trendTooltipPoint.getBoundingClientRect(),box=trendTooltip.getBoundingClientRect(),margin=12;
 // An explicitly pinned card is user-owned until closed, Escape, or its
 // point is replaced. Updating the readout can shift the selected point
 // beyond the viewport; clamp the card itself instead of discarding it.
 if(!trendTooltipPinned&&(anchor.bottom<0||anchor.top>innerHeight)){hideTrendTooltip();return}
 const left=anchor.right+14+box.width<=innerWidth-margin?anchor.right+14:anchor.left-box.width-14;
 trendTooltip.style.left=Math.max(margin,Math.min(left,innerWidth-box.width-margin))+'px';
 const minTop=Math.max(margin,Math.min(Math.max(76,trendTooltipPoint.closest('svg')?.getBoundingClientRect().top||margin),innerHeight-box.height-margin));
 trendTooltip.style.top=Math.max(minTop,Math.min(anchor.top-box.height/3,innerHeight-box.height-margin))+'px';
}
function showTrendTooltip(point,row,series,value,{pct,unit='',pinned=false}={}){
 clearTimeout(trendTooltipTimer);
 if(!trendTooltip){
  trendTooltip=node('div','trend-tooltip');trendTooltip.id='historyTrendTooltip';trendTooltip.setAttribute('role','dialog');trendTooltip.setAttribute('aria-label','候选人得票明细');trendTooltip.hidden=true;document.body.append(trendTooltip);
  trendTooltip.addEventListener('pointerenter',()=>clearTimeout(trendTooltipTimer));trendTooltip.addEventListener('pointerleave',deferTrendTooltip);
  trendTooltip.addEventListener('focusout',e=>{if(!trendTooltip.contains(e.relatedTarget))deferTrendTooltip()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!trendTooltip.hidden){const target=trendTooltipPoint,restoreFocus=trendTooltip.contains(document.activeElement);hideTrendTooltip();if(restoreFocus){trendTooltipSkipFocus=true;target?.focus();trendTooltipSkipFocus=false}}});
  document.addEventListener('pointerdown',e=>{if(!trendTooltip.hidden&&!trendTooltip.contains(e.target)&&e.target!==trendTooltipPoint)hideTrendTooltip()});
  document.addEventListener('scroll',e=>{if(!trendTooltip.hidden&&!trendTooltip.contains(e.target)){if(trendTooltipPinned)positionTrendTooltip();else hideTrendTooltip()}},true);
  window.addEventListener('resize',()=>{if(!trendTooltip.hidden)positionTrendTooltip()});
 }
 if(trendTooltipPoint!==point){
  trendTooltipPoint?.removeAttribute('aria-describedby');trendTooltipPoint=point;trendTooltipPinned=false;
  const entries=series.entries?.(row)||[],header=node('div','trend-tooltip-header'),heading=node('div'),date=node('div','trend-tooltip-date',(row.dates?.join(' / ')||row.label||row.year)+(row.county?' · '+row.county:'')),title=node('strong','trend-tooltip-title',series.name+(entries.length>1?'合计':'')),close=node('button','trend-tooltip-close','×');
  heading.append(date,title);close.type='button';close.setAttribute('aria-label','关闭候选人明细');close.onclick=hideTrendTooltip;header.append(heading,close);
  const total=node('div','trend-tooltip-total'),amount=node('strong','',fmt(value,pct)+unit),caption=node('span','',entries.length?entries.length+' 位候选人':'当前届次');total.append(amount,caption);
  const list=node('div','trend-tooltip-candidates');
  entries.forEach(candidate=>{
   const item=node('div','trend-tooltip-candidate'),identity=node('div','trend-tooltip-identity'),name=node('strong','',correctCandidateName(candidate.name)),affiliation=node('div','trend-tooltip-affiliation'),official=displayParty(candidate.party);
   item.style.setProperty('--candidate-color',seatColor(candidate.party));item.dataset.candidateName=correctCandidateName(candidate.name);
   affiliation.append(node('span','',official));
   identity.append(name,affiliation);
   const result=node('div','trend-tooltip-result');result.append(node('strong','',fmt(candidate.share,true)),node('span','',fmt(candidate.votes)+' 票'));
   item.append(identity,result);list.append(item);
  });
  const footer=node('div','trend-tooltip-footer',entries.length?'按当届正式参选身份统计。':'');
  trendTooltip.replaceChildren(header,total,...(entries.length?[list,footer]:[]));trendTooltip.style.setProperty('--trend-color',series.color);
 }
 trendTooltipPinned=trendTooltipPinned||pinned;trendTooltip.hidden=false;point.setAttribute('aria-describedby',trendTooltip.id);positionTrendTooltip();
}
// An HTML readout avoids tiny SVG hit targets and hover-only interactions.
function trendPointInspector(graph){
 const points=[...graph.querySelectorAll('circle[data-trend-value][data-trend-slot]')];if(!points.length)return null;
 const panel=node('details','trend-point-inspector'),summary=node('summary','','按届次查看数据'),controls=node('div','trend-inspector-controls'),label=node('label','','选举届次'),select=node('select'),list=node('div','trend-inspector-list'),status=node('p','data-help');
 const slots=new Map();for(const p of points){const key=p.dataset.trendSlot;if(!slots.has(key))slots.set(key,{label:p.dataset.trendSlotLabel,points:[]});slots.get(key).points.push(p)}
 const sortedSlots=[...slots].sort((a,b)=>Number(a[0])-Number(b[0]));for(const [key,group] of sortedSlots)select.append(new Option(group.label,key));select.value=sortedSlots.at(-1)[0];
 label.append(select);controls.append(label);panel.append(summary,controls,status,list);
 const fmtPoint=p=>p.getAttribute('aria-label')||p.querySelector('title')?.textContent||'';
 const visible=p=>p.closest('[data-trend-series]')?.getAttribute('display')!=='none';
 function update(){
  const group=slots.get(select.value);list.replaceChildren();if(!group)return;
  const shown=group.points.filter(visible).sort((a,b)=>Number(b.dataset.trendValue)-Number(a.dataset.trendValue));
  status.textContent=group.label+' · '+shown.length+' 条当前显示的曲线；隐藏曲线不列入。';
  for(const p of shown){
   const row=node('div','trend-inspector-row'),detail=node('div','trend-inspector-text',fmtPoint(p)),go=node('button','button quiet','查看详情');go.type='button';go.onclick=()=>p.dispatchEvent(new MouseEvent('click',{bubbles:true}));row.append(detail,go);list.append(row);
  }
  if(!shown.length)list.append(node('p','data-help','当前届次没有可见曲线数据；请勾选图例。'));
 }
 select.onchange=update;summary.addEventListener('click',()=>{if(!panel.open)update()});panel.addEventListener('toggle',()=>{if(panel.open)update()});
 // Listen to plot visibility changes, including linked pre/post-merger charts.
 const observer=new MutationObserver(()=>{if(panel.open)update()});observer.observe(graph,{subtree:true,attributes:true,attributeFilter:['display']});
 return panel;
}
function card(title,description,graph,exportTitle=title,context={}){
 const c=node('article','trend-card'),h=node('div','trend-card-heading'),buttons=node('div','trend-card-actions');h.append(node('h4','',title),buttons);
 const menu=node('details','chart-download');
 if(graph){menu.append(node('summary','','导出'));buttons.append(menu)}
 if(graph)for(const ext of ['SVG','PNG','PDF']){const b=node('button','button quiet',ext);b.type='button';b.onclick=async()=>{for(const button of buttons.querySelectorAll('button'))button.disabled=true;try{await chartExport(graph,exportTitle,ext==='PDF'?'PDF':ext==='PNG',context)}finally{for(const button of buttons.querySelectorAll('button'))button.disabled=false}};menu.append(b)}
 if(graph?.hasAttribute('data-trend-zoom')){for(const [caption,action,label] of [['复位','reset','恢复默认纵轴'],['－','out','缩小纵轴'],['＋','in','放大纵轴']]){const button=node('button','button quiet',caption);button.type='button';button.setAttribute('aria-label',label);button.dataset.trendZoomAction=action;button.title=label;button.onclick=()=>graph.dispatchEvent(new Event('trend-zoom-'+action));buttons.prepend(button)}}
 if(graph?.hasAttribute('data-trend-line-chart')){
  const filters=node('div','trend-line-controls');filters.append(node('span','', '政党／曲线'));
  for(const [text,action] of [['全部显示','show'],['主要政党','major'],['全部隐藏','hide']]){const b=node('button','button quiet',text);b.type='button';b.dataset.trendSeriesAction=action;b.onclick=()=>graph.dispatchEvent(new Event('trend-'+action+'-all'));filters.append(b)}
  filters.append(node('span','data-help','勾选图例显示曲线；Ctrl/⌘＋滚轮缩放，拖动平移；也可使用纵轴按钮或按届次查看数据。'));c.append(filters);
 }
 c.prepend(h);if(description)c.append(node('p','data-help',description));if(graph){c.append(graph);if(graph.hasAttribute('data-trend-line-chart')){const inspector=trendPointInspector(graph);if(inspector)c.append(inspector)}}return c
}
function appendTrendCharts(out,rows,series,title,note,options,county){
 const scopes=T.trendChartScopes(rows,county);
 const layout=scopes.some(s=>s.label.startsWith('合并后'))&&scopes.some(s=>s.label.startsWith('原'))?node('div','trend-merge-layout'):out;
 // Comparable historical jurisdictions use one numerical scale, not independently rescaled axes.
 const axisMax=layout!==out?Math.max(1,...scopes.flatMap(section=>section.rows.flatMap(row=>options.stack?[series.reduce((n,s)=>n+(s.get(row)||0),0)]:series.map(s=>s.get(row))).filter(Number.isFinite))):null;
 for(const section of scopes){
  const publication=section.rows.some(r=>r.year===2026&&r.complete)?C.official2026Label(models.find(item=>item.year===2026)?.snapshot):'';
  const scopedTitle=title+(section.label?' · '+section.label:'')+(publication?' · 2026 '+publication:''),scopeHistory=options.voteHistory?.filter(r=>section.rows.some(row=>row.scopeSeries===r.scopeSeries)),scopedSeries=(scopeHistory?partySeries(section.rows,false,false,false,scopeHistory):series).filter(s=>section.rows.some(r=>Number.isFinite(s.get(r))&&(!options.stack||s.get(r)>0)));
  const compact=layout!==out&&section.label.startsWith('原'),tall=layout!==out&&section.label.startsWith('合并后');
  const grouped=layout!==out;
  const graph=scopedSeries.length&&section.rows.some(r=>r.complete)?chart(section.rows,scopedSeries,scopedTitle,{...options,compact,tall,grouped,axisMax}):null;
  const description=graph?(grouped?'':note):'当前范围没有可绘制的完整结果。';
  const item=card(grouped?section.label:scopedTitle,description,graph,scopedTitle);
  if(section.label){item.classList.add('trend-scope-card');item.dataset.trendScope=section.label}
  layout.append(item);
 }
 if(layout!==out){const group=node('section','trend-merge-section'),heading=node('h4','trend-merge-title',title);if(note)heading.title=note;group.append(heading,layout);out.append(group)}
}
function baseSvg(title,width,height){
 const g=svg('svg',{viewBox:'0 0 '+width+' '+height,role:'img','aria-label':title,'font-family':'Arial, "Microsoft YaHei", sans-serif','font-size':'12',fill:'#31473e'});
 g.append(svg('rect',{x:0,y:0,width,height,fill:'#fff'}),svg('title',{},title),svg('text',{x:18,y:22,'font-weight':700,'font-size':15},title));return g
}
const trendLegendMeasure=document.createElement('canvas').getContext('2d');
function trendLegendTextWidth(text,size){
 trendLegendMeasure.font=size+'px Arial, "Microsoft YaHei", sans-serif';
 return Math.ceil(trendLegendMeasure.measureText(text).width);
}
function chart(rows,series,title,{pct=false,stack=false,rank=false,breakOld=false,integer=false,compact=false,tall=false,grouped=false,axisMax=null,seatDetail=false,onPoint=null,hiddenSeries=hiddenTrendSeries}={}){
 if(stack)series=[...series].sort((a,b)=>C.compareChartParties(a.name,b.name));
 const zoomable=!stack;
 const width=Math.max(compact?520:tall?620:700,rows.length*(compact?72:rows.some(r=>r.scopeLabel)?79:65)+100),l=compact?52:64,r=width-20,top=48,bottom=compact?280:tall?550:seatDetail?458:270;
 const showScope=!grouped||new Set(rows.map(r=>r.scopeLabel||'')).size>1;
 const legendStart=grouped?bottom+(showScope?70:52):bottom+68,legend=[];
 let lx=20,ly=legendStart;
 for(const s of series){
  const name=window.XinhuaWording?.normalize(s.name)||s.name;
  // Advance from the rendered label's end, with a consistent 20px clear gap.
  const span=(stack?16:40)+trendLegendTextWidth(name,grouped?13:11)+20;
  if(lx>20&&lx+span>width-20){lx=20;ly+=25}
  legend.push({xx:lx,yy:ly,name,span});lx+=span;
 }
 const height=Math.max(tall?650:0,(legend.at(-1)?.yy||legendStart)+20),g=baseSvg(title,width,height);
 if(seatDetail)g.setAttribute('data-trend-seat-plot-height',String(bottom-top));
 if(grouped){g.setAttribute('data-trend-export-viewbox','0 0 '+width+' '+height);g.setAttribute('viewBox','0 30 '+width+' '+(height-30));}
 const vals=rows.flatMap((row,i)=>stack?[series.reduce((n,s)=>n+(s.get(row)||0),0)]:series.map(s=>s.get(row))).filter(Number.isFinite);
 const magnitude=axisMax??Math.max(1,...vals);
 const ticks=integer?T.integerTicks(magnitude):null;
 if(zoomable&&ticks&&ticks.at(-1)<=magnitude)ticks.push(ticks.at(-1)+(ticks[1]-ticks[0]));
 const max=ticks?ticks.at(-1):pct?T.percentAxisMax([magnitude]):rank?Math.max(3,magnitude):magnitude*1.08;
 const slots=rows.map((row,i)=>i&&rows[i-1].year===row.year?0.72:1.18);
 const centers=[];let offset=0;for(let i=0;i<rows.length;i++){if(i)offset+=slots[i];centers.push(offset)}
 const unit=(r-l)/Math.max(1,offset+1.18),barWidth=Math.min(58,unit*.66);
 const defaultDomain=[0,max],ceiling=pct?Math.max(100,max):max;
 let domain=[...defaultDomain];const x=i=>l+unit*(.59+centers[i]),y=v=>rank?top+(v-1)/(max-1)*(bottom-top):bottom-(v-domain[0])/(domain[1]-domain[0])*(bottom-top);
 const axis=svg('g',{'data-trend-y-axis':'true'});g.append(axis);
 function drawAxis(){
  axis.replaceChildren();
  for(const v of zoomable?(domain[0]===0&&domain[1]===max?(pct?Array.from({length:max/10+1},(_,i)=>i*10):(ticks||T.percentZoomTicks(domain))):T.percentZoomTicks(domain).filter(v=>!integer||Number.isInteger(v))):ticks||Array.from({length:5},(_,i)=>rank?1+i*(max-1)/4:i*max/4)){
   const yy=y(v);
   axis.append(svg('line',{x1:l,x2:r,y1:yy,y2:yy,stroke:'#e2eae5'}),svg('text',{x:l-9,y:yy+4,'text-anchor':'end','font-size':grouped?13:11,'data-trend-axis-tick':String(v)},integer?String(v):rank?Math.round(v):pct?(zoomable?Number(v.toFixed(2)):Math.round(v))+'%':Intl.NumberFormat('zh-CN',{notation:'compact',maximumFractionDigits:1}).format(v)));
  }
  g.setAttribute('data-trend-y-min',String(domain[0]));g.setAttribute('data-trend-y-max',String(domain[1]));
 }
 drawAxis();
 const plotUpdates=[];let clipId='';
 if(zoomable){clipId='trend-vote-clip-'+(++zoomClipId);const defs=svg('defs'),clip=svg('clipPath',{id:clipId});clip.append(svg('rect',{x:l,y:top,width:r-l,height:bottom-top}));defs.append(clip);g.append(defs);g.setAttribute('data-trend-zoom',pct?'percent':'count');}

 rows.forEach((row,i)=>{
  const labelText=row.label||String(row.year);
  g.append(svg('text',{x:x(i),y:bottom+21,'text-anchor':'middle','font-size':grouped?13:11},labelText));
  if(showScope&&row.scopeLabel)g.append(svg('text',{x:x(i),y:bottom+37,'text-anchor':'middle','font-size':10},row.scopeLabel));
  if(!row.complete)g.append(svg('text',{x:x(i),y:bottom+(showScope&&row.scopeLabel?51:37),'text-anchor':'middle',fill:'#956e51','font-size':10},({na:'不适用',unknown:'待核实',missing:'缺档',error:'读取失败'}[row.status]||(/读取|HTTP|载入失败/.test(row.reason||'')?'读取失败':'待核实'))));
 });
 const addPoint=(p,row,s,v)=>{
  const summary=(row.label||row.year)+' '+(row.scopeLabel?row.scopeLabel+' ':'')+s.name+'：'+fmt(v,pct)+(stack&&integer?'席':'')+(row.dates?.length?' · '+row.dates.join(' / '):'');
  const detail=s.tooltip?.(row)||'',tipOptions={pct,unit:!pct?(title.includes('席次')?'席':integer?'票':''):''};
  const tooltip=detail?(row.label||row.year)+(row.scopeLabel?' · '+row.scopeLabel:'')+(row.dates?.length?' · '+row.dates.join(' / '):'')+'\n'+detail:summary;
  if(stack)p.append(svg('title',{},tooltip));
  p.setAttribute('tabindex','0');p.setAttribute('role','button');p.setAttribute('aria-label',tooltip.replaceAll('\n','；'));
  if(!stack){
   p.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'&&innerWidth>600)showTrendTooltip(p,row,s,v,tipOptions)});
   p.addEventListener('pointerleave',deferTrendTooltip);p.addEventListener('focus',()=>{if(!trendTooltipSkipFocus&&(innerWidth>600||p.matches(':focus-visible')))showTrendTooltip(p,row,s,v,tipOptions)});
   p.addEventListener('blur',e=>{if(!trendTooltip?.contains(e.relatedTarget))deferTrendTooltip()});
  }
  const click=()=>{const result=onPoint?onPoint(row,summary,detail):showYear(row.year,row.county,row.label,summary,detail);if(!stack)showTrendTooltip(p,row,s,v,{...tipOptions,pinned:true});return result};p.addEventListener('click',click);p.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();click()}});
  if(p.hasAttribute('data-trend-seat-label')){p.addEventListener('pointerenter',click);p.addEventListener('focus',click)}
 };
 if(stack){
  const labelColor=fill=>{const m=/^#([0-9a-f]{6})$/i.exec(fill||'');if(!m)return'#fff';const c=m[1].match(/../g).map(v=>parseInt(v,16));return(c[0]*.299+c[1]*.587+c[2]*.114)>150?'#17352b':'#fff'};
  rows.forEach((row,i)=>{
   let acc=0;const annotations=[];
   // Vertical stacks are drawn from the bottom up; keep visual order green to blue from top to bottom.
   for(const s of [...series].reverse()){
    const v=s.get(row);if(!Number.isFinite(v)||v<=0)continue;
    const h=v/max*(bottom-top),middle=y(acc+v/2),p=svg('rect',{x:x(i)-barWidth/2,y:y(acc+v),width:barWidth,height:h,fill:s.color,stroke:'#fff','stroke-width':seatDetail?.18:.5,...(seatDetail?{'data-trend-seat-segment':s.name,'data-trend-seat-count':v,'data-trend-seat-year':row.year}:{})});
    addPoint(p,row,s,v);g.append(p);
    if(integer){
     const textValue=fmt(v),inside=h>=(seatDetail?15:13)&&barWidth>=textValue.length*6+8;
     annotations.push({value:textValue,middle,inside,color:s.color,name:s.name,series:s,seats:v});
    }
    acc+=v;
   }
   const seatLabel=(a,attrs)=>{const text=svg('text',{...attrs,'pointer-events':'all',cursor:'pointer','data-trend-seat-label':a.name,'data-trend-seat-year':row.year,'data-trend-seat-position':a.inside?'inside':'outside'},a.value);addPoint(text,row,a.series,a.seats);g.append(text)};
   for(const a of annotations.filter(a=>a.inside))seatLabel(a,{x:x(i),y:a.middle+3,'text-anchor':'middle','font-size':seatDetail?11:10,'font-weight':700,fill:labelColor(a.color)});
   let last=top-4;
   for(const a of annotations.filter(a=>!a.inside).sort((a,b)=>a.middle-b.middle)){
    const baseline=Math.max(a.middle+3,last+(seatDetail?14:11),top+7);last=baseline;
    const edge=x(i)+barWidth/2;
    g.append(svg('line',{x1:edge,x2:edge+6,y1:a.middle,y2:baseline-3,stroke:a.color,'stroke-width':seatDetail?1.5:1,'pointer-events':'none'}));seatLabel(a,{x:edge+7,y:baseline,'font-size':seatDetail?10.5:9,'font-weight':700,fill:'#213b31',...(seatDetail?{'paint-order':'stroke','stroke':'#fff','stroke-width':1.6,'stroke-linejoin':'round'}:{})});
   }
   if(row.complete)g.append(svg('text',{x:x(i),y:y(acc)-6,'text-anchor':'middle','font-size':11,'font-weight':700,'data-trend-total':String(acc)},fmt(acc)));
  })
 }else for(const s of series){
  const marks=svg('g',{'data-trend-series':s.name,...(clipId?{'clip-path':'url(#'+clipId+')'}:{})});g.append(marks);
  const branches=new Map();
  rows.forEach((row,i)=>{const k=row.scopeSeries||'',state=branches.get(k)||{points:[],previous:null};const v=s.get(row);if(!Number.isFinite(v)){state.previous=null;branches.set(k,state);return}
   if(breakOld&&state.previous&&state.previous.oldPartyVote!==row.oldPartyVote)state.previous=null;
   state.points.push({i,v,move:!state.previous});state.previous=row;branches.set(k,state);
  });
  for(const {points} of branches.values()){const path=svg('path',{fill:'none',stroke:s.color,'stroke-width':zoomable?1.4:2.5,'stroke-linejoin':'round',...(s.dash?{'stroke-dasharray':'6 4'}:{})});const update=()=>path.setAttribute('d',points.map(p=>(p.move?'M':'L')+x(p.i)+' '+y(p.v)).join(' '));update();if(zoomable)plotUpdates.push(update);marks.append(path)}
  rows.forEach((row,i)=>{const v=s.get(row);if(!Number.isFinite(v))return;const p=svg('circle',{'data-trend-value':String(v),'data-trend-year':String(row.year),'data-trend-slot':String(i),'data-trend-slot-label':(row.label||row.year)+(row.scopeLabel?' · '+row.scopeLabel:''),cx:x(i),cy:y(v),r:zoomable?2.8:4.5,fill:s.color,stroke:'#fff','stroke-width':zoomable?.6:1});addPoint(p,row,s,v);if(zoomable){const update=()=>{p.setAttribute('cy',y(v));p.setAttribute('tabindex',v>=domain[0]&&v<=domain[1]?'0':'-1')};update();plotUpdates.push(update)}marks.append(p)})

 }
 if(zoomable){
  function setDomain(next){hideTrendTooltip();if(Math.abs(next[0]-domain[0])<1e-8&&Math.abs(next[1]-domain[1])<1e-8)return false;domain=next;drawAxis();for(const update of plotUpdates)update();return true}
  const zoom=(scale,anchor=.5)=>setDomain(T.percentZoomRange(domain,scale,anchor,ceiling));
  g.addEventListener('wheel',e=>{
   if(!e.deltaY||!e.ctrlKey&&!e.metaKey)return;
   const matrix=g.getScreenCTM();if(!matrix)return;const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
   if(point.x<l||point.x>r||point.y<top||point.y>bottom)return;
   const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?240:1);
   if(zoom(Math.exp(Math.max(-1.2,Math.min(1.2,delta*.002))), (bottom-point.y)/(bottom-top)))e.preventDefault();
  },{passive:false});
  {
  // Drag the viewport vertically; preserve dates, values and zoom span.
  const plotPoint=e=>{const matrix=g.getScreenCTM();return matrix?new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse()):null};
  const inside=p=>p&&p.x>=l&&p.x<=r&&p.y>=top&&p.y<=bottom;
  // A transparent hit area behind the data enables dragging empty plotting space.
  const panSurface=svg('rect',{x:l,y:top,width:r-l,height:bottom-top,fill:'transparent','pointer-events':'all','data-trend-pan-surface':'true',cursor:'grab'});
  g.insertBefore(panSurface,axis.nextSibling);
  let drag=null,suppressClick=false;
  g.addEventListener('pointerdown',e=>{
   suppressClick=false;
   const p=plotPoint(e);if(!e.isPrimary||e.button!==0||e.pointerType==='touch'||!inside(p))return;
   drag={id:e.pointerId,startY:p.y,startClientY:e.clientY,range:[...domain],moved:false};
  });
  g.addEventListener('pointermove',e=>{
   if(!drag||drag.id!==e.pointerId)return;
   if(!(e.buttons&1)){drag=null;g.style.cursor='';return}
   const p=plotPoint(e);if(!p)return;
   if(!drag.moved&&Math.abs(e.clientY-drag.startClientY)<4)return;
   if(!drag.moved){drag.moved=true;g.setPointerCapture(e.pointerId);g.style.cursor='grabbing';panSurface.setAttribute('cursor','grabbing');}
   const span=drag.range[1]-drag.range[0];setDomain(T.percentPanRange(drag.range,(p.y-drag.startY)*span/(bottom-top),ceiling));
   e.preventDefault();
  });
  const endDrag=e=>{if(!drag||drag.id!==e.pointerId)return;suppressClick=drag.moved;drag=null;g.style.cursor='';panSurface.setAttribute('cursor','grab');if(g.hasPointerCapture(e.pointerId))g.releasePointerCapture(e.pointerId)};
  g.addEventListener('pointerup',endDrag);g.addEventListener('pointercancel',endDrag);g.addEventListener('lostpointercapture',endDrag);
  g.addEventListener('pointerleave',e=>{if(drag&&!drag.moved)endDrag(e)});
  g.addEventListener('click',e=>{if(suppressClick){suppressClick=false;e.preventDefault();e.stopImmediatePropagation()}},true);
  }
  g.addEventListener('trend-zoom-in',()=>zoom(.8));g.addEventListener('trend-zoom-out',()=>zoom(1.25));g.addEventListener('trend-zoom-reset',()=>setDomain([...defaultDomain]));
  g.addEventListener('dblclick',e=>{const matrix=g.getScreenCTM();if(!matrix)return;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());if(p.x>=l&&p.x<=r&&p.y>=top&&p.y<=bottom)setDomain([...defaultDomain])});
 }
 if(breakOld){const i=rows.findIndex(r=>!r.oldPartyVote);if(i>0){const xx=(x(i-1)+x(i))/2;g.append(svg('line',{x1:xx,x2:xx,y1:top,y2:bottom,stroke:'#8a938d','stroke-dasharray':'4 4'}),svg('text',{x:xx+4,y:top-7,'font-size':10},'2008制度改革'))}}
 function setVisible(name,visible){
  hideTrendTooltip();
  const scope=g.closest('[data-trend-series-scope]')||g.closest('#trendCharts')||g;
  const names=name?[name]:[...new Set([...scope.querySelectorAll('[data-trend-legend][role=checkbox]')].map(i=>i.getAttribute('data-trend-legend')))];for(const x of names)visible?hiddenSeries.delete(x):hiddenSeries.add(x);
  for(const mark of scope.querySelectorAll('[data-trend-series]'))if(!name||mark.getAttribute('data-trend-series')===name){if(visible)mark.removeAttribute('display');else mark.setAttribute('display','none')}
  for(const item of scope.querySelectorAll('[data-trend-legend][role=checkbox]'))if(!name||item.getAttribute('data-trend-legend')===name){item.setAttribute('aria-checked',String(visible));item.querySelector('[data-trend-checkbox-tick]').setAttribute('display',visible?'inline':'none');item.querySelector('[data-trend-checkbox-box]').setAttribute('fill',visible?'#287963':'#fff');item.querySelector('[data-trend-legend-label]').setAttribute('opacity',visible?'1':'.5')}
 }
 if(!stack){
  g.setAttribute('data-trend-line-chart','true');g.setAttribute('role','group');
  g.addEventListener('trend-show-all',()=>setVisible(null,true));g.addEventListener('trend-hide-all',()=>setVisible(null,false));g.addEventListener('trend-major-all',()=>{setVisible(null,false);for(const name of ['中国国民党','国民党','民主进步党','民进党','台湾民众党','民众党','无党籍'])setVisible(name,true)});
 }
 series.forEach((s,i)=>{
  const {xx,yy,name,span}=legend[i],entry=svg('g',{'data-trend-legend':s.name}),swatchX=xx+(stack?0:24);
  entry.append(s.dash?svg('line',{x1:swatchX,x2:swatchX+12,y1:yy-5,y2:yy-5,stroke:s.color,'stroke-width':2,'stroke-dasharray':'4 2'}):svg('rect',{x:swatchX,y:yy-10,width:11,height:11,rx:2,fill:s.color}),svg('text',{x:swatchX+16,y:yy,'font-size':grouped?13:11,'data-trend-legend-label':'true'},name));
  // Do not hide parts of stacked seat totals: the original total must remain visible.
  if(!stack){
   entry.setAttribute('role','checkbox');entry.setAttribute('tabindex','0');entry.setAttribute('aria-checked','true');entry.setAttribute('aria-label','显示 '+s.name+' 曲线');entry.style.cursor='pointer';
   entry.prepend(svg('rect',{x:xx-4,y:yy-19,width:span-3,height:24,rx:3,fill:'transparent','data-trend-legend-hit':'true','pointer-events':'all'}));
   entry.append(svg('rect',{x:xx,y:yy-14,width:16,height:16,rx:3,fill:'#287963',stroke:'#526f62','stroke-width':1.2,'data-trend-checkbox-box':'true'}),svg('path',{d:'M'+(xx+3)+' '+(yy-6)+' l3 3 l7 -8',fill:'none',stroke:'#fff','stroke-width':2,'stroke-linecap':'round','stroke-linejoin':'round','data-trend-checkbox-tick':'true'}),svg('title',{},'勾选显示、取消勾选隐藏 '+s.name));
   const toggle=()=>setVisible(s.name,entry.getAttribute('aria-checked')!=='true');
   entry.addEventListener('click',toggle);entry.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle()}});
  }
  if(!stack){
   const emphasize=active=>{for(const mark of (g.closest('[data-trend-series-scope]')||g.closest('.trend-merge-layout')||g).querySelectorAll('[data-trend-series]')){const selected=active&&mark.getAttribute('data-trend-series')===s.name;mark.setAttribute('opacity',!active||selected?'1':'.18');for(const path of mark.querySelectorAll('path'))path.setAttribute('stroke-width',selected?'2.4':'1.4')}};
   for(const mark of g.querySelectorAll('[data-trend-series]'))if(mark.getAttribute('data-trend-series')===s.name){mark.addEventListener('pointerenter',()=>emphasize(true));mark.addEventListener('pointerleave',()=>emphasize(false));mark.addEventListener('focusin',()=>emphasize(true));mark.addEventListener('focusout',()=>emphasize(false))}
   entry.addEventListener('pointerenter',()=>emphasize(true));entry.addEventListener('pointerleave',()=>emphasize(false));entry.addEventListener('focus',()=>emphasize(true));entry.addEventListener('blur',()=>emphasize(false));
  }
  g.append(entry);
 });
 if(!stack)for(const name of hiddenSeries){for(const mark of g.querySelectorAll('[data-trend-series]'))if(mark.getAttribute('data-trend-series')===name)mark.setAttribute('display','none');for(const item of g.querySelectorAll('[data-trend-legend][role=checkbox]'))if(item.getAttribute('data-trend-legend')===name){item.setAttribute('aria-checked','false');item.querySelector('[data-trend-checkbox-tick]').setAttribute('display','none');item.querySelector('[data-trend-checkbox-box]').setAttribute('fill','#fff');item.querySelector('[data-trend-legend-label]').setAttribute('opacity','.5')}}
 return g
}

function showYear(year,county,actualLabel,summary='',detail=''){
 const readout=$('trendPointReadout');if(!readout)return;
 readout.replaceChildren(node('strong','',summary||((actualLabel||label(year,settings().office))+' · '+(county||settings().county||'全部地区'))));
 const b=node('button','button quiet','查看该届结果');b.type='button';
 b.onclick=async()=>{
  const view=window.History2022View,office=settings().office;
  const target=HistoryLocal.cycleYear(Number(year),office);
  if(!view?.active()||![...$('historyYear').options].some(o=>Number(o.value)===target)){toast('该届历史结果暂不可用');return}
  const current=view.routeSelection();
  // Reuse the same validated path as shared links and browser navigation.
  // An aggregate point explicitly opens all areas; it must not inherit a county.
  const route={...current,office,year:target,county:county||'',view:'map',
   focus:county&&county===current.county?current.focus:'',contest:undefined,area:undefined,detailCounty:undefined,identity:undefined,
   scope:undefined,overviewCounty:undefined,overviewArea:undefined,years:undefined};
  b.disabled=true;
  try{
   const ok=await view.restoreRoute(route,()=>view.active()&&$('historyOffice').value===office);
   if(!ok){if(view.active()&&$('historyOffice').value===office)toast('该届结果暂未能载入，请重试');return}
   if(county&&view.routeSelection().county!==county)toast('当届地区未能匹配，已显示全部地区');
   window.dispatchEvent(new Event('site-route-change'));
  }catch(error){toast(error.message||'无法打开该届结果')}finally{b.disabled=false}
 };
 readout.append(b);
 if(detail){const disclosure=node('details','trend-point-details');disclosure.append(node('summary','','候选人明细'),node('p','',detail));readout.append(disclosure)}
}
// Exact contest-level inputs, never count geographic subtotal rows as candidates.
function parliamentStats(row,conf,totalLeg){
 const snapshot=models.find(item=>item.year===row.year)?.snapshot;
 // Use precisely the ballot scope that produced the displayed seat counts.
 const isLeg=conf.office==='legislative',ballot=!isLeg&&row.electorate?row.electorate:conf.electorate,listOnly=isLeg&&ballot==='party';
 const stats=new Map(), key=p=>C.partyIdentity(displayParty(norm(p||'政党资料缺失').replace(/^(?:无党籍|無黨籍).*$/,'无党籍')));
 const add=p=>{const k=key(p);if(!stats.has(k))stats.set(k,{party:k,votes:null,candidates:null,elected:0,directElected:null,listVotes:null,listCandidates:null,listElected:null});return stats.get(k)};
 for(const [p,n] of Object.entries(row.parties||{}))add(p).elected+=n;
 if(!snapshot)return {rows:[...stats.values()],note:'候选人明细尚未载入；缺值以 — 表示。',list:null};
 const ids=new Set((snapshot.elections||[]).filter(e=>e.office===conf.office).map(e=>e.election_id));
 const accepts=e=>totalLeg?['regional','plains','mountain','indigenous'].includes(C.identity(e)):ballot==='all'||C.identity(e)===ballot;
 const contests=(snapshot.contests||[]).filter(c=>ids.has(c.election_id)&&accepts(c.electorate)&&(!row.county||norm(c.county_name)===row.county)&&(!conf.focus||!isLeg||ballot!=='regional'||C.districtNumber(c.district_name)===C.districtNumber(conf.focus)));
 const contestIds=new Set(contests.map(c=>c.contest_id));
 const records=(snapshot.candidacies||[]).filter(c=>contestIds.has(c.contest_id));
 const evidence=T.directContestVotes(contests,records,norm),votes=evidence.valid;
 const directSeats=records.filter(c=>c.elected_official===true).length;
 const totalSeats=Object.values(row.parties||{}).reduce((s,n)=>s+n,0);
 const listModel=totalLeg||listOnly?HistoryLegislativeParty.build(row.year,snapshot):null;
 const complete=evidence.complete&&(totalLeg?T.legislativeBallotSeats(snapshot,'party',listModel,norm).complete&&directSeats+listModel.totalAssigned===totalSeats:directSeats===totalSeats);
 if(!listOnly&&complete){
  for(const p of stats.values()){p.candidates=0;p.directElected=0}
  for(const c of records){const p=add(c.party_name);p.votes=(p.votes??0)+c.votes;p.candidates=(p.candidates??0)+1;p.directElected=(p.directElected??0)+Number(c.elected_official===true)}
 }
 let list=null,listValid=null;
 if(totalLeg||listOnly){
  const model=listModel;
  const nominationTotal=HistoryLegislativeParty.nominationCount(row.year);
  const counts=model.parties.map(p=>p.winners.filter(c=>!c.disqualified).length+(model.old?p.overseasNominees.length:0));
  // A fallback winners-only roster is not a complete list of nominees.
  // The published roster total includes the disqualified 2004 nominee; the valid candidate count excludes that entry.
  const rawRosterCount=model.parties.reduce((n,p)=>n+p.winners.length+(model.old?p.overseasNominees.length:0),0);
  const rostersComplete=Number.isInteger(nominationTotal)&&rawRosterCount===nominationTotal;
  const listEvidence=T.legislativePartyVotes(snapshot,model,norm),listSeats=T.legislativeBallotSeats(snapshot,'party',model,norm).complete;
  listValid=listEvidence.valid;
  for(let i=0;i<model.parties.length;i++){
   const p=model.parties[i],s=add(p.party);s.listVotes=listEvidence.complete?(s.listVotes??0)+p.votes:null;
   if(listOnly){s.votes=s.listVotes;s.candidates=rostersComplete?(s.candidates??0)+counts[i]:null}
   else{s.listCandidates=rostersComplete?(s.listCandidates??0)+counts[i]:null;s.listElected=listSeats?(s.listElected??0)+p.seats:null;if(complete){s.candidates=s.candidates??0;s.directElected=s.directElected??0}}
  }
  if(totalLeg)list={valid:listValid,old:model.old};
 }
 const valid=listOnly?listValid:complete?votes:null;
 for(const p of stats.values())p.share=Number.isFinite(p.votes)&&valid>0?p.votes/valid*100:null;
 const currentParties=new Set(records.map(c=>key(c.party_name)));
 const rows=[...stats.values()].filter(p=>p.candidates>0||p.listCandidates>0||p.elected>0||currentParties.has(p.party)||Number.isFinite(p.listVotes)&&p.listVotes>0).sort((a,b)=>b.elected-a.elected||(b.votes??-1)-(a.votes??-1)||a.party.localeCompare(b.party,'zh'));
 return {rows,valid,list,note:totalLeg?'直选票、人数及当选仅含区域和少数民族；总席次含名单席次。':listOnly?(row.year<2008?'旧制席次计算票；候选人数含不分区及侨选提名。':'独立政党票；候选人数为名单提名人数。'):(conf.office==='council'&&conf.electorate==='all'?'全部议员：区域及各类少数民族；得票为各票种合计。':'得票率按当届所选范围有效票计算；缺档为 —。')};
}
// Four ballot types retain independent vote denominators and nomination counts.
function legislativeParliamentSections(snapshot,year){
 const key=p=>C.partyIdentity(displayParty(norm(p||'政党资料缺失').replace(/^(?:无党籍|無黨籍).*$/,'无党籍')));
 const ids=new Set((snapshot.elections||[]).filter(e=>e.office==='legislative').map(e=>e.election_id));
 const definitions=[['regional','区域民代'],['mountain','山地少数民族'],['plains','平地少数民族'],['party','不分区民代']];
 return definitions.map(([ballot,baseTitle])=>{
  let title=baseTitle;
  const map=new Map(),add=p=>{const k=key(p);if(!map.has(k))map.set(k,{party:k,votes:0,candidates:0,elected:0});return map.get(k)};
  let valid=null,complete=false,nominationsComplete=false,seatsComplete=false;
  if(ballot==='party'){
   const model=HistoryLegislativeParty.build(year,snapshot),nominationTotal=HistoryLegislativeParty.nominationCount(year);
   const raw=model.parties.reduce((n,p)=>n+p.winners.length+(model.old?p.overseasNominees.length:0),0);
   nominationsComplete=Number.isInteger(nominationTotal)&&raw===nominationTotal;
   const evidence=T.legislativePartyVotes(snapshot,model,norm);
   seatsComplete=T.legislativeBallotSeats(snapshot,ballot,model,norm).complete;complete=evidence.complete;
   valid=evidence.valid;
   for(const p of model.parties){const r=add(p.party);r.votes+=p.votes;r.candidates+=p.winners.filter(c=>!c.disqualified).length+(model.old?p.overseasNominees.length:0);r.elected+=p.seats}
   if(model.old)title+='及侨选（旧制席次计算票）';else title+='（政党票）';
  }else{
   const contests=(snapshot.contests||[]).filter(c=>ids.has(c.election_id)&&C.identity(c.electorate)===ballot),contestIds=new Set(contests.map(c=>c.contest_id));
   const records=(snapshot.candidacies||[]).filter(c=>contestIds.has(c.contest_id));
   const evidence=T.directContestVotes(contests,records,norm);
   const votes=evidence.valid;complete=evidence.complete;
   // Seats are independently verifiable even if a candidate vote is missing.
   // Independently verify the statutory national seat quota; a missing entire
   // district must not masquerade as a complete ballot.
   const nationalQuotas=year===1992?[119,3,3]:year===1995?[122,3,3]:[1998,2001,2004].includes(year)?[168,4,4]:[2008,2012,2016,2020,2024].includes(year)?[73,3,3]:null;
   const quota=nationalQuotas?.[['regional','mountain','plains'].indexOf(ballot)];
   const coverage=Number.isSafeInteger(quota)&&contests.every(c=>Number.isSafeInteger(c.seats)&&c.seats>0)&&contests.reduce((n,c)=>n+c.seats,0)===quota;
   complete=complete&&coverage;
   seatsComplete=T.legislativeBallotSeats(snapshot,ballot,null,norm).complete;
   nominationsComplete=complete;valid=complete?votes:null;
   for(const c of records){const r=add(c.party_name);r.votes+=Number.isFinite(c.votes)?c.votes:0;r.candidates++;r.elected+=Number(c.elected_official===true)}
  }
  const rows=[...map.values()].map(p=>({...p,votes:complete?p.votes:null,share:complete&&valid>0?p.votes/valid*100:null,candidates:nominationsComplete?p.candidates:null,elected:seatsComplete?p.elected:null}));
  return {ballot,title,rows,valid,complete,nominationsComplete,seatsComplete};
 });
}
function legislativeParliamentBreakdown(snapshot,previous,year,priorYear,total,priorTotal){
 const sections=legislativeParliamentSections(snapshot,year),old=previous?legislativeParliamentSections(previous,priorYear):null;
 const sum=(rows,field)=>rows.length&&rows.every(p=>Number.isFinite(p[field]))?rows.reduce((n,p)=>n+p[field],0):null;
 const seatCheck=sections.every(b=>b.seatsComplete)&&sections.reduce((n,b)=>n+(sum(b.rows,'elected')??0),0)===total;
 const priorCheck=old&&old.every(b=>b.seatsComplete)&&old.reduce((n,b)=>n+(sum(b.rows,'elected')??0),0)===priorTotal;
 const summary=new Map();
 for(const b of sections){
  const p=old?.find(x=>x.ballot===b.ballot&&x.seatsComplete)||null,comparable=!!p&&b.seatsComplete,priorMap=new Map((p?.rows||[]).map(x=>[x.party,x.elected]));
  const current=new Map(b.rows.map(x=>[x.party,x]));
  if(comparable)for(const x of p.rows)if(x.elected>0&&!current.has(x.party))current.set(x.party,{party:x.party,votes:null,share:null,candidates:b.nominationsComplete?0:null,elected:b.seatsComplete?0:null});
  b.rows=[...current.values()].map(x=>({...x,change:comparable&&Number.isFinite(x.elected)?x.elected-(priorMap.get(x.party)||0):null})).sort((a,b)=>(b.elected??-1)-(a.elected??-1)||(b.votes??-1)-(a.votes??-1)||a.party.localeCompare(b.party,'zh'));
  b.total={candidates:sum(b.rows,'candidates'),elected:sum(b.rows,'elected'),change:comparable?sum(b.rows,'elected')-sum(p.rows,'elected'):null};
  for(const x of b.rows){if(!summary.has(x.party))summary.set(x.party,{party:x.party,candidates:0,elected:0,change:0});const r=summary.get(x.party);for(const field of ['candidates','elected','change'])r[field]=Number.isFinite(r[field])&&Number.isFinite(x[field])?r[field]+x[field]:null}
 }
 const rows=[...summary.values()].map(r=>({...r,candidates:sections.every(b=>b.nominationsComplete)?r.candidates:null,elected:seatCheck?r.elected:null,change:seatCheck&&priorCheck?r.change:null})).sort((a,b)=>(b.elected??-1)-(a.elected??-1)||(b.candidates??-1)-(a.candidates??-1)||a.party.localeCompare(b.party,'zh'));
 return {sections,rows,total:{candidates:sum(rows,'candidates'),elected:seatCheck?total:null,change:seatCheck&&priorCheck?total-priorTotal:null}};
}
function priorParliament(row,conf){
 const years=yearsFor(conf.office),previous=years[years.indexOf(row.year)-1],snapshot=baselineModels.get(previous)?.snapshot;
 if(!snapshot)return null;
 const candidates=conf.office==='legislative'?legislativeTrendCache.read(snapshot,conf,History2022View.snapshot?.()).seats:T.councilBallotRows(snapshot,conf).map(T.councilSeatRow);
 return candidates.find(r=>r.complete&&(r.county||'')===(row.county||'')&&(r.scopeSeries||'')===(row.scopeSeries||''))||null;
}
function parliamentSvg(row,conf,totalLeg){
  const parties=T.parliamentOrder(Object.entries(row.parties||{}).filter(([,n])=>Number.isSafeInteger(n)&&n>0));
  const total=parties.reduce((n,[,v])=>n+v,0),title=row.label+(row.scopeLabel?' · '+row.scopeLabel:'')+' · '+(totalLeg?'立法机构总席次':'席次分布');
  if(!row.complete||!total)return null;
  const detail=parliamentStats(row,conf,totalLeg),prior=priorParliament(row,conf),priorSeats=new Map();
 const partyKey=p=>C.partyIdentity(displayParty(norm(p||'政党资料缺失').replace(/^(?:无党籍|無黨籍).*$/,'无党籍')));
 if(prior){for(const [party,seats] of Object.entries(prior.parties||{})){const key=partyKey(party);priorSeats.set(key,(priorSeats.get(key)||0)+seats);}}
 // Do not manufacture rows for parties absent in this election. The total delta
 // still includes the seats of every party in the previous election.
 const delta=p=>prior?p.elected-(priorSeats.get(partyKey(p.party))||0):null;
 const signed=n=>Number.isFinite(n)?n>0?'+'+n:n<0?'−'+Math.abs(n):'0':'—';
 const dateLines=(row.dates||[]).length?Array.from({length:Math.ceil(row.dates.length/3)},(_,i)=>row.dates.slice(i*3,i*3+3).join(' / ')):['日期缺档'];
  const previousYear=yearsFor(conf.office)[yearsFor(conf.office).indexOf(row.year)-1],currentSnapshot=models.find(m=>m.year===row.year)?.snapshot,previousSnapshot=baselineModels.get(previousYear)?.snapshot;
  const breakdown=totalLeg&&currentSnapshot?legislativeParliamentBreakdown(currentSnapshot,previousSnapshot,row.year,previousYear,total,prior?Object.values(prior.parties||{}).reduce((n,v)=>n+v,0):null):null;
  const W=590,offset=14*(dateLines.length-1),tableY=378+offset,tableRows=detail.rows.length,extraRows=detail.list?detail.rows.filter(p=>Number.isFinite(p.listVotes)).length:0,H=breakdown?tableY+breakdown.sections.reduce((n,b)=>n+85+25*b.rows.length,0)+100+25*breakdown.rows.length:tableY+76+tableRows*25+(detail.list?83+extraRows*24:0),points=T.parliamentPoints(total),r=204,cx=W/2,cy=278+offset;
  const g=svg('svg',{viewBox:'0 0 '+W+' '+H,role:'img','aria-label':title,'font-family':'Arial, "Microsoft YaHei", sans-serif','font-size':'12',fill:'#31473e'});
  g.append(svg('rect',{x:0,y:0,width:W,height:H,fill:'#fff'}),svg('title',{},title),svg('text',{x:17,y:23,'font-weight':700,'font-size':17,'data-seat-year':row.label},row.label+(row.scopeLabel?' · '+row.scopeLabel:'')));
  dateLines.forEach((line,i)=>g.append(svg('text',{x:17,y:41+i*14,'font-size':12,fill:'#566c60','data-seat-date':line},(i===0?'投票日期：':'')+line)));
  const rowsN=Math.max(1,...points.map(p=>p.row+1)),dot=Math.min(12,Math.max(1.9,Math.min(r*.64/Math.max(1,rowsN-1),Math.PI*r/Math.max(1,points.filter(p=>p.row===rowsN-1).length))*.40));
  let index=0;
  for(const [party,count] of parties){
   const group=svg('g',{'data-seat-party':party,'aria-label':party+' '+count+'席'});group.append(svg('title',{},party+' '+count+'席'));
   const fill=conf.metric==='seats'&&party!==C.partyIdentity(norm(conf.party))?'#cbd4ce':(conf.office==='legislative'?seatColor:color)(party);
   for(let i=0;i<count;i++){const p=points[index++];group.append(svg('circle',{cx:cx+p.x*r,cy:cy+p.y*r,r:dot,fill,'data-seat-dot':'1'}))}
   g.append(group);
  }
  g.append(svg('text',{x:cx,y:cy-12,'text-anchor':'middle','font-size':25,'font-weight':700,'data-seat-total':total},total+'席'));
  if(conf.metric==='seats')g.append(svg('text',{x:cx,y:cy+5,'text-anchor':'middle','font-size':11},conf.party+' '+(row.parties?.[C.partyIdentity(norm(conf.party))]||0)+'席'));
  // Keep the majority marker outside the hemicycle, at the exact cumulative seat threshold.
  const barX=91,barWidth=W-2*barX,barY=320+offset,barH=12,threshold=Math.floor(total/2)+1,thresholdX=barX+barWidth*threshold/total;
  const marker=svg('g',{'data-majority-seats':threshold,'aria-label':'过半 '+threshold+'席','data-seat-scale':'linear'});
  let cumulative=0;
  for(const [party,count] of parties){
   const fill=conf.metric==='seats'&&party!==C.partyIdentity(norm(conf.party))?'#cbd4ce':(conf.office==='legislative'?seatColor:color)(party);
   const segment=svg('rect',{x:barX+barWidth*cumulative/total,y:barY,width:barWidth*count/total,height:barH,fill,'data-seat-bar-party':party});
   segment.append(svg('title',{},party+' '+count+'席'));marker.append(segment);cumulative+=count;
  }
  marker.append(svg('rect',{x:barX,y:barY,width:barWidth,height:barH,fill:'none',stroke:'#dce5df','stroke-width':0.6}));
  marker.append(svg('line',{x1:thresholdX,y1:barY-6,x2:thresholdX,y2:barY+barH+6,stroke:'#9a4938','stroke-width':1.7}),
   svg('path',{d:'M '+thresholdX+' '+(barY-5)+' l -5 -7 h 10 Z',fill:'#9a4938'}),
   svg('text',{x:thresholdX,y:barY-16,'text-anchor':threshold===total?'end':'middle','font-size':12,'font-weight':700,fill:'#9a4938'},'过半 '+threshold+'席'),
   svg('text',{x:barX,y:barY+barH+17,'text-anchor':'middle','font-size':11,fill:'#566c60'},'0'),
   svg('text',{x:barX+barWidth,y:barY+barH+17,'text-anchor':'middle','font-size':11,fill:'#566c60'},String(total)));
  g.append(marker);g.setAttribute('data-seat-only-height',String(360+offset));
  const number=v=>Number.isFinite(v)?v.toLocaleString('zh-CN'):'—';
  const right=(x,y,text,attrs={})=>svg('text',{x,y,'text-anchor':'end','font-size':13,...attrs},text);
  const headY=tableY;
  const col=totalLeg?[282,345,403,461,515,575]:[290,361,430,499,575];
  const totals=(field)=>detail.rows.every(p=>Number.isFinite(p[field]))?detail.rows.reduce((s,p)=>s+p[field],0):null;
  const line=(y)=>g.append(svg('line',{x1:15,y1:y,x2:575,y2:y,stroke:'#dce5df'}));
  const header=(y,labels,positions)=>{g.append(svg('rect',{x:12,y:y-17,width:566,height:24,rx:3,fill:'#edf3ef'}),svg('text',{x:20,y,'font-size':13,'font-weight':700},'政党'));labels.forEach((label,i)=>g.append(right(positions[i],y,label,{'font-weight':700})))};
  const partyLabel=(p,y)=>{const fill=(conf.office==='legislative'?seatColor:color)(p);g.append(svg('rect',{x:17,y:y-12,width:7,height:13,rx:2,fill}));const logo=logoFor(predictionParty(p));if(logo)appendCircularPartyLogo(g,logo,28,y-14,17,{'data-seat-logo':p});const t=svg('text',{x:51,y,'font-size':13},C.partyElectionLabel(p,row.year));if([...C.partyElectionLabel(p,row.year)].length>(totalLeg?11:13)){t.setAttribute('textLength',totalLeg?145:172);t.setAttribute('lengthAdjust','spacingAndGlyphs')}g.append(t)};
  if(breakdown){
   let top=tableY;
   const columns=[290,361,430,499,575],summaryColumns=[375,475,575],labels=['得票数','得票率','候选人数','当选人数','席次变化'];
   const printRow=(p,y,positions,fields,bold=false)=>fields.forEach((v,i)=>g.append(right(positions[i],y,v,bold?{'font-weight':700}:{})));
   const printTable=(b,summary=false)=>{
    const positions=summary?summaryColumns:columns,head=top+28;
    g.append(svg('text',{x:17,y:top,'font-size':15,'font-weight':700,'data-seat-ballot':b.ballot||'total'},b.title));
    header(head,summary?labels.slice(2):labels,positions);
    b.rows.forEach((p,i)=>{const y=head+25*(i+1);if(i%2===0)g.append(svg('rect',{x:12,y:y-17,width:566,height:24,fill:'#f8faf9'}));partyLabel(p.party,y);printRow(p,y,positions,[...(summary?[]:[number(p.votes),fmt(p.share,true)]),number(p.candidates),number(p.elected),signed(p.change)])});
    const sy=head+25*(b.rows.length+1);line(sy-17);g.append(svg('text',{x:20,y:sy,'font-size':13,'font-weight':700},'合计'));
    printRow(b.total,sy,positions,[...(summary?[]:[number(b.valid),fmt(b.valid>0?100:null,true)]),number(b.total.candidates),number(b.total.elected),signed(b.total.change)],true);
    top+=85+25*b.rows.length;
   };
   breakdown.sections.forEach(b=>printTable(b));
   g.setAttribute('data-seat-summary-top',String(top));printTable({...breakdown,title:'四类民代合计'},true);
   g.append(svg('text',{x:17,y:top+2,'font-size':11,fill:'#566c60'},'各票种独立计算得票率；旧制名单票非独立选票。合计不叠加票数。'));
   return g;
  }
  header(headY,totalLeg?['候选人票','得票率','直选参选','直选当选','总席次','席次变化']:['得票数','得票率','候选人数','当选人数','席次变化'],col);
  detail.rows.forEach((p,i)=>{const y=headY+25*(i+1);if(i%2===0)g.append(svg('rect',{x:12,y:y-17,width:566,height:24,fill:'#f8faf9'}));partyLabel(p.party,y);[number(p.votes),fmt(p.share,true),number(p.candidates),...(totalLeg?[number(p.directElected)]:[]),number(p.elected),signed(delta(p))].forEach((v,j)=>g.append(right(col[j],y,v)));});
  const sumY=headY+25*(tableRows+1);line(sumY-17);g.append(svg('text',{x:20,y:sumY,'font-size':13,'font-weight':700},'合计'));[number(detail.valid),fmt(detail.valid>0?100:null,true),number(totals('candidates')),...(totalLeg?[number(totals('directElected'))]:[]),number(total),signed(prior?total-[...priorSeats.values()].reduce((a,b)=>a+b,0):null)].forEach((v,j)=>g.append(right(col[j],sumY,v,{'font-weight':700})));
  g.append(svg('text',{x:17,y:sumY+22,'font-size':11,fill:'#566c60'},detail.note));
  if(prior&&[...priorSeats].some(([p,n])=>n>0&&!detail.rows.some(r=>partyKey(r.party)===p)))g.append(svg('text',{x:17,y:sumY+36,'font-size':10,fill:'#566c60'},'合计变化含上届有席但本届未参选政党。'));
  if(detail.list){
   const ly=sumY+62;g.append(svg('text',{x:17,y:ly,'font-size':14,'font-weight':700},detail.list.old?'旧制名单席次计算票（非独立选票）':'不分区政党票（独立选票）'));
   header(ly+26,['得票数','得票率','名单人数','名单当选'],[290,361,460,575]);
   const listRows=detail.rows.filter(p=>Number.isFinite(p.listVotes));let i=0;for(const p of listRows){const y=ly+26+24*(++i);partyLabel(p.party,y);g.append(right(290,y,number(p.listVotes)),right(361,y,fmt(detail.list.valid>0?p.listVotes/detail.list.valid*100:null,true)),right(460,y,number(p.listCandidates)),right(575,y,number(p.listElected)))}
   const sy=ly+26+24*(i+1);line(sy-17);g.append(svg('text',{x:20,y:sy,'font-size':13,'font-weight':700},'合计'),right(290,sy,number(detail.list.valid),{'font-weight':700}),right(361,sy,fmt(detail.list.valid>0?100:null,true),{'font-weight':700}),right(460,sy,number(listRows.length&&listRows.every(p=>Number.isFinite(p.listCandidates))?listRows.reduce((n,p)=>n+p.listCandidates,0):null),{'font-weight':700}),right(575,sy,number(listRows.length&&listRows.every(p=>Number.isFinite(p.listElected))?listRows.reduce((n,p)=>n+p.listElected,0):null),{'font-weight':700}));
  }

 return g;
}
let parliamentDisplay='full';const parliamentSources=new WeakMap();
function parliamentModes(summaryAvailable){
 return [['chart','仅半圆图（含过半刻度）'],...(summaryAvailable?[['summary','半圆图＋简洁统计（合计表）']]:[]),['full','半圆图＋完整统计']];
}
function parliamentMode(value,summaryAvailable){return parliamentModes(summaryAvailable).some(([key])=>key===value)?value:'full';}
function parliamentModeTitle(value){return ({chart:'半圆图',summary:'简洁统计',full:'完整统计'})[value]||'完整统计';}
function applyParliamentMode(cards,mode){
 for(const card of cards){
  const shown=card.querySelector('svg[data-seat-only-height]'),original=parliamentSources.get(shown);
  if(!original)continue;
  const next=parliamentDisplayGraph(original,mode);
  shown.replaceChildren(...next.childNodes);shown.setAttribute('viewBox',next.getAttribute('viewBox'));shown.setAttribute('aria-label',next.getAttribute('aria-label'));
 }
}
function parliamentDisplayGraph(original,mode){
 const clone=original.cloneNode(true),height=Number(clone.dataset.seatOnlyHeight),marker=clone.querySelector('[data-seat-scale="linear"]');
 if(!marker||!Number.isFinite(height))return clone;
 if(mode==='full')return clone;
 const box=clone.getAttribute('viewBox').split(/\s+/).map(Number),summary=clone.querySelector('[data-seat-ballot="total"]'),top=Number(clone.getAttribute('data-seat-summary-top'));
 if(mode==='summary'&&summary&&Number.isFinite(top)){
  while(marker.nextSibling&&marker.nextSibling!==summary)marker.nextSibling.remove();
  const group=svg('g',{transform:'translate(0 '+(height+18-top)+')'});
  while(marker.nextSibling)group.append(marker.nextSibling);
  clone.append(group);box[3]=height+18+box[3]-top;
 }else if(mode==='chart'){while(marker.nextSibling)marker.nextSibling.remove();box[3]=height;}
 clone.setAttribute('viewBox',box.join(' '));clone.firstElementChild.setAttribute('height',box[3]);return clone;
}
function renderParliaments(out,rows,conf,totalLeg){
 const section=node('section','trend-parliament-section');
 section.append(node('h4','','历届席次分布'),node('p','data-help','每个圆点代表一席，横条标记过半所需的最少席次；政党排列不表示结盟。'+(totalLeg?'完整统计按四类民代分别列示，合计表仅汇总候选人数、当选人数和席次变化。':'统计表列示本届参选政党及无党籍。')+' 席次变化与上一届可比选举比较；缺档、首届或辖区不可比显示 —。政党更名合并统计；原县、原市分别计算。'));
 section.dataset.seatSummary=String(!!totalLeg);
 const grid=node('div','trend-parliament-grid');section.append(grid);
 const groups=new Map();for(const row of rows){if(!groups.has(row.year))groups.set(row.year,[]);groups.get(row.year).push(row)}
 if([...groups.values()].some(list=>list.length>1))grid.classList.add('trend-parliament-paired-grid');
 for(const list of groups.values()){
  for(const row of list){
   const title=row.label+(row.scopeLabel?' · '+row.scopeLabel:'')+' · 席次分布',graph=parliamentSvg(row,conf,totalLeg);
   const item=card(title,graph?'':(({na:'不适用',unknown:'待核实',missing:'缺档',error:'读取失败'}[row.status]||'待核实')+'：'+(row.reason||'无完整席次资料')),graph?parliamentDisplayGraph(graph,'full'):null);
   if(graph){
    // Keep one detached source for batch exports; never duplicate SVG IDs in the live document.
    const shown=item.querySelector('svg[data-seat-only-height]');parliamentSources.set(shown,graph);

   }
   item.classList.add('trend-parliament-card');item.dataset.seatYear=String(row.year);item.dataset.seatTitle=row.label+(row.scopeLabel?' · '+row.scopeLabel:'');item.dataset.seatCategory=({all:conf.office==='council'?'所有议员':'所有民代',regional:conf.office==='council'?'区域议员':'区域民代',plains:'平地少数民族',mountain:'山地少数民族',indigenous:'少数民族（合设）',party:'不分区民代'})[conf.electorate]||'';item.dataset.seatMissing=graph?'':(row.reason||'无完整席次资料');if(list.length>1)item.classList.add('trend-parliament-pair');grid.append(item);
  }
 }
 out.append(section);
}
// Keep the two predecessor jurisdictions in one chronological grid cell.
function parliamentExportGroups(cards){
 const groups=[],pairs=new Map();
 for(const card of cards){
  if(!card.classList.contains('trend-parliament-pair')){groups.push([card]);continue}
  const key=card.dataset.seatYear+'|'+card.dataset.seatCategory;
  if(!pairs.has(key)){const group=[];pairs.set(key,group);groups.push(group)}
  pairs.get(key).push(card);
 }
 return groups;
}
// Assemble selected seat cards as one vector image, without rasterizing each card.
function combinedParliamentGraph(cards,conf,mode,requestedColumns){
 const groups=parliamentExportGroups(cards),gap=18,padding=24,cardWidth=590,inset=10,tileWidth=cardWidth+2*inset,columns=Math.min(groups.length,requestedColumns|| (groups.length<=4?2:groups.length<=9?3:4));
 const width=padding*2+columns*tileWidth+(columns-1)*gap;
 const tiles=groups.map(group=>group.map(card=>{
  const visible=card.querySelector('svg[data-seat-only-height]'),original=parliamentSources.get(visible)||visible,category=card.dataset.seatCategory||'';
  let graph,height;
  if(original){
   graph=parliamentDisplayGraph(original,mode);
   height=Number(graph.getAttribute('viewBox').split(/\s+/)[3]);
   if(conf.electorate==='minority'){const heading=graph.querySelector('[data-seat-year]');if(heading)heading.textContent+=' · '+category;}
  }else{
   height=180;graph=svg('svg',{viewBox:'0 0 '+cardWidth+' '+height,'font-family':'Arial, Microsoft YaHei, sans-serif'});
   graph.append(svg('rect',{width:cardWidth,height,fill:'#fff'}),svg('text',{x:17,y:29,'font-size':17,'font-weight':700,fill:'#31473e'},card.dataset.seatTitle+(conf.electorate==='minority'?' · '+category:'')),svg('text',{x:cardWidth/2,y:85,'text-anchor':'middle','font-size':16,fill:'#687b70'},'暂无完整席次资料'));
   window.HistoryExport.wrap(card.dataset.seatMissing||'缺档',72).slice(0,3).forEach((line,i)=>graph.append(svg('text',{x:cardWidth/2,y:110+i*17,'text-anchor':'middle','font-size':12,fill:'#687b70'},line)));
  }
  return{graph,height};
 }));
 const rows=[];for(let i=0;i<tiles.length;i+=columns)rows.push(tiles.slice(i,i+columns));
 const title=offices[conf.office]+' · '+(conf.county||'所有县市')+' · 历届席次分布';
 const category=conf.electorate==='minority'?'少数民族'+(conf.office==='council'?'议员':'民代'):(cards[0].dataset.seatCategory||'');
 const head=96;
 // A shared party-color key makes the graph-only version readable without tables.
 const legend=new Map();if(mode==='chart')for(const card of cards)for(const rect of card.querySelectorAll('[data-seat-bar-party]')){const party=rect.getAttribute('data-seat-bar-party');if(!legend.has(party))legend.set(party,rect.getAttribute('fill'));}
 const legendItems=[];let lx=padding,ly=0;
 for(const [party,color] of legend){const itemWidth=26+Array.from(party).reduce((n,ch)=>n+(/[^\x00-\x7f]/.test(ch)?13:7),0);if(lx+itemWidth>width-padding){lx=padding;ly+=23}legendItems.push({party,color,x:lx,y:ly});lx+=itemWidth;}
 const contentHeight=Math.max(...tiles.flat().map(t=>t.height)),tileHeight=contentHeight+2*inset;
 const bodyHeight=rows.length*tileHeight+(rows.length-1)*gap;
 const height=head+bodyHeight+(legendItems.length?ly+54:0)+padding;
 const out=svg('svg',{viewBox:'0 0 '+width+' '+height,role:'img','aria-label':title,'font-family':'Arial, Microsoft YaHei, sans-serif',fill:'#31473e'});
 out.append(svg('rect',{width,height,fill:'#f5f7f5'}),svg('rect',{x:padding,y:14,width:width-2*padding,height:65,rx:8,fill:'#fff'}),svg('text',{x:width/2,y:44,'text-anchor':'middle','font-size':25,'font-weight':700,fill:'#24483b'},title),svg('text',{x:width/2,y:65,'text-anchor':'middle','font-size':14,fill:'#63766b'},category+' · '+parliamentModeTitle(mode)));
 let y=head;
 function place(t,x,y,w,h){t.graph.setAttribute('x',x);t.graph.setAttribute('y',y);t.graph.setAttribute('width',w);t.graph.setAttribute('height',h);out.append(t.graph);}
 for(const row of rows){
  const startX=padding+(columns-row.length)*(tileWidth+gap)/2;
  row.forEach((group,i)=>{
   const x=startX+i*(tileWidth+gap);
   out.append(svg('rect',{x,y,width:tileWidth,height:tileHeight,rx:8,fill:'#fff',stroke:'#dce5df','stroke-width':1}));
   if(group.length===1){place(group[0],x+inset,y+inset,cardWidth,group[0].height);return}
   // Original county and city remain separate charts; scale both equally
   // inside the same outer card, retaining titles, tables and aspect ratios.
   const separation=12,slot=(contentHeight-separation*(group.length-1))/group.length;
   const scale=Math.min(1,slot/Math.max(...group.map(t=>t.height)));
   group.forEach((t,j)=>{
    const slotY=y+inset+j*(slot+separation),w=cardWidth*scale,h=t.height*scale;
    place(t,x+inset+(cardWidth-w)/2,slotY,w,h);
    if(j<group.length-1)out.append(svg('line',{x1:x+inset+12,y1:slotY+slot+separation/2,x2:x+tileWidth-inset-12,y2:slotY+slot+separation/2,stroke:'#dce5df','stroke-width':1}));
   });
  });
  y+=tileHeight+gap;
 }
 for(const item of legendItems)out.append(svg('rect',{x:item.x,y:y+item.y+4,width:11,height:11,rx:2,fill:item.color}),svg('text',{x:item.x+16,y:y+item.y+14,'font-size':12},item.party));
 return out;
}
function addParliamentBatchExport(out,conf){
 const sections=[...out.querySelectorAll('.trend-parliament-section')];if(!sections.length)return;
 const cards=[...out.querySelectorAll('.trend-parliament-card')].sort((a,b)=>Number(a.dataset.seatYear)-Number(b.dataset.seatYear));if(!cards.length)return;
 const toolbar=node('div','trend-parliament-export'),title=node('strong','','历届席次图显示与导出'),controls=node('div','trend-parliament-export-controls'),formatLabel=node('label','','显示与导出内容'),format=node('select'),columnsLabel=node('label','','排列列数'),columns=node('select');
 const summaryAvailable=sections.some(section=>section.dataset.seatSummary==='true');
 format.id='parliamentDisplayMode';
 for(const [value,label] of parliamentModes(summaryAvailable))format.append(new Option(label,value));
 format.value=parliamentMode(parliamentDisplay,summaryAvailable);
 function update(){parliamentDisplay=format.value;applyParliamentMode(cards,format.value)}
 format.onchange=update;update();
 for(const [value,text] of [['0','自动'],['1','1列'],['2','2列'],['3','3列'],['4','4列']])columns.append(new Option(text,value));columns.value='0';
 formatLabel.append(format);columnsLabel.append(columns);controls.append(formatLabel,columnsLabel);
 const status=node('p','data-help'),missing=cards.filter(c=>c.dataset.seatMissing).length,summary=new Set(cards.map(c=>c.dataset.seatYear)).size+' 届 · '+parliamentExportGroups(cards).length+' 个拼图单元（'+cards.length+' 张原图）'+(missing?'（含 '+missing+' 张缺档提示）':'');status.textContent=summary;status.setAttribute('role','status');
 for(const ext of ['SVG','PNG','PDF']){const b=node('button','button quiet','合并导出 '+ext);b.type='button';b.onclick=async()=>{const inputs=[...controls.querySelectorAll('button,select')];inputs.forEach(i=>i.disabled=true);status.textContent=summary;try{const graph=combinedParliamentGraph(cards,conf,format.value,Number(columns.value));await chartExport(graph,(conf.county||'所有县市')+'-历届席次分布-'+parliamentModeTitle(format.value),ext==='PDF'?'PDF':ext==='PNG',{status});}catch(e){status.textContent=e.message||'导出失败，请重试'}finally{inputs.forEach(i=>i.disabled=false)}};controls.append(b);}
 toolbar.append(title,controls,status);sections[0].before(toolbar);
}
function partySeries(rows,listMode=false,allLegislativeParties=false,retainDemocraticAlliance=false,voteHistory=null){
 const totals=new Map();for(const r of rows)for(const [p,v] of Object.entries(r.parties||{}))totals.set(p,(totals.get(p)||0)+v);
 const meta=new Map();for(const r of rows)for(const [p,m] of Object.entries(r.partyMeta||{}))meta.set(p,m);
 const sorted=[...totals].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'zh')).map(x=>x[0]),groups=voteHistory?T.voteShareTrendGroups(rows,voteHistory):listMode?T.partyListTrendGroups(rows,retainDemocraticAlliance):null,top=allLegislativeParties?T.legislativeSeatTrendParties(rows):groups?groups.individual:sorted.slice(0,7),rest=allLegislativeParties?[]:groups?groups.other:sorted.slice(7);
 const series=top.map(p=>({name:displayParty(meta.get(p)?.label||p),color:(allLegislativeParties||voteHistory?seatColor:listMode?listColor:color)(meta.get(p)?.party||p),get:r=>T.partyTrendValue(r,p),tooltip:r=>r.candidateDetails?correctCandidateName(T.candidateTrendTooltip(r,p)):'',party:p,entries:r=>T.candidateTrendEntries(r,p,{office:settings().office})}));
 if(rest.length)series.push({name:'其他政党',color:color('其他政党'),get:r=>T.partyTrendValue(r,'',rest),tooltip:r=>r.candidateDetails?correctCandidateName(rest.map(p=>T.candidateTrendTooltip(r,p)).filter(Boolean).join('\n')):'',parties:rest,entries:r=>T.candidateTrendEntries(r,rest,{office:settings().office})});
 return series;
}
function applicableTrendRows(rows){return rows.filter(r=>r.status!=='na')}
function renderLegislativePart(conf,anchor,out,nested=false){
 const ballot=conf.electorate,national=!conf.county,isLeg=conf.office==='legislative';
 const seatBallot=!isLeg||national||ballot==='all'||ballot==='regional';
 const effective=T.trendEffectiveSelection(conf),allSeats=isLeg&&ballot==='all'&&national;
 const prepared=isLeg?new Map(models.filter(item=>item.snapshot).map(item=>[item,legislativeTrendCache.read(item.snapshot,conf,anchor)])):null;
 let seatRows=seatBallot?models.flatMap(item=>{
  if(item.summary&&!isLeg)return item.summary[ballot].map(T.councilSeatRow);
  if(!item.snapshot)return[{year:item.year,label:String(item.year),complete:false,reason:item.error,status:'error',parties:{},values:{}}];
  if(isLeg)return prepared.get(item).seats;
  return T.councilBallotRows(item.snapshot,{...conf,electorate:ballot}).map(T.councilSeatRow);
 }):[];
 let voteRows=models.flatMap(item=>item.summary&&!isLeg?item.summary[ballot]:item.snapshot?isLeg?prepared.get(item).votes:T.councilBallotRows(item.snapshot,conf):[{year:item.year,label:String(item.year),complete:false,reason:item.error,status:'error',parties:{},votes:{},valid:null}]);
 const omitted=new Set([...seatRows,...voteRows].filter(r=>r.status==='na').map(r=>r.year+'|'+(r.county||''))).size;
 seatRows=applicableTrendRows(seatRows);voteRows=applicableTrendRows(voteRows);
 if(!seatRows.length&&!voteRows.length){legislativeExport={seatRows:[],seatSeries:[],voteRows:[],voteSeries:[],ballot,seatBallot};lastRows=[];$('trendCsv').disabled=true;if(!nested){$('trendStatus').textContent='所选届次及范围均未设置该类型选举。';out.append(node('p','data-help','没有适用的届次；请选择其他选举类别或地区。'));}return false;}
 const allRows=[...seatRows,...voteRows],missing=allRows.filter(r=>!r.complete);
 $('trendStatus').textContent=new Set(allRows.map(r=>r.year)).size+' 届适用 · '+(allRows.length-missing.length)+' 条完整指标结果'+(omitted?' · 已排除 '+omitted+' 条未设置该类型选举的地区/届次':'')+(missing.length?' · '+missing.map(r=>r.label+(r.scopeLabel?' '+r.scopeLabel:'')+' '+(seatRows.includes(r)?'席次':'得票率')+'：'+r.reason).join('；'):'');
 if(T.historicalCountyFamily(conf.county).length>1)out.append(node('p','data-help','升格前的原县、原市分别统计；合并后显示新的直辖市，跨边界不连线。'));
 let seatSeries=[];
 if(seatBallot&&seatRows.length){
  seatSeries=partySeries(seatRows,false,true);
  const seatType=allSeats?'全部民代':ballot==='all'?(isLeg?'区域民代':'全部议员'):({regional:isLeg?'区域民代':'区域议员',plains:'平地少数民族',mountain:'山地少数民族',party:'不分区',indigenous:'少数民族（合设）'}[ballot]||ballot);
  const title=(isLeg?'立法机构':'县市议员')+' · '+seatType+' · 政党当选席次趋势';
  const note=allSeats?'区域、平地与山地少数民族、不分区及旧制侨选的正式当选席次合计。':national?(isLeg?'仅计所选民代类别在全部地区正式当选的席次。':'仅计所选议员类别在全部地区正式当选的席次。'):isLeg?'仅计该范围区域民代的正式当选席次；其余类型不分摊到县市。':'按所选类别统计；全部议员包含区域、平地、山地及少数民族（合设）席次。';
  appendTrendCharts(out,seatRows,seatSeries,title,note,{stack:true,integer:true,seatDetail:allSeats},conf.county);
  if(seatRows.length)renderParliaments(out,seatRows,{...effective,metric:'party'},allSeats);
 }
 const listMode=listVoteChart(conf);
 const voteHistory=[...baselineModels.values()].flatMap(item=>{
  if(!item.snapshot)return [];
  if(!isLeg)return T.councilBallotRows(item.snapshot,conf);
  const history=legislativeTrendCache.read(item.snapshot,conf,anchor);
  // A list-ballot subtotal does not elect county seats; all-ballot charts use the list seat allocation, not district seats.
  const qualifyingSeats=listMode?(conf.county?[]:legislativeTrendCache.read(item.snapshot,{...conf,electorate:'party'},anchor).seats):history.seats;
  return history.votes.map(r=>({...r,officialSeats:qualifyingSeats.filter(s=>s.complete&&(s.county||'')===(r.county||'')&&(!s.scopeSeries||s.scopeSeries===r.scopeSeries)).reduce((acc,s)=>{for(const [p,n] of Object.entries(s.parties||{}))if(Number.isSafeInteger(n)&&n>0){const k=listMode?T.partyListTrendKey(p):p;acc[k]=(acc[k]||0)+n}return acc},Object.create(null))}));
 });
 const voteSeries=partySeries(voteRows,listMode,false,false,voteHistory),voteType=ballot==='all'?(isLeg?'不分区':'全部议员'):({regional:'区域',plains:'平地少数民族',mountain:'山地少数民族',party:'不分区',indigenous:'少数民族（合设）'}[ballot]||ballot);
 const voteSubject=ballot==='all'?(isLeg?'不分区民代':'全部议员'):voteType+(isLeg?'民代':'议员');
 const voteTitle=voteSubject+' · '+(isLeg&&(ballot==='all'||ballot==='party')?'政党票／旧制席次计算票得票率趋势':'候选人票得票率趋势（按所属政党汇总）');
 const groupingNote='按当前选举类别、区域与票种，单列曾取得正式席次或任一届得票率达到5%的政党；其余归入其他政党，无党籍单列。';
 const voteNote=groupingNote+(isLeg&&(ballot==='all'||ballot==='party')?'2008年前为各党推荐的区域与少数民族候选人票汇总，用于分配名单席次；2008年起为独立政党票。两种票源分别绘制，不跨制度连线。2008年前以扣除无党籍后的政党得票总数为分母；2008年起按实际政党票计算。':!isLeg&&ballot==='all'?'区域和少数民族选票分别统计后汇总党派候选人票，分母为这些票数之和；选民可能投不同类别选票，不代表单一选民支持率。':'每个政党的候选人得票之和除以当前票种、当前范围的有效票；各党占比合计为100%。');
 if(voteRows.length)appendTrendCharts(out,voteRows,voteSeries,voteTitle,voteNote,{pct:true,breakOld:isLeg&&(ballot==='all'||ballot==='party'),voteHistory},conf.county);
 const valuesTable=(rows,series,pct,title,displayedOnly=false)=>{
  const wrap=node('div','history-table-wrap'),table=node('table','history-candidate-table'),head=node('thead'),tr=node('tr');
  for(const heading of ['届次','当届地区','投票日期',...series.map(s=>s.name),displayedOnly?'显示合计':'合计'])tr.append(node('th','',heading));head.append(tr);table.append(head);
  const body=node('tbody');for(const r of rows){const item=node('tr');item.append(node('td','',r.label),node('td','',r.county||'全部地区'),node('td','',r.dates?.join(' / ')||'—'));
   for(const s of series)item.append(node('td','',fmt(s.get(r),pct)));
   item.append(node('td','',r.complete?fmt(displayedOnly?series.reduce((n,s)=>n+(s.get(r)??0),0):Object.values(r.parties).reduce((n,v)=>n+v,0),pct):'—'));body.append(item)}
  table.append(body);wrap.append(node('h4','',title),table);out.append(wrap);
 };
 if(seatBallot&&seatRows.length)valuesTable(seatRows,seatSeries,false,'当选席次逐届明细');
 if(voteRows.length)valuesTable(voteRows,voteSeries,true,'对应票种得票率逐届明细');
 if(!nested){const readout=node('div','trend-point-readout','点击图中的数据点查看对应届次。');readout.id='trendPointReadout';out.prepend(readout);}
 legislativeExport={seatRows,seatSeries,voteRows,voteSeries,ballot,seatBallot};
 lastRows=allRows;lastTitle='民代席次与得票率趋势';$('trendCsv').disabled=!allRows.length;
 renderedKey=JSON.stringify([conf.office,conf.year,conf.electorate,conf.county,conf.level,conf.focus,conf.metric,conf.party,conf.candidateScope,conf.candidate,range(conf).join(',')]);
}
function renderLegislative(conf,anchor,out){
 if(conf.electorate!=='minority'){renderLegislativePart(conf,anchor,out);return;}
 const ids=conf.office==='legislative'?['plains','mountain']:['plains','mountain','indigenous'];
 const groups=[],rows=[];
 for(const id of ids){
  if(id==='indigenous'&&!models.some(m=>{const s=m.snapshot;if(!s)return false;const offices=new Set(s.elections.filter(e=>e.office==='council').map(e=>e.election_id));return s.contests.some(c=>offices.has(c.election_id)&&C.identity(c.electorate)===id&&(!conf.county||T.historicalCountyFamily(conf.county).includes(norm(c.county_name))));}))continue;
  const section=node('section','trend-minority-section');section.append(node('h3','',({plains:'平地少数民族',mountain:'山地少数民族',indigenous:'少数民族（合设）'})[id]));
  if(renderLegislativePart({...conf,electorate:id},anchor,section,true)===false)continue;
  groups.push(legislativeExport);rows.push(...lastRows);out.append(section);
 }
 const readout=node('div','trend-point-readout','点击图中的数据点查看对应届次。');readout.id='trendPointReadout';out.prepend(readout);
 legislativeExport=groups;lastRows=rows;lastTitle='少数民族席次与得票率趋势';$('trendStatus').textContent=rows.length?new Set(rows.map(r=>r.year)).size+' 届适用 · 仅展示当届设置的少数民族选区；缺档仍保留':'所选届次及范围均未设置该类型选举。';if(!rows.length)out.append(node('p','data-help','没有适用的届次；请选择其他选举类别或地区。'));$('trendCsv').disabled=!rows.length;
 renderedKey=JSON.stringify([conf.office,conf.year,conf.electorate,conf.county,conf.level,conf.focus,conf.metric,conf.party,conf.candidateScope,conf.candidate,range(conf).join(',')]);
}

/* The selected years also drive a single grid of historical result maps.
   Reuse the historical geometry and candidate rows; never infer a missing winner. */
function trendMapRosterMatches(a,b){
 const identity=r=>JSON.stringify([r.number,r.name,r.party]);
 if(!a?.length||!b?.length||a.length!==b.length)return false;
 const left=new Set(a.map(identity)),right=new Set(b.map(identity));
 return left.size===a.length&&right.size===b.length&&[...left].every(k=>right.has(k));
}
// Use the published valid-vote field for the same geographic grain. A partial
// candidate table is not an independent denominator; official winners remain separate.
function trendMapEvidence(shard,conf){return T.localVoteEvidence(shard,conf,norm)}
function trendMapGroups(shard,conf){
 const town=conf.office==='township'||conf.level==='town',grain=town?'town':'county';
 const rows=T.trendCandidateRows(shard,conf.office,grain,'','',norm),groups=new Map(),evidence=trendMapEvidence(shard,conf);
 const key=(county,area)=>town?norm(county)+'|'+norm(area):norm(county);
 for(const r of rows){
  const k=key(r.county,r.town);if(!r.county||town&&!r.town)continue;
  if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);
 }
 const leading=conf.office==='president'||conf.office==='mayor'&&town;
 const knownParty=p=>C.historicalParty(p,norm)!=='政党资料缺失';
 function result(rs,checked,merged=false){
  if(!rs?.length)return null;
  if(merged){
   const combined=new Map();for(const r of rs){const k=JSON.stringify([r.number,r.name,r.party]),prev=combined.get(k);combined.set(k,prev?{...prev,votes:prev.votes+r.votes}:r)}rs=[...combined.values()];
  }
  const total=checked.valid;if(leading&&!(total>0))return null;
  const ordered=[...rs].sort((a,b)=>(b.votes??-1)-(a.votes??-1));
  const top=leading?ordered.filter(r=>r.votes===ordered[0].votes):ordered.filter(r=>JSON.stringify([String(r.number??''),norm(r.name)])===checked.winner);
  if(!top.length||!leading&&top.length!==1||top.some(r=>!knownParty(r.party)))return null;
  const winners=top.map(r=>({name:r.name,party:displayParty(norm(r.party)),votes:Number.isSafeInteger(r.votes)&&r.votes>=0?r.votes:null,share:total>0&&Number.isSafeInteger(r.votes)&&r.votes>=0?r.votes/total*100:null}));
  return {party:winners.length>1?'并列':winners[0].party,winners};
 }
 return f=>{
  const county=norm(f.county||f.name),area=norm(f.name||f.town),k=key(county,area);
  if(town&&conf.office==='president'&&shard.year<=2000&&county==='台南市'&&area==='中区、西区（合并）'){
   const a=groups.get(key(county,'中区')),b=groups.get(key(county,'西区'));
   const av=a&&evidence(county,'中区',a).valid,bv=b&&evidence(county,'西区',b).valid;
   return trendMapRosterMatches(a,b)&&Number.isSafeInteger(av)&&Number.isSafeInteger(bv)?result([...a,...b],{valid:av+bv},true):null;
  }
  const records=groups.get(k),value=records&&result(records,evidence(county,area,records));
  return value||(!records&&conf.office==='township'&&C.townshipScopeStatus({snapshot:shard,county,town:area,normalize:norm})==='not-held'?{party:'未举行直选',winners:[]}:null);
 };
}

/* Export table uses the same geographic grain and historical scope as the map.
   Keep source-backed results even if the corresponding boundary is unavailable. */
function trendMapTableGroups(shard,conf,shapes){
 const town=conf.office==='township'||conf.level==='town',leading=conf.office==='president'||conf.office==='mayor'&&town;
 const groups=new Map(),key=(c,t)=>town?norm(c)+'|'+norm(t):norm(c),evidence=trendMapEvidence(shard,conf);
 for(const r of T.trendCandidateRows(shard,conf.office,town?'town':'county','','',norm)){
  if(!r.county||town&&!r.town)continue;const k=key(r.county,r.town);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)
 }
 const scope=new Set(shapes.map(f=>norm(f.county||f.name))),records=[],used=new Set();
 const official=r=>r.elected===true||r.elected==='true';
 function add(c,t,rs,unmapped=false,merged=false,approximate=false){
  if(!rs?.length)return;
  const checked=merged?(()=>{const a=groups.get(key(c,'中区')),b=groups.get(key(c,'西区')),av=evidence(c,'中区',a).valid,bv=evidence(c,'西区',b).valid;return {valid:Number.isSafeInteger(av)&&Number.isSafeInteger(bv)?av+bv:null,winner:null}})():evidence(c,t,rs);
  if(merged){const m=new Map();for(const r of rs){const k=JSON.stringify([r.number,r.name,r.party]),p=m.get(k);m.set(k,p?{...p,votes:Number.isSafeInteger(p.votes)&&Number.isSafeInteger(r.votes)?p.votes+r.votes:null}:r)}rs=[...m.values()]}
  const valid=checked.valid;
  const max=valid>0?Math.max(...rs.map(r=>r.votes)):null;
  const rows=[...rs].sort((a,b)=>(Number.isFinite(b.votes)?b.votes:-1)-(Number.isFinite(a.votes)?a.votes:-1)||Number(a.number||0)-Number(b.number||0)).map(r=>({
   number:r.number??'',name:conf.office==='president'?HistoryPresidential.ticketName(shard.year,r.name):r.name,party:displayParty(norm(r.party||'政党资料缺失')),votes:Number.isSafeInteger(r.votes)&&r.votes>=0?r.votes:null,share:valid>0?r.votes/valid*100:null,leader:leading&&max!==null&&r.votes===max,elected:!leading&&(checked.winner!==null?JSON.stringify([String(r.number??''),norm(r.name)])===checked.winner:official(r))
  }));
  records.push({county:c,town:t,area:[c,t].filter(Boolean).join(' · '),rows,unmapped,approximate,valid,electionDay:checked.electionDay===true});
 }
 for(const f of shapes){
  const c=norm(f.county||f.name),t=town?norm(f.name||f.town):'',k=key(c,t);
  if(town&&conf.office==='president'&&shard.year<=2000&&c==='台南市'&&t==='中区、西区（合并）'){
   const ak=key(c,'中区'),bk=key(c,'西区'),a=groups.get(ak),b=groups.get(bk),status=C.historicalBoundaryStatus(f);
   if(trendMapRosterMatches(a,b)){add(c,t,[...a,...b],status==='unresolved',true,status==='approximate');used.add(ak);used.add(bk)}
   continue
  }
  if(groups.has(k)){const status=C.historicalBoundaryStatus(f);add(c,t,groups.get(k),status==='unresolved',false,status==='approximate');used.add(k)}
 }
 for(const [k,rs] of groups){const c=norm(rs[0].county),t=town?norm(rs[0].town):'';if(!used.has(k)&&scope.has(c))add(c,t,rs,true)}
 return records.sort((a,b)=>C.compareResultRows({county:a.county,town:a.town,votes:0},{county:b.county,town:b.town,votes:0},'township'));
}
function trendMapTableEntries(groups,mode,leading){
 if(mode==='none')return [];
 return groups.map(g=>({...g,rows:g.rows.filter(r=>mode==='all'||(leading?r.leader:r.elected))})).filter(g=>g.rows.length)
}
function trendMapTextWidth(s){return Array.from(String(s??'')).reduce((n,c)=>n+(/[^\x00-\x7f]/.test(c)?2:1),0)}
function trendMapTableBlocks(groups,mode,leading){
 const rows=trendMapTableEntries(groups,mode,leading),n=rows.reduce((a,g)=>a+g.rows.length+1,0),cols=Math.min(5,Math.max(1,Math.ceil(n/95))),blocks=Array.from({length:cols},()=>({groups:[],weight:0}));
 let i=0;for(const g of rows){
  const weight=1+g.rows.reduce((a,r)=>a+Math.max(1,Math.ceil(trendMapTextWidth(r.name)/23),Math.ceil(trendMapTextWidth(r.party)/17)),0);
  if(i<cols-1&&blocks[i].groups.length&&blocks[i].weight+weight>Math.ceil(n/cols)*1.12)i++;
  blocks[i].groups.push(g);blocks[i].weight+=weight
 }
 return blocks.filter(b=>b.groups.length)
}
function trendMapExportTile(slot,conf,mode,mark){
 const leading=conf.office==='president'||conf.office==='mayor'&&conf.level==='town',blocks=trendMapTableBlocks(slot.groups||[],mode,leading),blockW=570,gap=12,pad=16;
 const width=Math.max(600,pad*2+blocks.length*blockW+Math.max(0,blocks.length-1)*gap),mapH=405,header=52,legendY=header+mapH+22;
 const graph=svg('svg',{viewBox:'0 0 '+width+' 600','font-family':'Microsoft YaHei, PingFang SC, Arial, sans-serif',fill:'#253d34',role:'img','aria-label':slot.heading||label(slot.item.year,conf.office)});
 const bg=svg('rect',{width,height:600,fill:'#fff'});graph.append(bg);
 const text=(x,y,s,size=13,attrs={})=>graph.append(svg('text',{x,y,'font-size':size,...attrs},String(s??'')));
 text(width/2,25,slot.heading||label(slot.item.year,conf.office),20,{'text-anchor':'middle','font-weight':700});
 text(width/2,43,[offices[conf.office],conf.level==='town'||conf.office==='township'?'乡镇市区':'县市',slot.publication].filter(Boolean).join(' · '),12,{'text-anchor':'middle',fill:'#68796f'});
 if(slot.graph){
  const map=slot.graph.cloneNode(true);map.querySelectorAll('title').forEach(n=>n.remove());map.querySelectorAll('path').forEach(p=>p.classList.remove('trend-map-hover'));
  const mapW=Math.min(width-80,720),mapX=(width-mapW)/2;
  for(const [k,v] of Object.entries({x:mapX,y:header,width:mapW,height:mapH-36}))map.setAttribute(k,v);graph.append(map);
  const vb=map.getAttribute('viewBox').split(/\s+/).map(Number),factor=Math.min(mapW/vb[2],(mapH-36)/vb[3]),pixelsPerKm=factor*10000/6371.0088;
  const km=[.01,.02,.05,.1,.2,.5,1,2,5,10,20,50,100,200].reduce((a,b)=>Math.abs(b*pixelsPerKm-90)<Math.abs(a*pixelsPerKm-90)?b:a);
  const length=km*pixelsPerKm,sx=mapX+18,sy=header+mapH-13,nx=mapX+mapW-16,ny=header+15;
  graph.append(svg('path',{d:'M'+nx+' '+(ny+10)+' l-8 28 8 -6 8 6Z',fill:'#365d49'}));text(nx,ny+4,'N',11,{'text-anchor':'middle'});
  graph.append(svg('rect',{x:sx,y:sy,width:length/2,height:5,fill:'#365d49'}),svg('rect',{x:sx+length/2,y:sy,width:length/2,height:5,fill:'#fff',stroke:'#365d49','stroke-width':.6}));text(sx,sy-4,'0',10,{'text-anchor':'middle'});text(sx+length,sy-4,km<1?Math.round(km*1000)+' m':km+' km',10,{'text-anchor':'middle'});
  text(width-pad,sy,'主图比例尺 · 离岛移位示意',10,{'text-anchor':'end',fill:'#68796f'});
 }else{text(width/2,header+mapH/2,slot.error||'地图暂不可用',16,{'text-anchor':'middle',fill:'#68796f'})}
 let lx=pad,ly=legendY;
 for(const [party,fill] of slot.legend||[]){const itemW=22+trendMapTextWidth(party)*7;if(lx+itemW>width-pad){lx=pad;ly+=20}graph.append(svg('rect',{x:lx,y:ly-10,width:11,height:11,rx:2,fill,stroke:'#a2b1a8','stroke-width':.5}));text(lx+15,ly,party,12);lx+=itemW}
 const tableY=ly+30;let bottom=tableY;
 if(mode!=='none'){
  text(pad,tableY,mode==='all'?'候选人得票情况':leading?'各地区得票领先候选人':'当选人得票情况',15,{'font-weight':700});
  if(!blocks.length){text(pad,tableY+25,'当前范围暂无可列示的候选人记录。',12,{fill:'#68796f'});bottom=tableY+30}
  for(const [i,block] of blocks.entries()){
   const x=pad+i*(blockW+gap);let y=tableY+12;
   const headers=[['号次',10],['候选人',52],['政党',230],['得票数',392],['得票率',469],[leading?'领先':'当选',526]];
   graph.append(svg('rect',{x,y,width:blockW,height:23,rx:3,fill:'#e8f1eb'}));for(const [h,offset] of headers)text(x+offset,y+16,h,11,{'font-weight':700});y+=23;
   for(const group of block.groups){
    const groupLabel=group.area+(group.unmapped?'（边界待核）':group.approximate?'（边界近似重建）':'')+(group.valid===null?'（有效票待核）':group.electionDay?'（投票日计票）':'');
    const lines=HistoryExport.wrap(groupLabel,75),gh=lines.length*14+5;
    graph.append(svg('rect',{x,y,width:blockW,height:gh,fill:'#f0f4f1'}));lines.forEach((s,j)=>text(x+7,y+13+j*14,s,11,{'font-weight':600}));y+=gh;
    for(const [j,r] of group.rows.entries()){
     const nameLines=HistoryExport.wrap(r.name,23),partyLines=HistoryExport.wrap(r.party,17),rh=Math.max(20,Math.max(nameLines.length,partyLines.length)*14+6);
     if(j%2===1)graph.append(svg('rect',{x,y,width:blockW,height:rh,fill:'#fafcfb'}));
     const mid=y+14;text(x+10,mid,r.number||'—',11);
     nameLines.forEach((s,k)=>text(x+52,mid+k*14,s,12));
     graph.append(svg('rect',{x:x+215,y:y+5,width:10,height:10,rx:2,fill:color(r.party)}));
     partyLines.forEach((s,k)=>text(x+230,mid+k*14,s,11));
     text(x+457,mid,fmt(r.votes),12,{'text-anchor':'end'});text(x+514,mid,fmt(r.share,true),11,{'text-anchor':'end'});
     if(leading&&r.leader)graph.append(svg('circle',{cx:x+542,cy:y+10,r:4,fill:'#206b55','aria-label':'得票领先'}));
     if(!leading&&r.elected&&mark)graph.append(svg('image',{href:mark,x:x+534,y:y+2,width:16,height:16,'aria-label':'当选'}));
     y+=rh;graph.append(svg('line',{x1:x,y1:y,x2:x+blockW,y2:y,stroke:'#e1e8e2','stroke-width':.5}))
    }
   }
   bottom=Math.max(bottom,y)
  }
 }
 const foot=bottom+23;
 text(pad,foot,leading?'领先按本统计单元得票判定，不代表单独当选。':'当选标记依据当届正式结果；未核实资料不推定。',11,{fill:'#68796f'});
 if(mode!=='none')text(pad,foot+16,'得票率须与同范围、同计票口径的有效票核对；未核实则留空，不影响正式当选记录。',11,{fill:'#68796f'});
 const height=foot+(mode==='none'?18:34);bg.setAttribute('height',height);graph.setAttribute('viewBox','0 0 '+width+' '+height);return {graph,width,height}
}
function combineTrendMapTiles(tiles,conf,columns){
 columns=Math.max(1,Math.min(tiles.length,columns||(tiles.length<=4?2:tiles.length<=9?3:4)));
 const pad=20,gap=14,header=58,widths=Array.from({length:columns},(_,i)=>Math.max(...tiles.filter((_,j)=>j%columns===i).map(t=>t.width)));
 const width=pad*2+widths.reduce((a,b)=>a+b,0)+(columns-1)*gap,rows=[];
 for(let i=0;i<tiles.length;i+=columns)rows.push(tiles.slice(i,i+columns));
 const height=header+pad+rows.reduce((a,r)=>a+Math.max(...r.map(t=>t.height))+gap,0),title=offices[conf.office]+' · '+(conf.county||'全部地区')+' · 历届选举地图';
 const graph=svg('svg',{viewBox:'0 0 '+width+' '+height,'font-family':'Microsoft YaHei, PingFang SC, Arial, sans-serif',role:'img','aria-label':title});
 graph.append(svg('rect',{width,height,fill:'#f2f6f3'}),svg('text',{x:width/2,y:35,'text-anchor':'middle','font-weight':700,'font-size':24,fill:'#233d39'},title));
 let y=header;for(const row of rows){let x=pad;row.forEach((t,i)=>{const g=t.graph.cloneNode(true);for(const [k,v] of Object.entries({x:x+(widths[i]-t.width)/2,y,width:t.width,height:t.height}))g.setAttribute(k,v);graph.append(g);x+=widths[i]+gap});y+=Math.max(...row.map(t=>t.height))+gap}return graph
}
let trendMapMarkPromise=null;
function trendMapMark(){
 if(!trendMapMarkPromise)trendMapMarkPromise=fetch('assets/elected-mark.png').then(r=>{if(!r.ok)throw Error('当选标记读取失败');return r.blob()}).then(blob=>new Promise((resolve,reject)=>{const f=new FileReader();f.onload=()=>resolve(f.result);f.onerror=reject;f.readAsDataURL(blob)})).catch(e=>{trendMapMarkPromise=null;throw e});
 return trendMapMarkPromise
}
async function exportTrendMaps(slots,conf,mode,columns,ext,status){
 const files=window.HistoryExport,leading=conf.office==='president'||conf.office==='mayor'&&conf.level==='town',mark=mode!=='none'&&!leading?await trendMapMark():null;
 const tiles=slots.map(slot=>trendMapExportTile(slot,conf,mode,mark)),combined=slots.length>1,graph=combined?combineTrendMapTiles(tiles,conf,columns):tiles[0].graph;
 const decorate=g=>{const d=files.decorate(g,{notes:['历史边界按当届归属近似展示；地图与候选人表使用同一统计范围。']});return {source:new XMLSerializer().serializeToString(d.out),width:d.width,height:d.height}};
 const page=decorate(graph),name=files.filename(offices[conf.office]+'-'+(conf.county||'全部地区')+'-'+(combined?'历届地图':slots[0].heading||label(slots[0].item.year,conf.office))+'-'+(mode==='all'?'全部候选人':mode==='leaders'?'领先或当选人':'仅地图'));
 if(ext==='SVG'){exportFile(page.source,name+'.svg','image/svg+xml;charset=utf-8');return}
 let blob;if(ext==='PDF'){
  const split=combined&&files.pngScale(page.width,page.height)<1;
  blob=split?await files.pdfPages(tiles.map(t=>decorate(t.graph))):await files.pdfBlob(page.source,page.width,page.height,true);
  if(split)status.textContent='明细较多，已按届次生成同一份多页 PDF。'
 }else{
  if(files.pngScale(page.width,page.height)<1)status.textContent='合并图较大，PNG 将按设备安全尺寸缩放；原始清晰度可使用 SVG 或 PDF。';
  blob=await files.pngBlob(page.source,page.width,page.height,true)
 }
 const a=node('a');a.href=URL.createObjectURL(blob);a.download=name+'.'+ext.toLowerCase();a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}

async function renderTrendMaps(out,conf){
 if(!['president','mayor','township'].includes(conf.office))return;
 const current=++trendMapGeneration,section=node('section','trend-result-maps'),title=node('h4','','历届选举地图结果');
 const town=conf.office==='township'||conf.level==='town',leading=conf.office==='president'||conf.office==='mayor'&&town;
 const note=node('p','data-help',(leading?'按各地区最高票候选人所属政党填色，不代表在该地区单独当选。':'按当届实际当选人所属政党填色。')+' 地图与上方勾选届次联动；未举行该类型选举的届次不展示；历史边界待核或缺档不填为任何政党；近似重建的边界仍可展示已核结果。');
 const legend=node('div','trend-map-legend'),readout=node('p','data-help trend-map-readout','将鼠标移至地图地区，查看该届候选人得票。'),grid=node('div','trend-map-grid');
 const toolbar=node('div','trend-parliament-export-controls trend-map-export-controls'),modeLabel=node('label','','导出内容'),mode=node('select'),columnsLabel=node('label','','合并排列列数'),columns=node('select'),exportStatus=node('p','data-help');exportStatus.setAttribute('role','status');
 mode.append(new Option('地图＋全部候选人','all'),new Option(leading?'地图＋各地领先人':'地图＋当选人','leaders'),new Option('仅地图','none'));mode.value=town&&!conf.county?'leaders':'all';
 for(const [v,t] of [['0','自动'],['1','1列'],['2','2列'],['3','3列'],['4','4列']])columns.append(new Option(t,v));modeLabel.append(mode);columnsLabel.append(columns);toolbar.append(modeLabel,columnsLabel);
 section.append(title,note,toolbar,exportStatus,legend,readout,grid);out.append(section);
 const shown=new Map(),cards=[],statusColors={'缺档或待核实':'#d9dfdc','历史边界待核':'#b5c8bd','未举行直选':'#f5f5f0','并列':'#9ba69f'};
 const fill=p=>statusColors[p]||color(p);
 const active=()=>current===trendMapGeneration&&section.isConnected;
 function refreshLegend(){legend.replaceChildren();const names=[...shown.keys()].sort((a,b)=>Number(Object.hasOwn(statusColors,a))-Number(Object.hasOwn(statusColors,b))||a.localeCompare(b,'zh-CN'));for(const p of names){const item=node('span','trend-map-legend-item'),dot=node('i');dot.style.background=fill(p);item.append(dot,node('span','',p));legend.append(item)}}
 function read(info){readout.textContent=info}
 function highlight(key,on){for(const p of grid.querySelectorAll('[data-trend-map-area]'))if(p.dataset.trendMapArea===key)p.classList.toggle('trend-map-hover',on)}
 const items=[...models].sort((a,b)=>a.year-b.year),slots=items.map(item=>{const card=node('article','trend-map-card'),h=node('strong','',label(item.year,conf.office)),body=node('div','trend-map-body','正在载入地图…'),actions=node('div','trend-map-single-actions');card.append(h,body,actions);grid.append(card);return{item,card,h,body,actions,heading:label(item.year,conf.office),groups:[],legend:new Map(),ready:false}});
 const batchButtons=[];let exporting=false;
 function syncExportButtons(){for(const s of slots)for(const b of s.actions.querySelectorAll('button'))b.disabled=exporting||!s.ready;for(const b of batchButtons)b.disabled=exporting||!slots.every(s=>s.ready);mode.disabled=columns.disabled=exporting}
 async function runExport(selected,ext){if(exporting)return;exporting=true;syncExportButtons();exportStatus.textContent='正在生成 '+ext+'…';try{await exportTrendMaps(selected,conf,mode.value,Number(columns.value),ext,exportStatus);if(exportStatus.textContent.startsWith('正在生成'))exportStatus.textContent='已生成 '+ext+' 文件。'}catch(e){exportStatus.textContent=e.message||'导出失败，请重试。'}finally{exporting=false;syncExportButtons()}}
 for(const ext of ['PNG','SVG','PDF']){const b=node('button','button quiet','合并导出 '+ext);b.type='button';b.onclick=()=>runExport(slots,ext);toolbar.append(b);batchButtons.push(b)}
 for(const s of slots){const menu=node('details','chart-download');menu.append(node('summary','','导出'));s.actions.append(menu);for(const ext of ['PNG','SVG','PDF']){const b=node('button','button quiet',ext);b.type='button';b.setAttribute('aria-label',s.heading+' 单独导出 '+ext);b.onclick=()=>runExport([s],ext);menu.append(b)}}syncExportButtons();
 let cursor=0;
 async function worker(){while(active()&&cursor<slots.length){
  const slot=slots[cursor++],{item,card,h,body}=slot;
  try{
   const shard=item.snapshot||await snapshot(conf.office,item.year);
   const reference=conf.office!=='president'&&item.year<=2010?await HistoryPresidential.load(2008):null;
   if(!active())return;
   if(!data?.counties||!data?.towns)throw Error('底图尚未载入');
   const geo=conf.office==='president'?HistoryPresidential.geometry(shard,data,norm,C.mergePaths):HistoryLocal.geometry(shard,data,reference,norm,C.mergePaths,HistoryPresidential.modernCounty,HistoryPresidential.baseTown);
   const scopes=conf.county?T.historicalCountyScopes(shard,conf).map(norm):[],shapes=(town?geo.towns:geo.counties).filter(f=>!conf.county||scopes.includes(norm(f.county||f.name)));
   if(!shapes.length)throw Error('当届没有可对应的地区边界');
   const bounds=shapes.reduce((a,f)=>[Math.min(a[0],f.box[0]),Math.min(a[1],f.box[1]),Math.max(a[2],f.box[2]),Math.max(a[3],f.box[3])],[Infinity,Infinity,-Infinity,-Infinity]),w=bounds[2]-bounds[0],height=bounds[3]-bounds[1],pad=Math.max(w,height)*.045||1;
   const graph=svg('svg',{viewBox:[bounds[0]-pad,bounds[1]-pad,w+2*pad,height+2*pad].join(' '),role:'img','aria-label':label(item.year,conf.office)+'年选举结果地图',preserveAspectRatio:'xMidYMid meet'});
   cards.push({graph,bounds});
   const common=cards.reduce((a,c)=>[Math.min(a[0],c.bounds[0]),Math.min(a[1],c.bounds[1]),Math.max(a[2],c.bounds[2]),Math.max(a[3],c.bounds[3])],[Infinity,Infinity,-Infinity,-Infinity]);
   const margin=Math.max(common[2]-common[0],common[3]-common[1])*.045||1;
   for(const c of cards)c.graph.setAttribute('viewBox',[common[0]-margin,common[1]-margin,common[2]-common[0]+2*margin,common[3]-common[1]+2*margin].join(' '));
   const lookup=trendMapGroups(shard,conf);let known=0,eligible=0;
   for(const f of shapes){
    const r=lookup(f),boundary=C.historicalBoundaryStatus(f),p=boundary==='unresolved'?'历史边界待核':r?.party||'缺档或待核实',area=norm(f.county||f.name)+(town?' · '+norm(f.name):''),key=norm(f.county||f.name)+(town?'|'+norm(f.name):'');
    if(r?.winners.length&&boundary!=='unresolved')known++;
    if(conf.office!=='township'||r?.party!=='未举行直选')eligible++;
    shown.set(p,true);slot.legend.set(p,fill(p));
    const desc=label(item.year,conf.office)+' · '+area+'：'+(r?.winners.length?r.winners.map(x=>x.name+'（'+x.party+'） '+(Number.isFinite(x.votes)?fmt(x.votes)+'票':'票数待核')+'，'+(Number.isFinite(x.share)?fmt(x.share,true):'得票率待核')).join('；'):p)+(boundary==='unresolved'&&r?.winners.length?' · 历史边界待核（不作政党填色）':boundary==='approximate'?' · 边界近似重建':'');
    const path=svg('path',{d:f.d,fill:fill(p),stroke:'#62766a','stroke-width':.65,'vector-effect':'non-scaling-stroke','fill-rule':f.fillRule||'evenodd','aria-label':desc});
    path.dataset.trendMapArea=key;path.append(svg('title',{},desc));path.addEventListener('pointerenter',()=>{read(desc);highlight(key,true)});path.addEventListener('pointerleave',()=>highlight(key,false));path.addEventListener('click',()=>read(desc));graph.append(path);
   }
   const dates=[...new Set(T.electionDates(shard,conf.office,scopes.length===1?scopes[0]:'',norm).map(x=>x.slice(0,4)))];
   h.textContent=(dates.join('/')||label(item.year,conf.office))+'年'+(scopes.length?' · '+scopes.join('、'):'');
   const publication=C.official2026Label(shard);slot.heading=h.textContent;slot.publication=publication;slot.graph=graph;slot.groups=trendMapTableGroups(shard,conf,shapes);if(publication)h.append(node('small','trend-map-publication',publication));
   const footer=node('div','trend-map-footer'),count=node('span','data-help',known+'/'+eligible+'个应选地区有可显示结果'),open=node('button','button quiet','查看该届结果');open.type='button';
   open.onclick=()=>{showYear(item.year,scopes.length===1?scopes[0]:'',h.textContent);$('trendPointReadout')?.querySelector('button')?.click()};
   footer.append(count,open);body.replaceChildren(graph,footer);refreshLegend();
  }catch(e){if(active()){slot.error='地图暂不可用：'+(e.message||'读取失败');body.textContent=slot.error}}
  finally{if(active()){slot.ready=true;syncExportButtons()}}
 }}
 await Promise.all(Array.from({length:Math.min(3,slots.length)},worker));
 if(active()){exportStatus.textContent=slots.length+' 届已处理，可单独导出或合并导出。'+(slots.some(s=>s.error)?' 读取失败的届次将保留缺档提示。':'');syncExportButtons()}
}
let trendMapGeneration=0;

function render(){
 if(!panel||panel.hidden||loading||!models.length||!selection)return;
 hideTrendTooltip();
 const conf=settings(),effective=T.trendEffectiveSelection(conf),anchor=History2022View.snapshot?.();
 if(['legislative','council'].includes(conf.office)){const out=$('trendCharts');out.replaceChildren();renderLegislative(conf,anchor,out);addParliamentBatchExport(out,conf);return}
 legislativeExport=null;voteShareExport=null;
 const totalLeg=fullLegislature(conf);
 const rows=models.flatMap(item=>{
  if(!item.snapshot&&!item.summary)return{year:item.year,label:label(item.year,conf.office),complete:false,reason:item.error,status:'error',parties:{},values:{}};
  const result=item.summary?item.summary[conf.level][conf.metric]:totalLeg?[T.allLegislativeSeats(item.snapshot,HistoryLegislativeParty.build(item.year,item.snapshot),norm)]:T.historicalScopeRows(item.snapshot,effective,anchor);
  return result.map(r=>{if(totalLeg){r.dates=T.electionDates(item.snapshot,conf.office,'',norm);if(conf.metric==='seats'&&r.complete)r.values.value=r.parties[C.partyIdentity(norm(conf.party))]||0;}
   if(!conf.county&&!r.dates?.length)r.label=label(r.year,conf.office);return conf.office==='president'&&conf.metric==='party'?T.mergePresidentialIndependents(r):r})
 });
 const out=$('trendCharts');out.replaceChildren();
 ++trendMapGeneration;
 const missing=rows.filter(r=>!r.complete);
 $('trendStatus').textContent=models.length+' 届 · '+(rows.length-missing.length)+' 条完整地区/届次结果'+(missing.length?' · '+missing.map(r=>r.label+(r.scopeLabel?' '+r.scopeLabel:'')+'：'+r.reason).join('；'):'');
 if(T.historicalCountyFamily(conf.county).length>1)out.append(node('p','data-help','升格前使用当届县名；合并前原县、原市分列，合并后使用直辖市结果。不同辖区不合计、不跨合并边界连线。'));
 const voteMetric=conf.metric==='share'||conf.metric==='votes',pct=conf.metric==='share';
 const leading=!totalLeg&&(effective.office==='president'||effective.office==='mayor'&&effective.level==='town');
 const selected=conf.candidateScope==='candidate'&&voteMetric;
 const name=selected?(conf.office==='legislative'&&conf.electorate==='party'?conf.candidate?.party:conf.candidate?.name)||'指定候选人':voteMetric?'各地区最高票候选人':conf.metric==='seats'?conf.party:'';
 const unit=conf.level==='town'||conf.office==='township'?'乡镇市区':'县市';
 const metricTitle=voteMetric?(pct?'得票率':'得票数'):conf.metric==='seats'?'当选席次':leading?'领先'+unit+'数':'当选席次';
 const combinedCounty=conf.office==='legislative'&&conf.electorate==='all'&&!!conf.county;
 const title=(totalLeg?'立法机构总席次 · ':combinedCounty?'县市区域民代 · ':'')+(name?displayParty(name)+' · '+metricTitle+'趋势':'政党'+metricTitle+'趋势');
 let series=[];
 if(voteMetric||conf.metric==='seats')series=[{name:displayParty(name||metricTitle),color:conf.candidate?.party?color(conf.candidate.party):conf.party?color(conf.party):'#287963',get:r=>r.values?.value??null}];
 else {
  const totals=new Map();for(const r of rows){if(!r.complete)continue;for(const p of r.participatingParties||[])if(!totals.has(p))totals.set(p,0);for(const [p,n] of Object.entries(r.parties))totals.set(p,(totals.get(p)||0)+n)}
  const parties=[...totals].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'zh')).map(x=>x[0]),top=parties.filter(p=>totals.get(p)>0||p==='无党籍'),rest=parties.filter(p=>!top.includes(p));
  series=top.map(p=>({name:displayParty(p),color:color(p),get:r=>T.partyParticipationValue(r,p)}));
  if(rest.length)series.push({name:'其他政党',color:color('其他政党'),get:r=>T.partyParticipationValue(r,'',rest)});
 }
 const note=totalLeg?'全类型原始当选席次：区域、平地及山地少数民族、不分区，以及旧制侨选。各届合计与法定总席次核对；县市层级不分摊全区名单席次。':combinedCounty?'全部类型地图并列展示多个票种；此县市趋势仅按区域民代正式当选席次统计。不分区与少数民族民代由全区选出，不分摊到县市；切换左侧选举类型可查看各地得票领先趋势。':voteMetric?(selected?'按左侧指定对象筛选；未核实匹配的届次不连线。候选人按姓名、政党及适用的选区记录匹配，不代表已完成个人身份沿革核验。':'各地区最高票候选人的票数合计；得票率为该合计除以所选范围的有效票合计，不是各地区得票率的简单平均。'):conf.metric==='seats'?'只显示左侧指定政党的当选席次。':leading?'与地图一致，按各统计地区最高票所属政党计数，不等同于当选席次。':'按当届正式当选席次统计；曾获席的政党分别展示，CSV保留完整政党明细。';
 if(conf.focus&&conf.level==='district')out.append(node('p','data-help','跨届选区须确认乡镇归属相同且无无法核实的部分里；否则保留缺值。'));
 if(conf.level==='town')out.append(node('p','data-help','按当届乡镇市区票数统计；不按现行行政区边界估算历史票数。'));
 const oldParty=!totalLeg&&conf.office==='legislative'&&conf.electorate==='party';
 if(oldParty){for(const r of rows)r.oldPartyVote=r.year<2008;out.append(node('p','data-help','2008年前为旧制席次计算票，2008年起为独立政党票，跨制度不连续绘制。'))}
 const readout=node('div','trend-point-readout','点击数据点查看对应届次。');readout.id='trendPointReadout';out.append(readout);
 const appendMetric=()=>appendTrendCharts(out,rows,series,title,note,{pct,stack:!voteMetric&&conf.metric!=='seats',breakOld:oldParty,integer:!pct},conf.county);
 if(!voteMetric&&!leading&&['legislative','council'].includes(conf.office))renderParliaments(out,rows,effective,totalLeg);
 // A compact exact-value table is limited to the same metric as the chart.
 const wrap=node('div','history-table-wrap'),table=node('table','history-candidate-table'),thead=node('thead'),header=node('tr');
 const showTotal=!voteMetric&&conf.metric==='party';
 const showCounty=rows.some(r=>r.scopeLabel);
 for(const v of ['届次',...(showCounty?['当届县市']:[]),'投票日期',...series.map(s=>s.name),...(showTotal?['合计']:[])])header.append(node('th','',v));thead.append(header);table.append(thead);
 const body=node('tbody');for(const r of rows){const tr=node('tr');tr.append(node('td','',r.label));if(showCounty)tr.append(node('td','',r.county||conf.county));tr.append(node('td','',r.dates?.join(' / ')||'—'));for(const s of series)tr.append(node('td','',fmt(s.get(r),pct)));if(showTotal)tr.append(node('td','',r.complete?fmt(Object.values(r.parties).reduce((n,v)=>n+v,0)):'—'));body.append(tr)}table.append(body);wrap.append(table);
 const voteRows=models.flatMap(item=>item.summary?item.summary[conf.level].voteRows:item.snapshot?T.localPartyVoteShares(item.snapshot,conf):[{year:item.year,label:label(item.year,conf.office),complete:false,reason:item.error,status:'error',parties:{},valid:null}]).map(T.mergePresidentialIndependents);
 const voteHistory=[...baselineModels.values()].flatMap(item=>item.snapshot?T.localPartyVoteShares(item.snapshot,conf).map(r=>({...T.mergePresidentialIndependents(r),officialSeats:T.localTrendOfficialSeats(item.snapshot,conf,r.county)})):[]);
 const voteSeries=partySeries(voteRows,false,false,false,voteHistory),voteTitle='候选人票得票率趋势（按所属政党汇总）';
 const voteNote='按当前选举类别与区域，单列曾取得正式席次或任一届得票率达到5%的政党；其余归入其他政党，无党籍单列。按当前选举类别和地图范围核对候选人票数及有效票；资料不全的地区或届次不计算总体比例；同届多组无党籍候选人合并为同一类别，悬停可查看各候选人。'+(conf.office==='president'?'无党籍与连署统一为无党籍。':'')+(conf.office==='mayor'&&conf.level==='town'&&models.some(item=>item.year===2018)?'2018年台北市区级采用政大刊载的投票日资料，市级采用重计结果。':'');
 appendTrendCharts(out,voteRows,voteSeries,voteTitle,voteNote,{pct:true,voteHistory},conf.county);
 appendMetric();
 // Use the actual party counts, never percentages multiplied by a rounded denominator.
 const counts=voteRows.map(r=>({...r,complete:!!r.complete&&!!r.votes&&Object.values(r.votes).every(Number.isSafeInteger)&&Object.values(r.votes).reduce((s,n)=>s+n,0)===r.valid,parties:r.votes||{}}));
 if(counts.some(r=>r.complete))appendTrendCharts(out,counts,voteSeries,'政党得票数趋势','按当届有效票核对，未参选或缺少完整票表的届次不补零。',{integer:true},conf.county);
 const participation=node('button','button quiet','查看投票率、有效率与当选率');
 participation.type='button';participation.onclick=()=>window.HistoryObservation.detailMode('cross');out.append(participation);
 const voteWrap=node('div','history-table-wrap'),voteTable=node('table','history-candidate-table'),voteHead=node('thead'),voteHeader=node('tr');
 for(const heading of ['届次','当届县市','投票日期',...voteSeries.map(s=>s.name),'合计'])voteHeader.append(node('th','',heading));voteHead.append(voteHeader);voteTable.append(voteHead);
 const voteBody=node('tbody');for(const r of voteRows){const tr=node('tr');tr.append(node('td','',r.label),node('td','',r.county||'全部地区'),node('td','',r.dates?.join(' / ')||'—'));for(const s of voteSeries)tr.append(node('td','',fmt(s.get(r),true)));tr.append(node('td','',r.complete?'100.00%':'—'));voteBody.append(tr)}voteTable.append(voteBody);voteWrap.append(node('h4','','候选人票得票率逐届明细（按所属政党汇总）'),voteTable);
 if(['president','mayor','township'].includes(conf.office)){
  const maps=node('details','spectrum-fold');maps.append(node('summary','','历届选举地图与导出'));out.append(maps);
  maps.ontoggle=()=>{if(maps.open&&maps.isConnected&&!maps.querySelector('.trend-result-maps'))renderTrendMaps(maps,conf)};
 }
 const data=node('details','spectrum-fold');data.append(node('summary','','逐届数据明细'),wrap,voteWrap);out.append(data);
 voteShareExport={rows:voteRows,counts};
 lastRows=rows;lastSeries=series;lastTitle=title;$('trendCsv').disabled=!rows.length;
 renderedKey=JSON.stringify([conf.office,conf.year,conf.electorate,conf.county,conf.level,conf.focus,conf.metric,conf.party,conf.candidateScope,conf.candidate,range(conf).join(',')]);
}
function exportCsv(format){
 const downloadTable=(content,name,mime)=>format==='xlsx'?exportFile(window.HistoryObservationCore.resultWorkbook(content),name.replace(/\.csv$/,'.xlsx'),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'):exportFile(content,name,mime);
 if(!lastRows.length||loading)return;
 const conf=settings(),effective=T.trendEffectiveSelection(conf),vote=conf.metric==='share'||conf.metric==='votes',single=vote||conf.metric==='seats';
 const out=[['选举类别','票种','范围','地图层级','届次','投票日期','指标','对象','数值','资料状态']];
 if(legislativeExport){
  for(const {seatRows,voteRows,ballot} of (Array.isArray(legislativeExport)?legislativeExport:[legislativeExport])){
  for(const [rows,metric] of [[seatRows,'正式当选席次'],[voteRows,'得票率']])for(const r of rows){
   const entries=r.complete?Object.entries(r.parties).filter(([party])=>!(metric==='得票率'&&listVoteChart(conf)&&T.partyListTrendExcluded(party))):[['',null]];
   for(const [party,value] of entries)out.push([offices[conf.office],T.trendCsvBallotLabel(conf.office,ballot,r.year,metric,conf.county),r.county||'全部地区',metric==='正式当选席次'&&conf.county?'选举区（按县市汇总）':conf.level,r.label,r.dates?.join(' / ')||'',metric,displayParty(party),Number.isFinite(value)?Math.round(value*100)/100:'',r.complete?'完整结果':(({na:'不适用',unknown:'待核实',missing:'缺档',error:'读取失败'}[r.status]||'待核实')+'：'+(r.reason||''))]);
  }
  }
  downloadTable(C.csv(out),'历史趋势-'+offices[conf.office]+'-席次与得票率.csv','text/csv;charset=utf-8');return;
 }
 for(const r of lastRows){
  const items=single?[[lastSeries[0]?.name||lastTitle,r.values?.value]]:Object.entries(r.parties);
  for(const [p,v] of items.length?items:[['',null]])out.push([offices[conf.office],fullLegislature(conf)?'全部民代类型':T.trendCsvBallotLabel(effective.office,effective.electorate,r.year,conf.metric==='share'?'得票率':conf.metric==='seats'?'正式当选席次':''),[r.county||conf.county||'全部地区',conf.focus].filter(Boolean).join(' · '),effective.office==='legislative'&&effective.electorate==='regional'?'选举区（按县市汇总）':conf.level,r.label,r.dates?.join(' / ')||'',conf.office==='legislative'&&conf.electorate==='all'&&conf.county?'区域民代当选席次':optionText('historyMetric'),displayParty(p),Number.isFinite(v)?Math.round(v*100)/100:'',r.complete?'完整结果':r.reason]);
 }
 if(voteShareExport?.counts?.some(r=>r.complete))for(const r of voteShareExport.counts){
  for(const [p,v] of r.complete?Object.entries(r.votes):[['',null]])out.push([offices[conf.office],'候选人票',r.county||'全部地区',conf.level,r.label,r.dates?.join(' / ')||'','政党得票数',displayParty(r.partyMeta?.[p]?.label||p),v??'',r.complete?'完整结果':r.reason||'票表待核']);
 }
 if(voteShareExport)for(const r of voteShareExport.rows){
  for(const [p,v] of r.complete?Object.entries(r.parties):[['',null]])out.push([offices[conf.office],'候选人票',r.county||'全部地区',conf.level,r.label,r.dates?.join(' / ')||'','候选人票得票率（按所属政党汇总）',displayParty(r.partyMeta?.[p]?.label||p),Number.isFinite(v)?Math.round(v*100)/100:'',r.complete?'完整结果':r.reason]);
 }
 downloadTable(C.csv(out),'历史趋势-'+offices[conf.office]+'-'+lastTitle+'.csv','text/csv;charset=utf-8')
}
window.HistoryTrendCharts={chart,card,seatColor,color,displayParty};
window.HistoryTrendsUI={routeYears:()=>knownYears.filter(y=>selectedYears.has(y)).join(',')||'none',restoreRouteYears(value){if(!selection)return;changeYears(String(value).split(',').map(Number),false)},open(s){
 create();if(!panel)return;
 const conf=readSelection(s),prior=selection;selection=conf;
 const reset=!prior||prior.office!==conf.office;
 if(reset||applicableYears(conf).join(',')!==knownYears.join(','))setYears(conf,reset);
 $('trendScope').textContent='当前范围：'+description(conf);
 const snap=History2022View.snapshot?.();
 if(!snap||snap.year!==conf.year||!snap.elections?.some(e=>e.office===conf.office)){
  request++;loading=false;activeKey='';renderedKey='';models=[];lastRows=[];$('trendCharts').replaceChildren();$('trendCsv').disabled=true;$('trendStatus').textContent='正在等待左侧选举数据载入…';return
 }
 const dataKey=trendDataKey(conf),key=JSON.stringify([conf.office,conf.year,conf.electorate,conf.county,conf.level,conf.focus,conf.metric,conf.party,conf.candidateScope,conf.candidate,range(conf).join(',')]);
 if(dataKey!==activeKey||range(conf).length&&!models.length&&!loading)load();else if(!loading&&(key!==renderedKey||(closed&&!$('trendCharts').childElementCount&&models.length)))render();
 closed=false;
},close(){closed=true},render,exportCsv};
})();
