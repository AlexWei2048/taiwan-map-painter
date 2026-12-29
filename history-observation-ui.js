/* Independent analysis workspace; lazy shared historical loaders. */
(function(root){
'use strict';
const $=id=>document.getElementById(id),host=$('observationContent'),C=root.HistoryObservationCore;if(!host||!C)return;
const overviewButton=document.createElement('button');overviewButton.type='button';overviewButton.dataset.observation='overview';overviewButton.setAttribute('aria-pressed','false');overviewButton.textContent='选举概况';$('analysisViews')?.prepend(overviewButton);
const nav=$('analysisViews');
 if(nav){
  const groups=[['统计分析',[overviewButton,$('historyViewTrends'),$('observationAnalysisGroup')]],['地图对比',[$('historyCompareOpen'),document.querySelector('[data-observation="evolution"]')]],['选举档案',[nav.querySelector('[data-observation="candidate"]'),$('observationRegionOpen'),$('observationPartyOpen')]]];
  for(const [label,items] of groups){
   const section=document.createElement('div');section.className='spectrum-group';section.setAttribute('role','group');section.setAttribute('aria-label',label);
   section.append(...items.filter(Boolean));nav.append(section);
  }
 }
 const panel=$('historyTrendsPanel'),buttons=[...document.querySelectorAll('[data-observation]')],ns='http://www.w3.org/2000/svg',n=v=>simplify(String(v??'')).trim(),cn=v=>String(v??'').trim().split('乾').map(n).join('乾');
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=String(text);if(cls)e.className=cls;return e},svg=(tag,attrs={},text)=>{const e=document.createElementNS(ns,tag);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);if(text!==undefined)e.textContent=String(text);return e};
const color=p=>predictionParty(p).color,pct=x=>Number.isFinite(x)?x.toFixed(2)+'%':'—',num=x=>Number.isFinite(x)?x.toLocaleString('zh-CN'):'—',label=(y,o)=>root.HistoryLocal.yearLabel(y,o);
const years=o=>root.HistoryElectionCatalog.mapYears(o,root.HISTORY_2026_RESULTS_AVAILABLE===true);
const snapshot=(o,y)=>root.HistoryQuery.snapshot(o,y);
const stageLabel=s=>root.HistoryCore.official2026Label(s),snapshotLabel=(s,o)=>[label(s.year,o),stageLabel(s)].filter(Boolean).join(' · ');
let tab='trends',token=0,previous='',lastData=null,query='';
let marginMode='party',marginLimit='all',marginSort='asc',categoryMetric='voteShare',candidateDisplay='cards',timelineName='',evolutionCleanup=()=>{};
const evolutionState={office:'',ballot:'regional',metric:'seats',year:null,speed:'1500'};
const searchState={office:'all',county:'',party:'',elected:'all',query:'',submitted:'',rows:null,fail:[]};
const button=(title,action)=>{const b=el('button',title,'button quiet');b.type='button';b.onclick=action;return b};
function control(parent,title,options,value,change){const l=el('label',undefined,'observation-filter'),s=el('select');l.append(el('span',title),s);for(const [v,t] of options)s.add(new Option(t,v));s.value=value;s.onchange=()=>change(s.value);parent.append(l);return s}
function inputControl(parent,title,value,placeholder,change){const l=el('label',undefined,'observation-filter'),i=el('input');i.type=title==='候选人姓名'?'search':'text';i.value=value;i.placeholder=placeholder;i.oninput=()=>change(i.value);l.append(el('span',title),i);parent.append(l);return i}
function archiveAction(county,context={}){return button('查看地区档案',()=>root.HistoryDiscovery?.openRegion(county,context))}
function markTab(){document.body.dataset.observationTab=tab;syncTabs();
 const label=document.querySelector('label[for="historyYear"]');if(label)label.textContent=tab==='trends'?'行政区划参照年份':'选举年份';
 let help=$('historyReferenceYearHelp');if(!help){help=el('p','用于地区与选区选项；实际比较年份请在“比较届次”中勾选。','data-help');help.id='historyReferenceYearHelp';$('historyYear').after(help)}help.hidden=tab!=='trends';
 const reset=$('historyResetFilters');if(reset){const text=tab==='trends'?'重置地区与指标':'重置地区';reset.textContent=text;reset.title='保留选举类别与年份，'+text}
}
let lastAnalysis='seats';
function syncTabs(){const active=tab;for(const b of [$('historyViewTrends'),...buttons,$('historyCompareOpen'),$('observationRegionOpen'),$('observationPartyOpen')]){if(!b)continue;const key=b.dataset.observation||({historyViewTrends:'trends',historyCompareOpen:'compare',observationRegionOpen:'archive',observationPartyOpen:'partyArchive'}[b.id]);const selected=key===active;b.classList.toggle('active',selected);b.setAttribute('aria-pressed',String(selected))}
 const governor=['governor','national-assembly','provincial-council'].includes(root.HistoryWorkspace?.selection()?.office);
 for(const id of ['historyViewTrends','observationAnalysisGroup']){const node=$(id);if(node)node.disabled=governor;}
 for(const b of buttons)b.disabled=governor&&!['candidate','overview'].includes(b.dataset.observation);
 const analysis=['seats','margin','categories'].includes(tab),trend=['trends','evolution'].includes(tab),group=$('observationAnalysisGroup'),sub=$('observationSubViews');
 if(group){const selected=['seats','margin','categories'].includes(active);group.classList.toggle('active',selected);group.setAttribute('aria-pressed',String(selected))}
 
 if(sub){sub.hidden=!analysis;for(const b of sub.querySelectorAll('[data-observation]'))b.hidden=b.dataset.observation==='evolution'?!trend:!analysis}
}
const inlineViews={archive:'regionArchiveDialog',partyArchive:'partyArchiveDialog',compare:'historyCompareDialog'};
let visibleInline='';
function syncInline(){
 const active=document.body.classList.contains('analysis-mode')&&Object.hasOwn(inlineViews,tab)?tab:'';
 for(const [key,id] of Object.entries(inlineViews))$(id).hidden=key!==active;
 if(active!==visibleInline){
  visibleInline=active;
  root.HistoryComparePage?.setActive(active==='compare');
  if(active==='archive')root.HistoryDiscovery?.activateRegion?.();
  if(active==='partyArchive')root.HistoryDiscovery?.activateParty?.();
 }
}
async function openSection(key){
 if(document.body.classList.contains('analysis-mode')){choose(key);return true}
 const prior=root.History2022View?.routeSelection?.(),catalog=root.HistoryElectionCatalog;
 const office=prior?.office||'mayor',ys=catalog.mapYears(office,root.HISTORY_2026_RESULTS_AVAILABLE===true);
 const year=ys.includes(Number(prior?.year))?Number(prior.year):ys.at(-1);
 const route={mode:'history',office,year,view:'trends',analysis:key};
 if(!year){route.office='mayor';route.year=catalog.mapYears('mayor',root.HISTORY_2026_RESULTS_AVAILABLE===true).at(-1)}
 if(prior&&prior.nature!=='by-election'&&prior.year===year&&prior.office===route.office){route.county=prior.county||'';route.electorate=prior.electorate}
 return root.SiteWorkspaceCategories.openHistory(route,()=>true,'analysis')
}
async function openPerson(name,context={}){
 if(!String(name||'').trim()||!await openSection('candidate'))return;
 Object.assign(searchState,{query:String(name).trim(),office:Object.hasOwn(root.HistoryCandidateArchive.offices,context.office)?context.office:'all',county:'',party:'',elected:'all',rows:null,submitted:'',fail:[]});
 render(true);host.querySelector('form')?.requestSubmit()
}
root.addEventListener('site-route-change',syncInline);
function partyFocus(name,on){for(const node of host.querySelectorAll('[data-observation-party]'))node.classList.toggle('observation-muted',on&&node.dataset.observationParty!==name)}
function markParty(node,name){node.dataset.observationParty=name;node.addEventListener('pointerenter',()=>partyFocus(name,true));node.addEventListener('pointerleave',()=>partyFocus(name,false));node.addEventListener('focusin',()=>partyFocus(name,true));node.addEventListener('focusout',()=>partyFocus(name,false));return node}
function mapControls(g,base){const controls=el('div',undefined,'observation-toolbar');let box=[...base],drag=null;g.dataset.observationFullViewBox=base.join(' ');const sync=()=>g.setAttribute('viewBox',box.join(' '));const zoom=f=>{const w=Math.min(base[2]*1.2,Math.max(base[2]/8,box[2]*f)),h=w*base[3]/base[2];box=[box[0]+(box[2]-w)/2,box[1]+(box[3]-h)/2,w,h];sync()};controls.append(button('＋',()=>zoom(.8)),button('－',()=>zoom(1.25)),button('复位',()=>{box=[...base];sync()}));g.addEventListener('wheel',e=>{if(!e.deltaY||root.IslandMapLayout?.pageScrollWheel()&&!e.ctrlKey&&!e.metaKey)return;e.preventDefault();zoom(e.deltaY>0?1.15:.87)},{passive:false});let suppress=false;g.addEventListener('pointerdown',e=>{if(e.button!==0||e.pointerType==='touch')return;drag={x:e.clientX,y:e.clientY,box:[...box],id:e.pointerId,moved:false};suppress=false});g.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<5)return;if(!drag.moved){drag.moved=true;g.setPointerCapture?.(e.pointerId)}const rect=g.getBoundingClientRect(),scale=Math.min(rect.width/drag.box[2],rect.height/drag.box[3]);if(scale>0){box=[drag.box[0]-dx/scale,drag.box[1]-dy/scale,drag.box[2],drag.box[3]];sync()}});const end=()=>{suppress=!!drag?.moved;drag=null};g.addEventListener('pointerup',end);g.addEventListener('pointercancel',end);g.addEventListener('click',e=>{if(suppress){e.stopImmediatePropagation();suppress=false}},true);return controls}

function save(content,name,type){const a=el('a'),url=URL.createObjectURL(new Blob([content],{type}));a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000)}

function overviewExport(parent,stem){
 const sheets=Object.fromEntries(C.overviewSheetNames.map(name=>[name,{head:({
  '选举概况':['年份','选举类别','范围','票种','选举人数','投票人数','有效票','无效票','投票率（%）','有效率（%）','候选人数','当选人数','资料状态'],
  '地区明细':['县市','选区／统计单元','票种','选举人数','投票人数','有效票','无效票','投票率（%）','有效率（%）'],
  '候选人结果':['县市','法定选区／统计单元','号次','候选人','政党','得票数','得票率（%）','原选区当选'],
  '政党统计':['政党','得票数','得票率（%）','提名／参选人数','当选人数','席次率（%）','提名当选率（%）']
 })[name],rows:[]}]));
 const b=button('下载选举数据（Excel）',()=>{
  try{save(C.overviewWorkbook(sheets),stem+'.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}catch(e){toast(e.message||'Excel 导出失败')}
 });
 b.title='一个工作簿，包含选举概况、地区明细、候选人结果、政党统计四个工作表；无资料的工作表保留表头。';
 parent.append(b);
 return (name,head,rows)=>{if(!Object.hasOwn(sheets,name))throw Error('未知工作表');sheets[name]={head,rows}};
}

function table(parent,head,rows,filename,activate=null,pageSize=0,decorate=null){const wrap=el('div',undefined,'observation-scroll'),t=el('table',undefined,'history-candidate-table'),h=el('thead'),r=el('tr');head.forEach(x=>r.append(el('th',x)));h.append(r);t.append(h);const b=el('tbody');let page=0;const pageCount=pageSize?Math.max(1,Math.ceil(rows.length/pageSize)):1;function drawPage(){b.replaceChildren();const start=pageSize?page*pageSize:0,end=pageSize?start+pageSize:rows.length;for(const [index,row] of rows.slice(start,end).entries()){const i=start+index;const tr=el('tr');row.forEach(x=>tr.append(el('td',x??'—')));if(decorate)decorate(tr,i);if(activate){tr.tabIndex=0;tr.classList.add('observation-click-row');tr.onclick=()=>activate(i,tr);tr.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();activate(i,tr)}}}b.append(tr)}}drawPage();t.append(b);wrap.append(t);parent.append(wrap);if(pageCount>1){const bar=el('div',undefined,'observation-toolbar'),label=el('span'),prev=el('button','上一页','button quiet'),next=el('button','下一页','button quiet');prev.type=next.type='button';label.setAttribute('aria-live','polite');const update=()=>{drawPage();label.textContent=(page+1)+' / '+pageCount+' 页 · '+rows.length+' 条';prev.disabled=page===0;next.disabled=page===pageCount-1};prev.onclick=()=>{page=Math.max(0,page-1);update()};next.onclick=()=>{page=Math.min(pageCount-1,page+1);update()};bar.append(prev,label,next);parent.append(bar);update()}if(filename){const button=el('button','导出 CSV','button quiet');button.type='button';button.onclick=()=>save(root.HistoryCore.csv([head,...rows]),filename+'.csv','text/csv;charset=utf-8');parent.append(button)}return t}
function model(s,o,b,county){if(o!=='legislative')return C.model(s,o,o==='council'?b:'all',county,n);const no=()=>({parties:[],votes:null,seats:null,reason:'不分区正式席次仅适用于全部地区；请选择单一票种。'});if(b==='party'&&!county)return C.listModel(root.HistoryLegislativeParty.build(s.year,s));if(county&&['party','plains','mountain'].includes(b)){
  const x=root.HistoryCompare.summarize(s,o,b,n).counties.get(n(county));
  return x?.complete?{votes:x.valid,seats:null,parties:Object.entries(x.parties).map(([party,p])=>({party,votes:p.votes,voteShare:p.share,seats:null,seatShare:null})),reason:'县市只统计当地'+(b==='party'?(s.year<2008?'旧制席次计算票':'政党票'):'候选人票')+'，不分摊全区当选席次。'}:{votes:null,seats:null,parties:[],reason:'当地候选人票尚未核实。'};
 }
 if(b==='all')return county?no():C.combine(['regional','plains','mountain'].map(x=>C.model(s,o,x,'',n)).concat(C.listModel(root.HistoryLegislativeParty.build(s.year,s))));return C.model(s,o,b,county,n)}
function exportSVG(g,title,legend=[],notes=[]){
 const actions=el('div',undefined,'trend-actions');
 const build=()=>{const copy=g.cloneNode(true);for(const node of [copy,...copy.querySelectorAll('[data-observation-full-view-box]')]){if(node.dataset.observationFullViewBox)node.setAttribute('viewBox',node.dataset.observationFullViewBox)}return root.HistoryExport.decorate(copy,{title,legend,notes})};
 const b=el('button','导出 SVG','button quiet');b.type='button';b.onclick=()=>{try{save(new XMLSerializer().serializeToString(build().out),root.HistoryExport.filename(title)+'.svg','image/svg+xml;charset=utf-8')}catch(e){toast(e.message||'导出失败')}};
 const png=el('button','导出 PNG','button quiet');png.type='button';png.onclick=async()=>{png.disabled=true;try{const {out,width,height}=build(),result=await root.HistoryExport.pngBlob(new XMLSerializer().serializeToString(out),width,height);const link=el('a'),file=URL.createObjectURL(result);link.href=file;link.download=root.HistoryExport.filename(title)+'.png';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(file),10000)}catch(e){toast(e.message||'导出失败')}finally{png.disabled=false}};
 const pdf=el('button','导出 PDF','button quiet');pdf.type='button';pdf.onclick=async()=>{const buttons=[b,png,pdf];buttons.forEach(button=>button.disabled=true);try{const {out,width,height}=build(),result=await root.HistoryExport.pdfBlob(new XMLSerializer().serializeToString(out),width,height);const link=el('a'),file=URL.createObjectURL(result);link.href=file;link.download=root.HistoryExport.filename(title)+'.pdf';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(file),10000)}catch(e){toast(e.message||'PDF 导出失败')}finally{buttons.forEach(button=>button.disabled=false)}};
 actions.append(b,png,pdf);return actions
}
function seatView(s,c){
 if(c.office==='legislative'&&c.electorate==='all'&&c.county){host.append(el('p','县市分票种展示当地得票；不分区及少数民族席次仅在全区统计。','data-help'));for(const b of ['regional','plains','mountain','party'])seatView(s,{...c,electorate:b});return;}
 if(c.electorate==='minority'&&['legislative','council'].includes(c.office)){
  const ballots=c.office==='legislative'?['plains','mountain']:['plains','mountain','indigenous'];
  const applicable=ballots.filter(b=>c.office==='legislative'?C.select(s,c.office,b,'',n).length>0:C.select(s,c.office,b,c.county,n).length>0);
  if(!applicable.length){host.append(el('p','当前范围没有可核实的少数民族选举记录。','data-help'));return}
  for(const b of applicable){host.append(el('h3',({plains:'平地少数民族',mountain:'山地少数民族',indigenous:'少数民族（合设）'})[b]));seatView(s,{...c,electorate:b})}
  return;
 }
 const m=model(s,c.office,c.electorate,c.county),title=snapshotLabel(s,c.office)+' '+C.offices[c.office]+' · '+(c.county||'全部地区')+(['council','legislative'].includes(c.office)?' · '+({all:'全部类型',regional:'区域',party:s.year<2008?'旧制席次计算票':'不分区政党票',plains:'平地少数民族',mountain:'山地少数民族',indigenous:'少数民族（合设）'}[c.electorate]||''):'' );host.append(el('h3',title),el('p',m.reason||'按当前类别、票种与县市统计。','data-help'));
 const chartParties=[...m.parties].sort((a,b)=>root.HistoryCore.compareChartParties(a.party,b.party));
 const majority=(c.office==='legislative'&&!c.county&&c.electorate==='all')||(c.office==='council'&&!!c.county&&c.electorate==='all');
 if(m.seats>0){const card=el('section',undefined,'observation-card'),g=svg('svg',{viewBox:'0 0 400 '+(majority?252:215),role:'img','aria-label':'政党半圆形席次构成图','font-family':'Microsoft YaHei,sans-serif'});card.append(el('h4','政党席次构成'));g.append(svg('rect',{width:400,height:majority?252:215,fill:'#fff'}));const pts=C.dots(m.seats);let i=0;for(const p of chartParties)for(let j=0;j<p.seats;j++){const d=pts[i++];if(!d)continue;const dot=markParty(svg('circle',{cx:d.x,cy:d.y,r:d.r,fill:color(p.party)}),p.party);dot.append(svg('title',{},p.party+' '+p.seats+'席'));g.append(dot)}g.append(svg('text',{x:200,y:173,'text-anchor':'middle','font-size':23,'font-weight':'bold',fill:'#233d39'},m.seats+' 席'));
 if(majority){const x=42,w=316,y=213,h=10,threshold=Math.floor(m.seats/2)+1,mx=x+w*threshold/m.seats,group=svg('g',{'data-majority-seats':threshold,'data-seat-scale':'linear','aria-label':'过半 '+threshold+'席'});let sum=0;for(const p of chartParties.filter(p=>p.seats>0)){const part=markParty(svg('rect',{x:x+w*sum/m.seats,y,width:w*p.seats/m.seats,height:h,fill:color(p.party)}),p.party);part.append(svg('title',{},p.party+' '+p.seats+'席'));group.append(part);sum+=p.seats}
 group.append(svg('rect',{x,y,width:w,height:h,fill:'none',stroke:'#dce5df','stroke-width':.6}),svg('line',{x1:mx,y1:y-5,x2:mx,y2:y+h+5,stroke:'#9a4938','stroke-width':1.5}),svg('path',{d:'M '+mx+' '+(y-4)+' l -4 -6 h 8 Z',fill:'#9a4938'}),svg('text',{x:mx,y:y-14,'text-anchor':threshold===m.seats?'end':'middle','font-size':11,'font-weight':'bold',fill:'#9a4938'},'过半 '+threshold+'席'),svg('text',{x,y:y+h+16,'text-anchor':'middle','font-size':10,fill:'#567365'},'0'),svg('text',{x:x+w,y:y+h+16,'text-anchor':'middle','font-size':10,fill:'#567365'},String(m.seats)));g.append(group)}
 const legend=el('div',undefined,'observation-legend');for(const p of chartParties.filter(p=>p.seats>0)){const item=markParty(el('span',p.party+' '+p.seats+'席 · '+pct(p.seatShare)),p.party),dot=el('i');item.tabIndex=0;dot.style.background=color(p.party);item.prepend(dot);legend.append(item)}card.append(g,legend,exportSVG(g,title+'-席次构成',chartParties.filter(p=>p.seats>0).map(p=>({label:p.party+' '+p.seats+'席 · '+pct(p.seatShare),color:color(p.party)}))));host.append(card)}
 const card=el('section',undefined,'observation-card');card.append(el('h4',m.votes>0&&m.seats>0?'得票率与席次率对比':m.votes>0?'政党得票率':m.seats>0?'政党席次率':'政党统计'));if(m.votes>0&&m.seats>0){const h=47+m.parties.length*36,g=svg('svg',{viewBox:'0 0 640 '+h,role:'img','aria-label':'得票率与席次率对比','font-family':'Microsoft YaHei,sans-serif'});g.append(svg('rect',{width:640,height:h,fill:'#fff'}),svg('text',{x:12,y:18,'font-size':12,fill:'#567365'},'实色：得票率　浅色：席次率'));chartParties.forEach((p,i)=>{const y=42+i*36,group=markParty(svg('g',{tabindex:0,'aria-label':p.party+' 得票率 '+pct(p.voteShare)+' 席次率 '+pct(p.seatShare)}),p.party);group.append(svg('text',{x:12,y:y+10,'font-size':12,fill:'#233d39'},p.party),svg('rect',{x:180,y:y-7,width:p.voteShare*3,height:10,rx:2,fill:color(p.party)}),svg('rect',{x:180,y:y+6,width:p.seatShare*3,height:10,rx:2,fill:color(p.party),opacity:.55}),svg('text',{x:490,y:y+9,'font-size':12,fill:'#233d39'},pct(p.voteShare)+' / '+pct(p.seatShare)));g.append(group)});card.append(g,exportSVG(g,title+'-得票率与席次率'))}else if(m.votes>0){const parties=chartParties.filter(p=>Number.isFinite(p.voteShare)),g=svg('svg',{viewBox:'0 0 640 '+(38+parties.length*32),role:'img','aria-label':'各政党得票率','font-family':'Microsoft YaHei,sans-serif'});g.append(svg('rect',{width:640,height:38+parties.length*32,fill:'#fff'}));for(const [i,p] of parties.entries()){const y=20+i*32,group=markParty(svg('g',{tabindex:0,'aria-label':p.party+' '+pct(p.voteShare)}),p.party);group.append(svg('text',{x:12,y:y+12,'font-size':13,fill:'#233d39'},p.party),svg('rect',{x:200,y,width:p.voteShare*3.5,height:15,rx:2,fill:color(p.party)}),svg('text',{x:620,y:y+12,'text-anchor':'end','font-size':13,fill:'#233d39'},pct(p.voteShare)));g.append(group)}card.append(g,exportSVG(g,title+'-政党得票率',[],['本范围不统计全区正式当选席次。']))}else card.append(el('p','当前范围没有同时可核实的得票和正式席次。','data-help'));const seatTable=table(card,['政党','得票数','得票率','席次','席次率','差值（百分点）'],m.parties.map(p=>[p.party,num(p.votes),pct(p.voteShare),num(p.seats),pct(p.seatShare),Number.isFinite(p.voteShare)&&Number.isFinite(p.seatShare)?(p.seatShare-p.voteShare).toFixed(2):'—']),title+'-政党表现');[...seatTable.tBodies[0].rows].forEach((tr,i)=>{const p=m.parties[i].party;markParty(tr,p);if(!/缺失|待核|未知/.test(p)&&root.HistoryDiscovery?.openParty&&c.electorate!=='all'){const td=tr.cells[0],a=button(p,()=>root.HistoryDiscovery.openParty(p,{office:c.office,ballot:c.electorate,county:c.county||''}));a.classList.add('observation-party-link');td.replaceChildren(a)}else tr.tabIndex=0});host.append(card)}
function marginView(s,c){host.append(el('h3',['领先幅度地图',stageLabel(s)].filter(Boolean).join(' · ')),el('p','第一名与第二名得票率之差（百分点）。仅统计可核实的单席竞争选区。','data-help'));if(!['mayor','president','township','legislative'].includes(c.office)||c.office==='legislative'&&(s.year<2008||c.electorate!=='regional')){host.append(el('p','请选择县市长、台湾地区领导人、乡镇市区长或2008年起区域民代。'));return}
const map=C.margins(s,c.office,n),rows=[...map.values()].filter(Boolean).filter(r=>!c.county||n(r.county)===n(c.county));let shapes=[],key=f=>n(f.county||f.name);
 try{if(c.office==='president')shapes=root.HistoryPresidential.geometry(s,data,n,root.HistoryCore.mergePaths).counties;else if(c.office==='mayor')shapes=root.History2022View.historicalCountyFeatures();else if(c.office==='township'){shapes=root.History2022View.allTowns();key=f=>n(f.county)+'|'+n(f.name)}else{shapes=root.History2022View.legislativeFeatures();const dm=C.marginDistrictKeys(s,n);key=f=>dm.get(n(f.county)+'|'+root.HistoryCore.districtNumber(f.number??f.name))||''}}catch(e){shapes=[]}
 shapes=shapes.filter(f=>Array.isArray(f.box)&&f.box.length===4&&f.box.every(Number.isFinite)&&f.d&&(!c.county||n(f.county||f.name)===n(c.county)));

const controls=el('div',undefined,'observation-toolbar');control(controls,'着色',[['party','政党领先幅度'],['competition','竞争程度']],marginMode,v=>{marginMode=v;render(true)});control(controls,'筛选',[['all','全部可核实'],['2','不足2个百分点'],['5','不足5个百分点'],['10','不足10个百分点']],marginLimit,v=>{marginLimit=v;render(true)});control(controls,'排名',[['asc','竞争最激烈优先'],['desc','领先最大优先']],marginSort,v=>{marginSort=v;render(true)});host.append(controls);
const colors=['#b84242','#e68c51','#e6bd64','#a2c9b4','#438e77'],bandLabels=['0—不足2','2—不足5','5—不足10','10—不足20','20及以上'],legend=el('div',undefined,'observation-legend'),detail=el('div','点击地图或排名表查看地区详情','observation-detail');detail.setAttribute('role','status');
const selected=new Map(),uncontested=new Set();if(c.office!=='president'){for(const {contest,rows:rr} of C.select(s,c.office,c.office==='legislative'?'regional':'all','',n)){if(contest.seats===1&&rr.length===1&&C.valid(rr[0].votes)&&C.valid(contest.valid_votes)&&rr[0].votes===contest.valid_votes){const k=c.office==='mayor'?n(contest.county_name):n(contest.county_name)+'|'+n(contest.district_name);uncontested.add(k)}}}
const visible=r=>r&&(marginLimit==='all'||r.margin<Number(marginLimit));let selectedRow=null;const highlight=r=>{for(const [record,p] of selected)p.classList.toggle('observation-map-selected',record===r);if(selectedRow)selectedRow.classList.remove('observation-selected-row');selectedRow=tableRows.get(r)||null;if(selectedRow)selectedRow.classList.add('observation-selected-row');detail.textContent=r.label+'：'+r.name+'（'+r.party+'，'+num(r.firstVotes)+'票，'+pct(r.firstShare)+'） / '+r.runner+'（'+r.runnerParty+'，'+num(r.secondVotes)+'票，'+pct(r.secondShare)+'） · 领先 '+r.margin.toFixed(2)+ ' 个百分点';detail.append(archiveAction(r.county,{office:c.office,ballot:c.electorate,town:c.office==='township'?r.district:''}))};
const tableRows=new Map();function swatch(c,t){const item=el('span',t),dot=el('i');dot.style.background=c;item.prepend(dot);legend.append(item)}
if(marginMode==='competition')colors.forEach((c,i)=>swatch(c,bandLabels[i]+'个百分点'));else{
 const parties=[...new Set(rows.filter(visible).map(r=>r.party))];
 for(const p of parties)for(const [i,v] of [1,5,10,15,20,25,29,30].entries()){
  swatch(ElectionCore.marginShade(color(p),v),p+' · '+ElectionCore.marginIntervals[i]+' 个百分点');
 }
}const statusStyles={uncontested:['#c3a5df','同额竞选（已核实）'],tie:['#b7c0bc','平票'],missing:['#d9dfdc','暂无可核实竞争数据'],unresolved:['#b9aaa1','历史边界待核'], 'no-election':['#ffffff','当批未举行选举'],filtered:['#eef1ed','筛选之外']};host.append(legend);
if(shapes.length){const box=shapes.reduce((a,f)=>[Math.min(a[0],f.box[0]),Math.min(a[1],f.box[1]),Math.max(a[2],f.box[2]),Math.max(a[3],f.box[3])],[Infinity,Infinity,-Infinity,-Infinity]),w=box[2]-box[0],h=box[3]-box[1],base=[box[0]-w*.04,box[1]-h*.04,w*1.08,h*1.08],g=svg('svg',{viewBox:base.join(' '),role:'group','aria-label':'领先幅度地图','class':'observation-margin-map'});let count=0;const statuses=new Set();for(const f of shapes){const k=key(f),r=map.get(k),status=C.marginMapStatus({snapshot:s,office:c.office,feature:f,record:r,uncontested:uncontested.has(k),visible:visible(r),normalize:n});statuses.add(status);if(r&&status!=='unresolved')count++;const fill=status==='result'?(marginMode==='competition'?colors[C.marginBand(r.margin)]:ElectionCore.marginShade(color(r.party),r.margin)):statusStyles[status][0];const title=r?r.label+'：'+r.name+' / '+r.runner+' · '+r.margin.toFixed(2)+'个百分点'+(status==='result'?' · '+(marginMode==='competition'?bandLabels[C.marginBand(r.margin)]:ElectionCore.marginIntervals[ElectionCore.marginBandIndex(r.margin)]):'')+(status==='unresolved'?' · 历史边界待核，仅可查票表':''):(f.name||f.county)+'：'+statusStyles[status][1];const p=svg('path',{d:f.d,fill,'data-map-status':status,stroke:'#62766a','stroke-width':.7,'vector-effect':'non-scaling-stroke','fill-rule':f.fillRule||'evenodd',tabindex:0,role:'button','aria-label':title});p.append(svg('title',{},title));p.onclick=()=>{if(r){highlight(r);tableRows.get(r)?.scrollIntoView({block:'nearest'})}else detail.textContent=title};p.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();p.onclick()}};if(r)selected.set(r,p);g.append(p)}for(const [status,[color,label]] of Object.entries(statusStyles))if(statuses.has(status))swatch(color,label);host.append(mapControls(g,base),g,detail,el('p','匹配 '+count+' / '+shapes.length+' 个地区。','data-help'),exportSVG(g,snapshotLabel(s,c.office)+'-领先幅度-'+(c.county||'全部地区'),[...legend.children].filter(x=>x.querySelector('i')).map(x=>({label:x.textContent,color:x.querySelector('i').style.background})),[...legend.children].filter(x=>!x.querySelector('i')).map(x=>x.textContent).concat('历史边界近似展示，离岛为移位示意。')))}else host.append(detail,el('p','地图暂不可用，仍可查询已核实的表格。','data-help'));
const ranked=rows.filter(visible).sort((a,b)=>marginSort==='asc'?a.margin-b.margin:b.margin-a.margin);host.append(el('h4','领先幅度排行'));const t=table(host,['地区','第一名','政党','得票数','得票率','第二名','政党','得票数','得票率','领先百分点'],ranked.map(r=>[r.label,r.name,r.party,num(r.firstVotes),pct(r.firstShare),r.runner,r.runnerParty,num(r.secondVotes),pct(r.secondShare),r.margin.toFixed(2)]),snapshotLabel(s,c.office)+'-领先幅度-'+(c.county||'全部地区'),i=>highlight(ranked[i]));[...t.tBodies[0].rows].forEach((tr,i)=>tableRows.set(ranked[i],tr));if(!ranked.length)host.append(el('p','当前筛选没有可核实的竞争记录。','data-help'))}
async function categories(c,run){host.append(el('h3','同届地方选举对比 · '+(c.county||'全部地区')),el('p','同一选举批次，各类别分别计算有效票分母。','data-help'));if(!['mayor','council','township'].includes(c.office)){host.append(el('p','请选择地方选举类别以确定批次。'));return}const cycle=root.HistoryLocal.cycleYear(c.year,'mayor'),town=({2006:2005,2010:2009})[cycle]||cycle,specs=[['mayor',cycle],['council',cycle],['township',town]],loading=el('p','正在载入同届资料…','data-help');host.append(loading);const rs=await Promise.all(specs.map(async ([o,y])=>{try{if(!years(o).includes(y))throw Error('无档案');const s=await snapshot(o,y);return{o,y,publication:stageLabel(s),m:model(s,o,'all',c.county)}}catch(e){return{o,y,m:{parties:[],votes:null,seats:null,reason:'资料读取失败或未收录'}}}}));if(run!==token)return;loading.remove();const names=[...new Set(rs.flatMap(r=>r.m.parties.map(p=>p.party)))].sort((a,b)=>Math.max(...rs.map(r=>r.m.parties.find(p=>p.party===b)?.seatShare||0))-Math.max(...rs.map(r=>r.m.parties.find(p=>p.party===a)?.seatShare||0)));for(const r of rs)host.append(el('p',C.offices[r.o]+' · '+[label(r.y,r.o),r.publication].filter(Boolean).join(' · ')+'：有效票 '+num(r.m.votes)+'，席次 '+num(r.m.seats)+(r.m.reason?'；'+r.m.reason:''),'data-help'));
const toolbar=el('div',undefined,'observation-toolbar'),graphHost=el('div');host.append(toolbar,graphHost);control(toolbar,'图表指标',[['voteShare','得票率'],['seatShare','席次率']],categoryMetric,v=>{categoryMetric=v;draw()});const shown=new Set(names);const legend=el('div',undefined,'observation-legend');for(const name of [...names].sort(root.HistoryCore.compareChartParties)){const l=el('label'),i=el('input');i.type='checkbox';i.checked=true;i.onchange=()=>{i.checked?shown.add(name):shown.delete(name);draw()};l.append(i,el('span',name));l.style.color=color(name);legend.append(l)}host.append(legend);function draw(){graphHost.replaceChildren();const ps=names.filter(p=>shown.has(p)).sort(root.HistoryCore.compareChartParties);if(!ps.length){graphHost.append(el('p','请至少选择一个政党。'));return}const w=720,h=68+ps.length*66,g=svg('svg',{viewBox:'0 0 '+w+' '+h,role:'img','aria-label':'同届选举政党'+(categoryMetric==='voteShare'?'得票率':'席次率'),'font-family':'Microsoft YaHei,sans-serif'});g.append(svg('rect',{width:w,height:h,fill:'#fff'}));const left=190,scale=4.5;for(let tick=0;tick<=100;tick+=20){const x=left+tick*scale;g.append(svg('line',{x1:x,x2:x,y1:24,y2:h-15,stroke:'#dce4df'}),svg('text',{x,y:15,'font-size':11,'text-anchor':'middle',fill:'#53665b'},tick+'%'))}ps.forEach((name,i)=>{const y=38+i*66,group=markParty(svg('g',{tabindex:0}),name);group.append(svg('text',{x:8,y:y+12,'font-size':12,fill:'#233d39'},name));rs.forEach((r,j)=>{const p=r.m.parties.find(p=>p.party===name),v=p?.[categoryMetric],yy=y+j*18;group.append(svg('text',{x:110,y:yy+9,'font-size':11,fill:'#53665b'},C.offices[r.o]));if(Number.isFinite(v))group.append(svg('rect',{x:left,y:yy,width:v*scale,height:12,fill:color(name),opacity:[1,.7,.45][j]}));group.append(svg('text',{x:Number.isFinite(v)?left+v*scale+5:left+5,y:yy+10,'font-size':11,fill:'#233d39'},pct(v)))});g.append(group)});graphHost.append(g,exportSVG(g,cycle+'-同届对比-'+(c.county||'全部地区')))}draw();table(host,['政党',...rs.flatMap(r=>[C.offices[r.o]+'得票率',C.offices[r.o]+'席次率'])],names.map(name=>[name,...rs.flatMap(r=>{const p=r.m.parties.find(p=>p.party===name);return[pct(p?.voteShare),pct(p?.seatShare)]})]),cycle+'-同届对比-'+(c.county||'全部地区'))}
function candidateOutcome(elected){
 const result=el('span',undefined,'observation-timeline-result');result.dataset.elected=String(elected);
 if(elected===true){const img=el('img',undefined,'spectrum-elected-mark');img.src='assets/elected-mark.png';img.alt='当选';img.title='当选';result.append(img)}
 else result.textContent=elected===false?'—':'待核';
 result.setAttribute('aria-label',elected===true?'当选':elected===false?'未当选':'当选待核');result.title=result.getAttribute('aria-label');return result;
}
// Candidate history keeps its own query and never changes the selected map when opening a result.
let candidateReturnRoute=null;
const candidateReturn=button('← 返回人物档案',async()=>{
 if(!candidateReturnRoute)return;
 candidateReturn.disabled=true;
 try{
  if(await root.SiteWorkspaceCategories.openHistory(candidateReturnRoute,()=>true,'analysis')){
   candidateReturnRoute=null;syncCandidateReturn();choose('candidate');host.scrollIntoView({block:'start'});
  }
 }finally{candidateReturn.disabled=false}
});
candidateReturn.id='returnCandidateHistory';candidateReturn.hidden=true;
document.querySelector('.header-right')?.prepend(candidateReturn);
function syncCandidateReturn(){candidateReturn.hidden=!candidateReturnRoute||document.body.classList.contains('analysis-mode')&&tab==='candidate'}
root.addEventListener('site-route-change',syncCandidateReturn);
root.addEventListener('historyselectionchange',syncCandidateReturn);
function candidateOfficeLabel(r){return (root.HistoryCandidateArchive.offices[r.office]||r.office)+(r.nature==='by-election'?'补选':'')}
function candidateDateLabel(r){return root.HistoryCandidateArchive.candidateDateLabel(r)}
function sameCandidateContest(a,b){
 if(a.office!==b.office||a.ballot!==b.ballot||a.year!==b.year||a.date&&b.date&&a.date!==b.date)return false;
 if(a.listCandidate||b.listCandidate)return !!a.listCandidate&&!!b.listCandidate&&n(a.party)===n(b.party)&&n(a.district)===n(b.district);
 if(a.national&&b.national)return true;
 if(a.contestId||b.contestId)return !!a.contestId&&a.contestId===b.contestId;
 return n(a.county)===n(b.county)&&n(a.district)===n(b.district);
}
function byCandidateRecords(dataset,offices){
 return (dataset?.contests||[]).filter(c=>offices.includes(c.office)).flatMap(c=>{const full=root.HistoryByElectionCore.candidateRows(c);return (full||c.partial_candidate_returns?.rows||[]).filter(r=>r.name).map(r=>({
  ...r,office:c.office,year:Number(c.date.slice(0,4)),routeYear:Number(c.date.slice(0,4)),nature:'by-election',date:c.date,byContest:c.id,county:c.county,district:c.district,ballot:c.electorate||'regional',elected:typeof r.elected==='boolean'?r.elected:null,incumbent:typeof r.incumbent==='boolean'?r.incumbent:null,sourceStatus:!full?'部分候选人档案，票表尚未齐全':c.result_source_status==='secondary-primary-pending'||r.party_source_status?'部分来源待核':'补选票表',votes:Number.isFinite(r.votes)?r.votes:null,share:full&&Number.isFinite(r.share)?r.share:null
 }))});
}
async function candidateResult(r){
 let records,contest=null;
 if(r.nature==='by-election'){
  const dataset=await root.HistoryLoader.loadByElectionData();
  contest=dataset.contests.find(c=>c.id===r.byContest);
  if(!contest)throw Error('该场补选未收录');
  records=byCandidateRecords({contests:[contest]},[r.office]);
 }else{
  const all=await root.HistoryCandidateArchive.records(r.office,r.routeYear||r.year);
  records=all.filter(x=>sameCandidateContest(r,x));
  if(r.office==='president'){const shard=await root.HistoryPresidential.load(r.routeYear||r.year);contest={valid_votes:shard.national.valid_votes,seats:1};}
  if(r.contestId&&!r.listCandidate&&!r.national){
   // Recover the original contest metadata and candidate gender, without guessing missing fields.
   try{
    const shard=await snapshot(r.office,r.routeYear||r.year);
    const block=C.select(shard,r.office).find(x=>x.contest.contest_id===r.contestId);
    if(block){contest=block.contest;records=records.map(x=>{const raw=block.rows.find(p=>String(p.ballot_number)===String(x.number)&&cn(p.candidate_name)===cn(x.name));return {...x,gender:raw?.gender??x.gender}})}
   }catch(e){/* The verified archive record remains usable; unavailable metadata is omitted. */}
  }
 }
 if(!records?.length)throw Error('该场候选人票表尚未收录');
 const list=!!r.listCandidate,ordered=[...records].sort((a,b)=>list?(a.number??Infinity)-(b.number??Infinity):(b.votes??-1)-(a.votes??-1));
 const rows=ordered.map(x=>{
  const profile=x.office==='president'?root.HistoryPresidential?.ticketProfile(x.routeYear||x.year,cn(x.name)):null;
  return {number:x.number,name:profile?cn(x.name)+' & '+cn(profile.deputy_name):cn(x.name),gender:profile?profile.gender+' / '+profile.deputy_gender:n(x.gender),incumbent:x.incumbent??profile?.incumbent??null,party:n(root.HistoryDiscovery.searchPartyName(x.party))||'政党待核',votes:list?null:x.votes,share:list?null:x.share,officialWinner:x.elected===true,unknownWinner:x.elected==null};
 });
 const scope=r.national?'所有县市汇总':[n(r.county),n(r.district)].filter((v,i,a)=>v&&a.indexOf(v)===i).join(' · ')||'全部地区';
 const date=root.HistoryCandidateArchive.validPollingDate(contest?.election_date)||root.HistoryCandidateArchive.validPollingDate(r.date)||'';
 const valid=contest?.valid_votes??contest?.turnout?.valid??contest?.partial_turnout?.valid;
 const notes=[contest?.seats!=null?'应选 '+contest.seats+' 席':'',contest?.reserved_seats!=null?'妇保 '+contest.reserved_seats+' 席':'',Number.isFinite(valid)?'有效票 '+num(valid):'',records.length+' 条已收录候选人记录',list?'名单排名排序；政党票不属于个人':'按得票数排序',date?'投票日期 '+date:'',list&&Number.isFinite(r.partyVotes)?'政党'+(r.partyVoteBasis==='allocation'?'席次计算票':'得票')+' '+num(r.partyVotes)+'票（非个人得票）':'',r.sourceStatus].filter(Boolean);
 return {title:scope+' · '+candidateDateLabel(r)+' '+candidateOfficeLabel(r)+(r.nature==='by-election'?'结果':'选举结果')+(list?' · '+n(r.party)+'名单':''),message:notes.join(' · '),rows};
}
function candidateActions(parent,r){
 const detail=button('查看结果',async()=>{
  detail.disabled=true;
  try{
   const result=await candidateResult(r);
   if(!document.body.classList.contains('analysis-mode')||tab!=='candidate')return;
   root.History2022View.openByElectionResult({...result,overview:()=>host.scrollIntoView({block:'start'})});
   const back=$('historyDialogOverview'),dialog=$('historyResultDialog');
   back.textContent='← 返回人物档案';
   dialog.addEventListener('close',()=>{detail.focus({preventScroll:true})},{once:true});
  }catch(e){toast('选举结果读取失败：'+(e.message||e))}
  finally{detail.disabled=false}
 });
 detail.classList.add('search-result-action');parent.append(detail);
 if(r.archiveOnly){parent.append(button('查看当届档案与核验',()=>root.HistoryCoverage.openDialog({office:r.office,year:r.year})));return}
 const route=root.HistoryDiscovery.searchResultRoutes({...r,contest:r.contestId}).map;
 const map=el('a','查看地图','button quiet search-result-action');map.href=root.SiteRouting.format(route);
 map.onclick=async e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
  e.preventDefault();
  const origin=root.History2022View.routeSelection();
  const {area,detailCounty,identity,detailDistrict,contest,...base}=origin;
  candidateReturnRoute={...base,mode:'history',view:'trends',analysis:'candidate'};
  try{if(!await root.SiteWorkspaceCategories.openHistory(route,()=>true,'history'))candidateReturnRoute=null;}catch(err){candidateReturnRoute=null;toast('地图读取失败：'+(err.message||err))}finally{syncCandidateReturn()}
 };
 parent.append(map);
}
function candidateCards(parent,rows){
 const wrap=el('div',undefined,'discovery-results search-result-grid spectrum-card-grid'),more=button('显示更多',()=>page());let shown=0;parent.append(wrap,more);
 function page(){for(const r of rows.slice(shown,shown+40)){
  const card=el('article',undefined,'search-result-card'),top=el('div',undefined,'search-result-top'),name=el('strong',cn(r.name)||'姓名待核');
  if(r.elected===true)name.append(candidateOutcome(true));top.append(name,el('span',candidateDateLabel(r),'search-result-year'));
  card.append(top,el('strong',candidateOfficeLabel(r),'spectrum-office-label'),el('div',n(root.HistoryDiscovery.searchPartyName(r.party)||'政党待核'),'search-result-party'),el('p',[r.national?'所有县市汇总':[n(r.county),n(r.district)&&n(r.district)!==n(r.county)?n(r.district):''].filter(Boolean).join(' · '),n(r.sourceStatus)].filter(Boolean).join(' · '),'search-result-meta'));
  const stat=el('div',undefined,'search-result-stat'),list=r.listCandidate&&root.HistoryDiscovery.nationalSearchResult(r)?root.HistoryDiscovery.listSearchInfo(r):null;stat.append(el('strong',list?list.main:r.listCandidate?'名单候选人':Number.isFinite(r.votes)?num(r.votes)+'票':'得票待核'),el('span',list?list.secondary:r.listCandidate?'无个人得票':pct(r.share)));card.append(stat);if(list)card.append(el('p',list.context,'search-result-meta'));
  if(Number.isFinite(r.share)&&r.share>=0&&r.share<=100&&!r.listCandidate){const track=el('div',undefined,'search-result-track'),fill=el('span');fill.style.width=r.share+'%';fill.style.backgroundColor=color(r.party);track.setAttribute('role','img');track.setAttribute('aria-label','得票率 '+pct(r.share));track.append(fill);card.append(track)}
  if(r.elected!==true)card.append(candidateOutcome(r.elected));
  const actions=el('div',undefined,'search-result-actions');
  candidateActions(actions,r);
  card.append(actions);wrap.append(card);
 }shown+=40;more.hidden=shown>=rows.length}
 page();
}
function candidateTimeline(parent,rows){
 const groups=C.timelineRecords(rows,cn);if(!groups.length)return;
 const toolbar=el('div',undefined,'observation-toolbar'),area=el('div');parent.append(toolbar,area);
 const names=groups.map(g=>[g.name,g.name+'（'+g.records.length+'条记录）']);
 if(!names.some(([name])=>name===timelineName))timelineName=groups[0].name;
 control(toolbar,'姓名',names,timelineName,v=>{timelineName=v;draw()});
 function draw(){area.replaceChildren();const group=groups.find(g=>g.name===timelineName);if(!group)return;
  const records=group.records;area.append(el('p','按档案姓名展示 '+records.length+' 条记录；可能涉及同名不同人，各届各选区得票率不直接连线。','data-help'));
  const timeline=el('ol',undefined,'observation-timeline');
  for(const r of records){const item=el('li',undefined,'observation-timeline-item'),stamp=el('div',candidateDateLabel(r),'observation-timeline-year'),body=el('div',undefined,'observation-timeline-body');
   const top=el('div',undefined,'observation-timeline-title'),party=el('span',n(root.HistoryDiscovery.searchPartyName(r.party)||'政党待核'),'observation-timeline-party');party.style.borderLeftColor=color(r.party);top.append(el('strong',r.listCandidate?n(r.district||'不分区民代')+(r.nature==='by-election'?'补选':''):candidateOfficeLabel(r)),party);
   body.append(top,el('div',[n(r.county),r.district&&r.district!==r.county?n(r.district):''].filter(Boolean).join(' · ')||'全部地区','data-help'));
   if(r.sourceStatus)body.append(el('p',n(r.sourceStatus),'data-help'));const result=candidateOutcome(r.elected);const list=r.listCandidate&&root.HistoryDiscovery.nationalSearchResult(r)?root.HistoryDiscovery.listSearchInfo(r):null;body.append(result,el('span',list?' · '+list.main+' · '+list.secondary:r.listCandidate?' · 名单排名 '+num(r.number)+'（无个人得票）':' '+num(r.votes)+'票 · '+pct(r.share)));if(list)body.append(el('p',list.context,'data-help'));
   if(Number.isFinite(r.share)&&r.share>=0&&r.share<=100){const bar=el('div',undefined,'observation-timeline-track'),fill=el('span');fill.style.width=r.share+'%';fill.style.background=color(r.party);bar.setAttribute('role','img');bar.setAttribute('aria-label','得票率 '+pct(r.share));bar.append(fill);body.append(bar)}
   const actions=el('div',undefined,'search-result-actions');candidateActions(actions,r);body.append(actions);
   item.append(stamp,body);timeline.append(item)
  }area.append(timeline)
 }draw()
}
function candidates(c,run){const heading=el('header',undefined,'spectrum-view-heading');host.append(heading);heading.append(el('h3','人物档案'),el('p','支持简繁体姓名及跨类别搜索，包含已收录的定期选举和补选；同名不代表同一人。台湾地区领导人、不分区民代、少数民族民代及2005年“国大代表”按当届所有县市汇总；名单票属于政党，不是个人得票。','data-help'));const form=el('form',undefined,'observation-toolbar observation-search'),output=el('div'),st=searchState;
const input=inputControl(form,'候选人姓名',st.query,'输入姓名',v=>st.query=v);input.required=true;control(form,'选举类别',[['all','全部类别'],...Object.entries(root.HistoryCandidateArchive.offices)],st.office,v=>{st.office=v;st.rows=null});inputControl(form,'参选地区',st.county,'县市或选区（选填）',v=>st.county=v);inputControl(form,'政党',st.party,'政党（选填）',v=>st.party=v);control(form,'当选情况',[['all','不限'],['yes','当选'],['no','未当选'],['unknown','待核']],st.elected,v=>st.elected=v);const submit=el('button','查询','button primary');submit.type='submit';form.append(submit);host.append(form,output);
const draw=()=>{if(!st.rows)return;const rows=st.rows.filter(r=>(!st.county||n([r.county,r.district,...(r.reportingCounties||[])].join(' ')).includes(n(st.county)))&&(!st.party||n(r.party).includes(n(st.party)))&&(st.elected==='all'||(st.elected==='yes'?r.elected===true:st.elected==='no'?r.elected===false:r.elected===null))).sort((a,b)=>Number(cn(b.name)===cn(st.query))-Number(cn(a.name)===cn(st.query))||b.year-a.year||String(b.date||'').localeCompare(String(a.date||'')));output.replaceChildren(el('p','找到 '+rows.length+' 条参选记录'+(st.fail.length?'；未能读取：'+st.fail.join('、'):'')+'。','data-help'));if(!rows.length){output.append(el('p','没有匹配记录，请调整关键词或筛选条件。'));return}const toolbar=el('div',undefined,'observation-toolbar');output.append(toolbar);control(toolbar,'呈现方式',[['cards','结果卡片'],['table','明细表'],['timeline','参选时间轴']],candidateDisplay,v=>{candidateDisplay=v;draw()});const head=['投票日期','选举类别','县市','选区','姓名','政党','号次／名单排名','得票数','得票率','当选','现任','身份依据','资料状态','政党得票数（旧制为席次计算票）','政党得票率','政党当选席次','政党提名席次'],values=rows.map(r=>[candidateDateLabel(r),candidateOfficeLabel(r),r.national?'所有县市':n(r.county),r.national?'—':n(r.district),cn(r.name),n(root.HistoryDiscovery.searchPartyName(r.party)),r.number,num(r.votes),pct(r.share),r.elected===null?'待核':r.elected?'是':'否',r.incumbent===null?'待核':r.incumbent?'是':'否',r.incumbent===null?'未核实':r.evidenceMethod&&/prior|roster|term|member|previous|1989|absence/i.test(r.evidenceMethod)?'前届名册推定（非投票日确认）':r.evidence?'专项来源（核对原件）':'档案记载，证据待分级',n(r.sourceStatus||'已收录；核验见完整度'),r.partyVotes??'',r.partyShare==null?'':pct(r.partyShare),r.partySeats??'',r.partyNominations??'']);if(candidateDisplay==='cards')candidateCards(output,rows);else if(candidateDisplay==='timeline')candidateTimeline(output,rows);else table(output,[...head,'操作'],values,null,null,60,(tr,i)=>{tr.cells[9].replaceChildren(candidateOutcome(rows[i].elected));tr.cells[1].style.fontWeight='700';const td=el('td');const actions=el('div',undefined,'search-result-actions');candidateActions(actions,rows[i]);td.append(actions);tr.append(td)});output.append(button('导出 CSV',()=>save(root.HistoryCore.csv([head,...values]),st.submitted+'-参选记录.csv','text/csv;charset=utf-8')))};
form.addEventListener('input',()=>{if(st.rows&&st.submitted===st.query)draw();else output.replaceChildren(el('p','查询条件已更新，请点击查询。','data-help'))});
 form.addEventListener('change',()=>{if(st.rows&&st.submitted===st.query)draw();else output.replaceChildren(el('p','查询条件已更新，请点击查询。','data-help'))});
 if(st.rows&&st.submitted===st.query)draw();form.onsubmit=async e=>{e.preventDefault();const q=cn(input.value);if(!q)return;st.query=input.value.trim();const submitted=st.query;submit.disabled=true;for(const field of form.querySelectorAll('input,select'))field.disabled=true;const tasks=(st.office==='all'?Object.keys(root.HistoryCandidateArchive.offices):[st.office]).flatMap(o=>root.HistoryCandidateArchive.years(o,root.HISTORY_2026_RESULTS_AVAILABLE===true).map(y=>[o,y])),rs=[],fail=[];let i=0,done=0;const progress=el('p','正在查询 0 / '+tasks.length+' 份档案…','data-help');progress.setAttribute('role','status');output.replaceChildren(progress);
async function worker(){while(i<tasks.length&&run===token){const [o,y]=tasks[i++],key=o+'|'+y;try{const records=(await root.HistoryCandidateArchive.records(o,y)).filter(r=>r.ballot!=='party'||r.listCandidate);rs.push(...records.filter(r=>cn(r.name).includes(q)))}catch(e){fail.push(root.HistoryCandidateArchive.offices[o]+' '+label(y,o))}if(run===token)progress.textContent='正在查询 '+(++done)+' / '+tasks.length+' 份档案…'}}
await Promise.all(Array.from({length:Math.min(4,tasks.length)},worker));if(run!==token)return;const byOffices=(st.office==='all'?['mayor','council','township','legislative']:[st.office]).filter(o=>['mayor','council','township','legislative'].includes(o));if(byOffices.length){progress.textContent='正在查询补选档案…';try{const dataset=await root.HistoryLoader.loadByElectionData();rs.push(...byCandidateRecords(dataset,byOffices).filter(r=>cn(r.name).includes(q)))}catch(e){fail.push('补选档案')}}if(run!==token)return;submit.disabled=false;for(const field of form.querySelectorAll('input,select'))field.disabled=false;st.rows=rs;st.submitted=submitted;st.fail=fail;draw()}}
function evolution(c,run){
 const st=evolutionState;if(!st.office){st.office=c.office||'mayor';st.year=c.year}
 const active=()=>run===token&&tab==='evolution'&&document.body.classList.contains('analysis-mode')&&!document.hidden;
 const controls=el('div',undefined,'observation-toolbar'),timeline=el('div',undefined,'evolution-timeline'),status=el('p','','data-help'),stage=el('div'),details=el('div',undefined,'observation-detail');
 status.setAttribute('role','status');host.append(el('h3','政党版图演变'),el('p','以当届县市为范围，按单一票种的当选席次或候选人得票领先政党着色。县市合并前后保留不同归属；未举行、统计待核和边界待核分别标示。','data-help'),controls,timeline,status,stage,details);
 let frameToken=0,timer=null,playing=false,selectedCounty='',localYears=[],slider,yearText,play,prev,next,metricControl,ballotControl;
 function stop(){playing=false;if(timer!==null)clearTimeout(timer);timer=null;if(play)play.textContent='播放'}
 evolutionCleanup=()=>{stop();frameToken++};
 function ballots(){return st.office==='council'?[['regional','区域议员'],['plains','平地少数民族'],['mountain','山地少数民族'],['indigenous','少数民族（合设）']]:st.office==='legislative'?[['regional','区域民代'],['plains','平地少数民族民代'],['mountain','山地少数民族民代'],['party','不分区政党票（2008年起）']]:[['all','全部类型']]}
 function forceVotes(){return st.office==='president'||st.office==='legislative'&&['party','plains','mountain'].includes(st.ballot)}
 function setOptions(){
  const bs=ballots();ballotControl.replaceChildren(...bs.map(([v,t])=>new Option(t,v)));if(!bs.some(([v])=>v===st.ballot))st.ballot=bs[0][0];ballotControl.value=st.ballot;ballotControl.parentElement.hidden=bs.length===1;
  if(forceVotes())st.metric='votes';metricControl.value=st.metric;metricControl.options[0].disabled=forceVotes();
  localYears=[...years(st.office)].filter(y=>(st.office!=='legislative'||st.ballot!=='party'||y>=2008)&&(st.office!=='council'||st.ballot!=='indigenous'||y<=2006)).sort((a,b)=>a-b);
  if(!localYears.includes(st.year))st.year=localYears.at(-1);slider.max=String(Math.max(0,localYears.length-1));slider.disabled=!localYears.length;
  update()
 }
 function update(){const i=Math.max(0,localYears.indexOf(st.year));slider.value=String(i);yearText.textContent=st.year?label(st.year,st.office):'无资料';prev.disabled=i<=0;next.disabled=i>=localYears.length-1;play.disabled=localYears.length<2;slider.setAttribute('aria-valuetext',yearText.textContent)}
 function changeYear(i){if(i<0||i>=localYears.length)return;st.year=localYears[i];update();draw()}
 function advance(){if(!playing||!active()){stop();return}const i=localYears.indexOf(st.year);if(i>=localYears.length-1){stop();return}changeYear(i+1)}
 function schedule(){if(timer!==null)clearTimeout(timer);if(playing&&active()&&localYears.indexOf(st.year)<localYears.length-1)timer=setTimeout(advance,Number(st.speed));else stop()}
 control(controls,'选举类别',Object.entries(C.offices),st.office,v=>{stop();st.office=v;st.ballot='regional';st.metric=v==='president'?'votes':'seats';selectedCounty='';setOptions();draw()});
 ballotControl=control(controls,'票种',[],st.ballot,v=>{stop();st.ballot=v;setOptions();draw()});
 metricControl=control(controls,'着色依据',[['seats','当选席次最多政党'],['votes','得票最多政党']],st.metric,v=>{stop();st.metric=v;draw()});
 control(controls,'播放间隔',[['800','0.8秒'],['1500','1.5秒'],['3000','3秒']],st.speed,v=>{st.speed=v;if(playing)schedule()});
 yearText=el('strong',undefined,'evolution-year');yearText.id='evolutionYear';
 prev=button('上一届',()=>{stop();changeYear(localYears.indexOf(st.year)-1)});next=button('下一届',()=>{stop();changeYear(localYears.indexOf(st.year)+1)});
 play=button('播放',()=>{if(playing){stop();return}playing=true;play.textContent='暂停';if(localYears.indexOf(st.year)===localYears.length-1)changeYear(0);else schedule()});play.id='evolutionPlay';
 slider=el('input');slider.id='evolutionYearSlider';slider.type='range';slider.min='0';slider.step='1';slider.setAttribute('aria-label','选择选举届次');slider.oninput=()=>{stop();changeYear(Number(slider.value))};
 timeline.append(yearText,prev,slider,next,play);
 const evolutionStates={'missing':['暂无可核实资料','#d9dfdc'],'no-election':['当批未举行选举','#fff'],'unresolved':['历史边界待核','#b9aaa1'],'seats-pending':['席次待核','#d5ddd7'],tie:['并列领先','#a4aca8']};
 function drawDetails(name,entry,leaders,mapStatus){selectedCounty=name;details.replaceChildren(el('strong',name||'点击地区查看得票和席次'));if(!name)return;details.append(archiveAction(name,{office:st.office,ballot:st.ballot}));if(!entry?.complete){details.append(el('p',mapStatus==='no-election'?'当批未举行选举。':entry?.reason||'暂无可核实资料。'));return}if(mapStatus==='unresolved')details.append(el('p','历史边界待核；以下为已收录统计，不对应确定的地图轮廓。','data-help'));details.append(el('p',(leaders.length?'领先政党：'+leaders.join('、'):'领先情况待核')+' · 有效票 '+num(entry.valid)+(C.valid(entry.seats)?' · 当选席次 '+entry.seats:'')));
  const rows=Object.entries(entry.parties||{}).sort((a,b)=>(b[1][st.metric]??-1)-(a[1][st.metric]??-1)).map(([p,v])=>[p,num(v.votes),pct(v.share),num(v.seats)]);table(details,['政党','得票数','得票率','席次'],rows,null);
 }
 async function draw(){
  const local=++frameToken,o=st.office,y=st.year,b=st.ballot,metric=st.metric;const current=()=>local===frameToken&&run===token&&tab==='evolution'&&document.body.classList.contains('analysis-mode');
  stage.replaceChildren();details.replaceChildren();status.textContent='正在载入 '+label(y,o)+'…';
  try{
   const s=await snapshot(o,y),reference=o!=='president'&&y<=2010?await root.HistoryPresidential.load(2008):null;if(!current())return;
   const summary=root.HistoryCompare.summarize(s,o,b,n),geometry=o==='president'?root.HistoryPresidential.geometry(s,data,n,root.HistoryCore.mergePaths):root.HistoryLocal.geometry(s,data,reference,n,root.HistoryCore.mergePaths,root.HistoryPresidential.modernCounty,root.HistoryPresidential.baseTown);
   const shapes=geometry.counties.filter(f=>f.d&&Array.isArray(f.box)&&f.box.length===4&&f.box.every(Number.isFinite));if(!shapes.length)throw Error('当届地图暂不可用');
   const key=f=>n(f.name||f.county),entries=shapes.map(f=>{const name=key(f),entry=summary.counties.get(name);return {f,name,entry,...C.evolutionMapStatus({snapshot:s,office:o,feature:f,entry,metric,normalize:n})}}),counts=new Map();let known=0;
   for(const e of entries){if(e.leaders.length)known++;const k=e.status==='result'?e.leaders[0]:evolutionStates[e.status][0];counts.set(k,(counts.get(k)||0)+1)}
   const legends=[...counts.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'zh-CN'));const w=720,mapHeight=490,legendRows=Math.ceil(legends.length/2),height=mapHeight+36+legendRows*23;
   const frame=svg('svg',{viewBox:'0 0 '+w+' '+height,role:'group','aria-label':'政党版图演变地图','class':'evolution-frame','font-family':'Microsoft YaHei,sans-serif'});
   frame.append(svg('rect',{width:w,height,fill:'#fff'}));const box=shapes.reduce((a,f)=>[Math.min(a[0],f.box[0]),Math.min(a[1],f.box[1]),Math.max(a[2],f.box[2]),Math.max(a[3],f.box[3])],[Infinity,Infinity,-Infinity,-Infinity]),bw=box[2]-box[0],bh=box[3]-box[1],base=[box[0]-bw*.06,box[1]-bh*.06,bw*1.12,bh*1.12];
   const g=svg('svg',{x:0,y:0,width:w,height:mapHeight,viewBox:base.join(' '),role:'group','aria-label':'当届县市地图','class':'observation-margin-map'}),defs=svg('defs');g.append(defs);const paths=new Map();
   for(const e of entries){let fill=evolutionStates[e.status]?.[1]||'#d9dfdc';if(e.leaders.length===1)fill=color(e.leaders[0]);else if(e.leaders.length>1){const id='evolution-tie-'+paths.size,gradient=svg('linearGradient',{id,x1:'0%',y1:'0%',x2:'100%',y2:'100%'});e.leaders.forEach((p,i)=>{gradient.append(svg('stop',{offset:i/e.leaders.length,'stop-color':color(p)}),svg('stop',{offset:(i+1)/e.leaders.length,'stop-color':color(p)}))});defs.append(gradient);fill='url(#'+id+')'}
    const t=e.name+'：'+(e.leaders.join('、')||evolutionStates[e.status][0]),p=svg('path',{d:e.f.d,fill,'data-map-status':e.status,stroke:'#62766a','stroke-width':.85,'vector-effect':'non-scaling-stroke','fill-rule':e.f.fillRule||'evenodd',tabindex:0,role:'button','aria-label':t});p.append(svg('title',{},t));const activate=()=>{for(const [k,node] of paths)node.classList.toggle('observation-map-selected',k===e.name);drawDetails(e.name,e.entry,e.verifiedLeaders,e.status)};p.onclick=activate;p.onkeydown=ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();activate()}};paths.set(e.name,p);g.append(p)
   }
   frame.append(g,svg('text',{x:14,y:mapHeight+16,'font-size':13,fill:'#233d39'},'县市领先分布（'+known+'/'+entries.length+'个地区可核实；不代表全区席次）'));
   legends.forEach(([p,count],i)=>{const x=14+(i%2)*350,yy=mapHeight+35+Math.floor(i/2)*23,fill=Object.values(evolutionStates).find(([label])=>label===p)?.[1]||color(p);frame.append(svg('rect',{x,y:yy-11,width:13,height:13,fill,stroke:'#62766a','stroke-width':.5}),svg('text',{x:x+19,y:yy,'font-size':12,fill:'#233d39'},p+' · '+count+'个'))});
   stage.append(mapControls(g,base),frame,exportSVG(frame,snapshotLabel(s,o)+' '+C.offices[o]+'-政党版图演变-'+(metric==='seats'?'席次':'得票'),[],['历史边界近似展示，离岛为移位示意。']));
   const csv=button('导出 CSV',()=>save(root.HistoryCore.csv([['届次','选举类别','票种','县市','领先政党','有效票','席次','地图状态','统计核验状态'],...entries.map(e=>[y,C.offices[o],b,e.name,e.verifiedLeaders.join('、'),e.entry?.valid,e.entry?.seats,e.status==='result'?'可着色':evolutionStates[e.status][0],e.verifiedLeaders.length?'已核实':e.status==='no-election'?'不适用':e.entry?.reason||'待核实'])]),snapshotLabel(s,o)+'-政党版图演变.csv','text/csv;charset=utf-8'));stage.append(csv);
   const selected=entries.find(e=>e.name===selectedCounty);if(selected){drawDetails(selected.name,selected.entry,selected.verifiedLeaders,selected.status);paths.get(selected.name)?.classList.add('observation-map-selected')}else details.textContent='点击县市查看当届各政党得票及席次。';
   status.textContent=snapshotLabel(s,o)+' · '+C.offices[o]+' · '+known+' / '+entries.length+'个地区可核实。历史轮廓为近似重组，离岛为移位示意。';schedule()
  }catch(e){if(current()){stop();status.textContent='载入失败：'+e.message;stage.append(button('重新载入',draw))}}
 }
 setOptions();draw()
}

let overviewChoice={key:'',scope:'all',county:'',area:''};
const ovCount=v=>Number.isSafeInteger(v)&&v>=0;
const ovRatio=(a,b)=>ovCount(a)&&ovCount(b)&&b>0&&a<=b?a/b*100:null;

const villageCache=new Map();
async function overviewJson(path){if(villageCache.has(path))return villageCache.get(path);const response=await fetch(path);if(!response.ok)throw Error('读取失败 HTTP '+response.status);const data=await response.json();villageCache.set(path,data);if(villageCache.size>12)villageCache.delete(villageCache.keys().next().value);return data}
async function villageOverview(s,c,st,filters,redraw){
 const run=token,body=el('div');host.append(body);body.append(el('p','正在读取当届村里统计…'));
 const alive=()=>run===token&&tab==='overview'&&body.isConnected;
 try{
  const manifest=await root.HistoryVillages.getManifest();if(!alive())return;
  const ballots=new Set(manifest.datasets.filter(d=>d.office===c.office&&(d.nature||'regular')==='regular'&&root.HistoryLocal.cycleYear(d.year,c.office)===Number(c.year)).map(d=>d.ballot));
  const datasets=[...ballots].map(b=>root.HistoryVillages.cycleDataset(manifest,c.office,Number(c.year),b)).filter(Boolean);
  if(!datasets.length){body.replaceChildren(el('p','当届村里资料尚未收录，不以现行村里或投开票所估算。'));return}
  const b=st.villageBallot||c.electorate||'regional',d=datasets.find(x=>x.ballot===b)||datasets[0];st.villageBallot=d.ballot;
  if(datasets.length>1)control(filters,'票种',datasets.map(x=>[x.ballot,({regional:'区域',party:'不分区政党票',plains:'平地少数民族',mountain:'山地少数民族'}[x.ballot]||x.ballot)]),d.ballot,x=>{st.villageBallot=x;st.villageCounty='';st.villageTown='';st.villageUnit='';redraw()});
  if(st.villageCounty===undefined)st.villageCounty=d.counties.some(x=>x.name===st.county)?st.county:'';
  if(st.villageCounty&&!d.counties.some(x=>x.name===st.villageCounty))st.villageCounty='';
  control(filters,'县市',[['','所有已收录县市'],...d.counties.map(x=>[x.name,x.name])],st.villageCounty,x=>{st.villageCounty=x;st.villageTown='';st.villageUnit='';redraw()});
  const entries=d.counties.filter(x=>!st.villageCounty||x.name===st.villageCounty);
  const shards=await Promise.all(entries.map(x=>root.HistoryVillages.shard(x)));if(!alive())return;
  for(const shard of shards){const errors=root.HistoryVillageCore.validate(shard);if(errors.length)throw Error(errors.join('；'))}
  let units=shards.flatMap(shard=>root.HistoryVillages.spectrumUnits(shard).map(u=>({u,shard})));
  const townOptions=[...new Map(units.map(({u})=>[u.townCode,u.town])).entries()];
  if(st.villageCounty){control(filters,'乡镇市区',[['','所有乡镇市区'],...townOptions],st.villageTown||'',x=>{st.villageTown=x;st.villageUnit='';redraw()})}else{st.villageTown='';st.villageUnit=''}
  if(st.villageTown){units=units.filter(({u})=>u.townCode===st.villageTown);control(filters,'村里',[['','全部统计单元'],...units.map(({u})=>[u.id,u.name+(u.unitType==='village'?'':'（不可拆分）')])],st.villageUnit||'',x=>{st.villageUnit=x;redraw()});if(st.villageUnit)units=units.filter(({u})=>u.id===st.villageUnit)}
  if(!units.length){body.replaceChildren(el('p','没有可核实的统计单元。'));return}
  const results=units.map(({u,shard})=>root.HistoryVillageCore.result(u,shard.candidates)),q=root.HistoryVillageCore.summary(results);
  const region=[st.villageCounty,st.villageTown&&townOptions.find(x=>x[0]===st.villageTown)?.[1],st.villageUnit&&units[0]?.u.name].filter(Boolean).join(' · ')||'所有已收录县市';
  const openingNotice=results.map(r=>root.HistoryVillageCore.courtVersionScope(r.unit)).find(Boolean)?.notice||'';
  const msg='仅统计已收录单元，'+d.counties.length+'个县市有资料，'+q.total+'个选定统计单元（'+q.villages+'个村里、'+q.combined+'个合并单元、'+q.unresolved+'个归属待核单元）。不分配地方席次，不宣称全范围完整。'+(openingNotice?' '+openingNotice:'');
  body.replaceChildren(el('h3',region),el('p',msg,'data-help'));
  const o={registeredVoters:q.registered_voters,ballotsCast:q.ballots_cast,validVotes:q.valid_votes,invalidVotes:q.invalid_votes,turnout:ovRatio(q.ballots_cast,q.registered_voters),hidePeopleMetrics:true,peopleComparison:false};
  const cards=el('div',undefined,'history-overview-cards');for(const m of root.HistoryWorkspace.overviewCards(o)){const box=el('div',undefined,'observation-card');box.append(el('span',m.label),el('h3',m.value));cards.append(box)}body.append(cards);
  const charts=el('div',undefined,'history-overview-charts');root.HistoryWorkspace.renderSharedOverviewCharts(charts,o,c);body.append(charts);
  const stem=[c.year,c.office,d.ballot,region].join('-').replace(/[\\/:*?"<>|]/g,'_');
  const sheet=overviewExport(body,stem+'-选举数据');
  sheet('选举概况',['年份','票种','范围','选举人数','投票人数','有效票','无效票','投票率（%）','有效率（%）','说明'],[[c.year,d.ballot,region,q.registered_voters,q.ballots_cast,q.valid_votes,q.invalid_votes,ovRatio(q.ballots_cast,q.registered_voters),ovRatio(q.valid_votes,q.ballots_cast),msg]]);
  const phead=['政党','得票数','得票率（%）'],prows=q.parties.map(p=>[p.party,p.votes,p.share?.toFixed(2)]);
  const pbox=el('section',undefined,'observation-card');pbox.append(el('h3','政党得票（已收录范围）'));for(const p of q.parties){const line=el('div');line.style.cssText='display:grid;grid-template-columns:minmax(80px,1fr) minmax(50px,3fr) auto;gap:8px;align-items:center;margin:7px 0';const bar=el('div');bar.style.cssText='height:12px;border-radius:4px;background:'+color(p.party)+';width:'+Math.max(0,p.share||0)+'%';const track=el('div');track.style.background='#eef1ef';track.append(bar);line.append(el('span',p.party),track,el('span',pct(p.share)));pbox.append(line)}body.append(pbox);table(body,phead,prows,null,null,40);sheet('政党统计',phead,prows);
  const ch=['县市','乡镇市区','村里','单元类型','号次','候选人／政党','政党','得票数','得票率（%）',...(d.ballot==='party'?[]:['原选区当选'])],cr=results.flatMap(x=>x.rows.map(r=>[x.unit.county,x.unit.town,x.unit.name,x.unit.unitType,r.number,r.name,r.party,r.votes,r.share?.toFixed(2),...(d.ballot==='party'?[]:[r.officialElected===true?'是':r.officialElected===false?'否':null])]));body.append(el('h3','原始单元得票'));table(body,ch,cr,null,null,60);sheet('候选人结果',ch,cr);
  const dh=['县市','乡镇市区','原始统计单元','单元类型','选举人数','投票人数','有效票','无效票','投票率（%）','有效率（%）'],dr=results.map(x=>{const u=x.unit,p=u.statistics;return[u.county,u.town,u.name,u.unitType,p.registered_voters,p.ballots_cast,p.valid_votes,p.invalid_votes,x.turnout?.toFixed(2),x.validRate?.toFixed(2)]});body.append(el('h3','地区明细'));table(body,dh,dr,null,null,60);sheet('地区明细',dh,dr);
 }catch(e){if(alive())body.replaceChildren(el('p','村里资料读取失败：'+e.message))}
}


let byOverviewChoice={office:'',year:'',county:'',contest:'',town:''},overviewNature='regular';
async function byOverview(c,filters,redraw){
 const run=token,body=el('div');host.append(body);body.append(el('p','正在读取补选资料…'));
 const alive=()=>run===token&&tab==='overview'&&body.isConnected;
 try{
  const data=await root.HistoryLoader.loadByElectionData();if(!alive())return;
  const B=root.HistoryByElectionCore,st=byOverviewChoice;
  if(st.office!==c.office){Object.assign(st,{office:c.office,year:'',county:'',contest:'',town:''})}
  const years=B.years(data,c.office).map(String);if(!years.includes(st.year))st.year=years[0]||'';
  control(filters,'补选年份',years.map(y=>[y,y]),st.year,v=>{st.year=v;st.county=st.contest=st.town='';redraw()});
  let batch=B.contestsFor(data,c.office,st.year);
  const counties=[...new Set(batch.map(x=>x.county))];
  control(filters,'县市',[['','所有县市'],...counties.map(x=>[x,n(x)])],st.county,v=>{st.county=v;st.contest=st.town='';redraw()});
  if(st.county)batch=batch.filter(x=>x.county===st.county);
  control(filters,'补选场次',[['','所有场次'],...batch.map(x=>[x.id,x.date+' · '+n(x.county)+' · '+n(x.district)])],st.contest,v=>{st.contest=v;st.town='';redraw()});
  if(st.contest)batch=batch.filter(x=>x.id===st.contest);
  const towns=batch.length===1?(batch[0].town_results||batch[0].partial_town_results||[]):[];
  if(towns.length)control(filters,'乡镇市区',[['','全部选区'],...towns.map(x=>[x.name,n(x.name)])],st.town,v=>{st.town=v;redraw()});
  const town=towns.find(x=>x.name===st.town)||null;
  if(!batch.length){body.replaceChildren(el('p','暂无已收录补选场次，不能认定为未举行。'));return}
  const {overview:o,complete}=B.overviewData(batch,town),region=[st.county,st.contest&&n(batch[0].district),town&&n(town.name)].filter(Boolean).join(' · ')||'所有已收录场次';
  const note='补选按实际场次累计，不按人去重；目录可能尚不完整。'+(town?'乡镇不单独产生当选席次。':'')+(!complete?'部分场次候选人票表待补。':'');
  body.replaceChildren(el('h3',st.year+'年补选 · '+region),el('p',note,'data-help'));
  const cards=el('div',undefined,'history-overview-cards');for(const m of root.HistoryWorkspace.overviewCards(o)){const box=el('div',undefined,'observation-card');box.append(el('span',m.label),el('h3',m.value),el('small',m.detail||''));cards.append(box)}body.append(cards);
  const charts=el('div',undefined,'history-overview-charts');root.HistoryWorkspace.renderSharedOverviewCharts(charts,o,c);body.append(charts);
  const stem=[st.year,c.office,'补选',region].join('-').replace(/[\\/:*?"<>|]/g,'_');
  const sheet=overviewExport(body,stem+'-选举数据');
  const statsHead=['选举人数','投票人数','有效票','无效票','投票率（%）','有效率（%）','候选人数','当选人数','当选率（%）','说明'];
  const stats=g=>[g.registeredVoters,g.ballotsCast,g.validVotes,g.invalidVotes,g.partial?.turnout?null:g.turnout,g.partial?.validRate?null:ovRatio(g.validVotes,g.ballotsCast),town?null:g.candidateCount,town?null:g.electedCount,town?null:C.overviewElectionRate(g),[note,...Object.values(g.partial||{})].join('；')];
  sheet('选举概况',['年份','范围',...statsHead],[[st.year,region,...stats(o)]]);
  const head=['日期','县市','选区','乡镇市区','号次','候选人','政党','得票数','得票率（%）','原选区当选','资料状态'],rows=[],parties=new Map();
  for(const contest of batch){
   const cr=town?B.candidateRows({...contest,candidates:town.candidates,turnout:town.turnout}):B.candidateRows(contest);
   for(const r of cr||(town?[]:contest.partial_candidate_returns?.rows)||[]){const p=root.HistoryCore.partyIdentity(root.HistoryCore.historicalParty(r.party,n));rows.push([contest.date,n(contest.county),n(contest.district),town?n(town.name):'',r.number,r.name,p,r.votes,r.share?.toFixed(2),r.elected===true?'是':r.elected===false?'否':null,cr?'已收录票表':'部分收录']);if(!parties.has(p))parties.set(p,{party:p,votes:0,count:0,seats:0});const x=parties.get(p);if(ovCount(r.votes))x.votes+=r.votes;x.count++;if(r.elected===true)x.seats++}
  }
  if(rows.length){body.append(el('h3','候选人结果'));table(body,head.slice(0,-1),rows.map(r=>r.slice(0,-1)),null,null,60);sheet('候选人结果',head,rows)}
  const phead=['政党','得票数','得票率（%）','提名／参选人数','当选人数'],list=[...parties.values()].sort((a,b)=>b.votes-a.votes),verified=complete&&!o.partial?.validVotes&&ovCount(o.validVotes)&&list.reduce((a,x)=>a+x.votes,0)===o.validVotes;
  const prows=list.map(p=>[p.party,verified?p.votes:null,verified?ovRatio(p.votes,o.validVotes)?.toFixed(2):null,complete&&!town?p.count:null,complete&&!town?p.seats:null]);
  if(prows.length){body.append(el('h3','政党统计'));const card=el('div',undefined,'observation-card');for(const p of list){if(!verified)break;const line=el('div');line.style.cssText='display:grid;grid-template-columns:minmax(80px,1fr) minmax(50px,3fr) auto;gap:8px;align-items:center;margin:7px 0';const track=el('div');track.style.background='#eef1ef';const bar=el('div');bar.style.cssText='height:12px;background:'+color(p.party)+';width:'+Math.max(0,ovRatio(p.votes,o.validVotes)||0)+'%';track.append(bar);line.append(el('span',p.party),track,el('span',pct(ovRatio(p.votes,o.validVotes))));card.append(line)}body.append(card);table(body,phead,prows,null,null,40);sheet('政党统计',phead,prows)}
  const dh=['日期','县市','选区',...statsHead],dr=batch.map(x=>[x.date,n(x.county),n(x.district),...stats(B.overviewData([x],town).overview)]);body.append(el('h3','场次明细'));table(body,dh,dr,null,null,60);sheet('地区明细',dh,dr);
 }catch(e){if(alive())body.replaceChildren(el('p','补选资料读取失败：'+e.message))}
}

function stationArchiveDownload(parent,c,st,ballot){
 const yilan=Number(c.year)===2026&&['mayor','township'].includes(c.office)&&st.scope==='county'&&n(st.county)==='宜兰县';
 if(!yilan&&(![2014,2026].includes(Number(c.year))||!['mayor','council','township'].includes(c.office)||(Number(c.year)===2014&&c.office==='township')||!['all','county'].includes(st.scope)||(st.scope==='county'&&n(st.county)!=='花莲县')))return;
 const countyLabel=yilan?'宜兰县':'花莲县',countyCode=yilan?'10002':'10015',slug=yilan?'yilan':'hualien';
 const wrap=el('div',undefined,'data-help'),b=el('button',countyLabel+'逐所档案（JSON）');b.type='button';wrap.append(b);parent.append(wrap);
 b.onclick=async()=>{
  b.disabled=true;const result=el('div');wrap.append(result);
  try{
   const m=await overviewJson(yilan?'assets/village-precincts/yilan-executive-intake.json?v=20261219':'assets/village-precincts/hualien-intake.json?v=20261215');
   if(m.schemaVersion!==1||m.countyCode!==countyCode||!Array.isArray(m.files))throw Error('档案索引不正确');
   const files=m.files.filter(f=>Number(f.year)===Number(c.year)&&f.office===c.office&&(ballot==='all'||ballot===f.ballot||c.office!=='council'));
   if(!files.length){result.textContent='该票种暂无已收录逐所档案。';return}
   result.append(el('p',yilan?(c.office==='township'?'宜兰县逐所档案：11场乡镇市长初次开票，大同乡暂未收录。逐所资料不等于村里得票。':'宜兰县县长逐所档案。逐所资料不等于村里得票。'):'仅花莲县逐所档案；并非村里边界或完整村里得票。2026年保留初次开票口径。'));
   const labels={regional:C.overviewBallotLabel(c.office,'regional',c.year)||'逐所票表',plains:C.overviewBallotLabel(c.office,'plains',c.year)||'逐所票表',mountain:C.overviewBallotLabel(c.office,'mountain',c.year)||'逐所票表'};
   for(const f of files){
    const expected='assets/village-precincts/'+f.year+'-'+f.office+'-'+f.ballot+'-'+slug+'.json';
    if(f.file!==expected||!Object.hasOwn(labels,f.ballot))throw Error('档案路径不正确');
    const line=el('div'),a=el('a',labels[f.ballot]+' · '+f.stationRows+'所 · '+(f.voteCells?f.voteCells+'票格':'仅投票统计'));
    a.href=f.file;a.download=f.file.split('/').pop();line.append(a);result.append(line)
   }
  }catch(e){result.textContent='逐所档案读取失败：'+e.message;b.disabled=false;b.onclick=()=>{result.remove();stationArchiveDownload(parent,c,st,ballot);wrap.remove()}}
 }
}
function singleOverviewView(s,c,filterHost=host){
 const W=root.HistoryWorkspace,Core=root.HistoryCore;
 host.append(el('h3','选举概况 · '+(root.HistoryCandidateArchive?.offices?.[c.office]||C.offices?.[c.office]||({'governor':'台湾省长','provincial-council':'台湾省议员','national-assembly':'“国大代表”'}[c.office])||c.office)+(overviewNature==='by-election'&&['mayor','council','township','legislative'].includes(c.office)?' · 补选':' · '+label(c.year,c.office))),el('p','按当届选区及实际投票统计。地方得票与法定当选结果分别显示；缺失不作零值。','data-help'));
 const filters=el('div',undefined,'observation-toolbar');filterHost.append(filters);const redraw=()=>render(true);
 if(['mayor','council','township','legislative'].includes(c.office)){control(filters,'选举性质',[['regular','定期选举'],['by-election','补选']],overviewNature,v=>{overviewNature=v;redraw()});if(overviewNature==='by-election'){byOverview(c,filters,redraw);return}}
 if(!s||Number(s.year)!==Number(c.year)||!s.elections?.some(e=>e.office===c.office)){host.append(el('p','正在载入选举资料，或当前届次未收录。'));return}
 const idx=Core.index(s),k=JSON.stringify([c.office,c.year,c.county,c.electorate]);
 if(overviewChoice.key!==k)overviewChoice={key:k,scope:c.county?'county':'all',county:c.county||'',area:''};
 const st=overviewChoice,ballot=c.electorate||'all',base={...c,electorate:ballot},choices=()=>W.overviewRegionChoices(idx,{...base,...st,towns:root.History2022View?.allTowns?.()||[]});
 const scopes=[['all','所有县市'],['county','县市'],['town','乡镇市区'],['village','村里']];
 if(c.office==='council'||c.office==='legislative'&&ballot==='regional'||c.office==='national-assembly'&&c.year===1996)scopes.push(['district','选举区']);
 control(filters,'统计范围',scopes,st.scope,v=>{st.scope=v;st.area='';if(v==='all')st.county='';redraw()});
 if(st.scope==='village'){villageOverview(s,c,st,filters,redraw);return}
 if(st.scope!=='all'){
  const counties=choices().counties||[];if(!counties.includes(st.county))st.county=counties[0]||'';
  control(filters,'县市',counties.map(x=>[x,x]),st.county,v=>{st.county=v;st.area='';redraw()});
  if(['town','district'].includes(st.scope)){
   const areas=choices().areas||[];if(!areas.some(a=>a.value===st.area))st.area=areas[0]?.value||'';
   control(filters,st.scope==='town'?'乡镇市区':'选举区',areas.map(a=>[a.value,a.label]),st.area,v=>{st.area=v;redraw()});
   if(!st.area){host.append(el('p','当前范围暂无可核实的分区资料。'));return}
  }
  if(!st.county){host.append(el('p','当前范围暂无可核实县市。'));return}
 }
 const selection={...base,scope:st.scope,county:st.county,area:st.area};
 const scoped=W.overviewRegionData(idx,selection);
 if(!scoped?.overview){host.append(el('p','该范围暂无可核实资料。'));return}
 const o=scoped.overview,r=scoped.result||{},region=[st.county,st.area&&choices().areas.find(a=>a.value===st.area)?.label].filter(Boolean).join(' · ')||'所有县市';
 const stem=[c.year,c.office,ballot,region].join('-').replace(/[\\/:*?"<>|]/g,'_');
 const courtScope=Number(c.year)===2026&&c.office==='township'&&(r.contests||[]).some(x=>x.contest_id==='township:10002:10002110'&&x.turnout_source?.kind==='court_recount_with_prior_cec_overview');
 const note=[courtScope?'大同乡乡级总计采用法院重计；村里和逐所资料保留初次开票。':'',s.elections.some(e=>e.office===c.office&&e.coverage==='partial')||s.completeness==='partial'?'当前档案存在缺口，仅代表已收录范围。':'',o.peopleNote,o.notHeld?'当届未举行选举。':'',...W.overviewMissingStats(o)].filter(Boolean).join('；');
 host.append(el('p',region+' · '+(stageLabel(s)||'历史选举资料'),'data-help'));
 if(note)host.append(el('p',note,'data-help'));
 const cards=el('div',undefined,'history-overview-cards');
 const cardRows=W.overviewCards(o);
 for(const m of cardRows){const box=el('div',undefined,'observation-card');box.append(el('span',m.label,'data-help'),el('h3',m.value),el('small',m.detail||''));cards.append(box)}host.append(cards);
 const chart=el('div',undefined,'history-overview-charts');W.renderSharedOverviewCharts(chart,o,selection);host.append(chart);
 const downloadBar=el('div',undefined,'observation-toolbar');host.append(downloadBar);
 const sheet=overviewExport(downloadBar,stem+'-选举数据');
 stationArchiveDownload(downloadBar,c,st,ballot);
 const fields=['选举人数','投票人数','有效票','无效票','投票率（%）','有效率（%）','候选人数','当选人数','当选率（%）','统计说明'];
 const metricRows=g=>[g.registeredVoters,g.ballotsCast,g.validVotes,g.invalidVotes,g.partial?.turnout?null:ovRatio(g.ballotsCast,g.registeredVoters),g.partial?.validRate||ovCount(g.invalidVotes)&&g.validVotes+g.invalidVotes!==g.ballotsCast?null:ovRatio(g.validVotes,g.ballotsCast),g.hidePeopleMetrics?null:g.candidateCount,g.hidePeopleMetrics||g.partial?.electedCount?null:g.electedCount,C.overviewElectionRate(g),note].map(x=>x??'');
 const separated=W.separateOverviewBallots(o);
 sheet('选举概况',['年份','选举类别','范围','票种',...fields],(separated?o.turnoutGroups:[o]).map(g=>[c.year,c.office,region,C.overviewBallotLabel(c.office,g.electorate||ballot,c.year),...metricRows(g)]));
 if(o.notHeld)return;
 const local=st.scope==='town'&&c.office!=='township'||scoped.geographicVoteOnly||o.hidePeopleMetrics;
 let rows=r.candidacies||[],contests=new Map((r.contests||[]).map(x=>[x.contest_id,x]));
 // Mayor/president overview keeps the legal roster; substitute only a verified local tally.
 if(st.scope==='town'&&['mayor','president'].includes(c.office)){
  const area=st.area,src=(s.rows||[]).filter(x=>x.type===c.office&&x.level==='town'&&n(x.county)===n(st.county)&&n(x.town)===n(area));
  rows=scoped.townVotesVerified?rows.map(x=>({...x,votes:src.find(y=>String(y.number)===String(x.ballot_number))?.votes??null})):rows.map(x=>({...x,votes:null}));
 }
 if(c.office==='governor'&&st.scope!=='all'){
  const level=st.scope==='town'?'town':'county',src=(s.rows||[]).filter(x=>x.level===level&&n(x.county)===n(st.county)&&(level!=='town'||n(x.town)===n(st.area)||st.area==='中区、西区（合并）'&&['中区','西区'].includes(n(x.town))));
  const tally=new Map();for(const x of src){const id=String(x.number);tally.set(id,(tally.get(id)||0)+x.votes)}
  const verified=src.length>0&&src.every(x=>ovCount(x.votes))&&src.reduce((a,x)=>a+x.votes,0)===o.validVotes&&rows.every(x=>tally.has(String(x.ballot_number)));
  rows=rows.map(x=>({...x,votes:verified?tally.get(String(x.ballot_number)):null}));
 }
 const partyOnly=c.office==='legislative'&&ballot==='party'||c.office==='national-assembly'&&c.year===2005;
 const safeParty=x=>Core.partyIdentity(Core.historicalParty(x,n));
 const multi=['council','provincial-council','national-assembly'].includes(c.office)||c.office==='legislative'||(r.contests||[]).some(x=>x.seats>1);
 const p=new Map(),seen=new Set();
 let allVotes=rows.length>0&&rows.every(x=>ovCount(x.votes)),allFlags=rows.length>0&&rows.every(x=>typeof x.elected_official==='boolean');
 const denom=o.partial?.validVotes?null:o.validVotes;
 const voteComplete=!o.notHeld&&allVotes&&ovCount(denom)&&rows.reduce((a,x)=>a+x.votes,0)===denom;
 const partial=s.elections.some(e=>e.office===c.office&&e.coverage==='partial')||s.completeness==='partial'||!!o.partial?.electedCount;
 const legalCounts=!local&&!partyOnly&&c.office!=='president'&&!partial&&rows.every(x=>safeParty(x.party_name)!=='政党资料缺失')&&!(c.office==='legislative'&&st.scope==='district'&&ballot!=='regional');
 for(const x of rows){
  const name=safeParty(x.party_name),id=x.original_candidacy_id||x.candidacy_id||[x.contest_id,x.ballot_number,x.candidate_name].join('|');
  if(!p.has(name))p.set(name,{party:name,votes:0,candidates:0,seats:0});
  const a=p.get(name);if(ovCount(x.votes))a.votes+=x.votes;if(!seen.has(id)){seen.add(id);a.candidates++;if(x.elected_official===true)a.seats++}
 }
 let parties=[...p.values()].map(x=>({...x,votes:voteComplete?x.votes:null,voteShare:voteComplete?ovRatio(x.votes,denom):null,candidates:legalCounts?x.candidates:null,seats:legalCounts&&allFlags&&o.seatCoverage?.complete!==false?x.seats:null}));
 if(partyOnly&&c.office==='legislative'&&st.scope==='all'){const m=C.listModel(root.HistoryLegislativeParty.build(s.year,s));parties=m.parties.map(x=>({...x,candidates:x.candidates??null}));if(m.reason)host.append(el('p',m.reason,'data-help'))}
 if(separated){parties=[];host.append(el('p','不同票种的得票不可合并，请选择单一票种查看政党得票。','data-help'))}
 const chartBars=(title,items,metric,format)=>{
  const valid=items.filter(x=>Number.isFinite(x[metric]));if(!valid.length)return;
  const box=el('section',undefined,'observation-card');box.append(el('h3',title));
  const max=Math.max(1,...valid.map(x=>x[metric]));
  for(const x of valid.slice(0,30)){const line=el('div');line.style.cssText='display:grid;grid-template-columns:minmax(90px,1fr) minmax(70px,3fr) auto;gap:8px;align-items:center;margin:7px 0';const track=el('div');track.style.cssText='background:#eef1ef;border-radius:4px;height:12px;overflow:hidden';const bar=el('div');bar.style.cssText='height:100%;border-radius:4px';bar.style.width=(x[metric]/max*100)+'%';bar.style.background=color(x.party);track.append(bar);line.append(el('span',x.name||x.party),track,el('span',format(x[metric])));box.append(line)}
  if(valid.length>30)box.append(el('p','图示前30条，完整记录见下方表格及 Excel。','data-help'));host.append(box);
 };
 const sorted=parties.sort((a,b)=>(b.votes??-1)-(a.votes??-1)||(b.seats??-1)-(a.seats??-1));
 if(sorted.length){host.append(el('h3','政党统计'));chartBars('政党得票数',sorted,'votes',num);chartBars('政党得票率',sorted,'voteShare',pct);if(multi){chartBars('政党提名／参选人数',sorted,'candidates',num);chartBars('政党实际当选人数',sorted,'seats',num)}
  const ph=['政党','得票数','得票率（%）','提名／参选人数','当选人数','席次率（%）','提名当选率（%）'],seatTotal=sorted.every(x=>ovCount(x.seats))?sorted.reduce((a,x)=>a+x.seats,0):null;
  const pr=sorted.map(x=>[x.party,x.votes,x.voteShare?.toFixed(2),x.candidates,x.seats,ovRatio(x.seats,seatTotal)?.toFixed(2),ovRatio(x.seats,x.candidates)?.toFixed(2)]);
  table(host,ph,pr,null,null,40);sheet('政党统计',ph,pr);
 }
 if(!partyOnly&&rows.length){host.append(el('h3','候选人结果'));const head=['县市','法定选区／统计单元','号次','候选人','政党','得票数','得票率（%）',local?'原选区当选':'当选'];
  const ordered=[...rows].sort((a,b)=>Core.compareResultRows(contests.get(a.contest_id)||{},contests.get(b.contest_id)||{},c.office)||(b.votes??-1)-(a.votes??-1));
  const cand=ordered.map(x=>{const d=contests.get(x.contest_id)||{},total=(st.scope==='town'&&['mayor','president'].includes(c.office)||c.office==='governor'&&st.scope!=='all')?denom:d.valid_votes;return [c.office==='governor'&&st.scope!=='all'?st.county:d.county_name||st.county,c.office==='governor'&&st.scope!=='all'?st.area||st.county:d.district_name||'',x.ballot_number,x.candidate_name,safeParty(x.party_name),x.votes,ovRatio(x.votes,total)?.toFixed(2),x.elected_official===true?'是':x.elected_official===false?'否':null]});
  const visual=ordered.map(x=>({name:x.candidate_name,party:safeParty(x.party_name),votes:x.votes,share:ovRatio(x.votes,(st.scope==='town'&&['mayor','president'].includes(c.office)||c.office==='governor'&&st.scope!=='all')?denom:contests.get(x.contest_id)?.valid_votes)})).sort((a,b)=>(b.votes??-1)-(a.votes??-1));
  chartBars('候选人得票数',visual,'votes',num);if((r.contests||[]).length===1)chartBars('候选人得票率',visual,'share',pct);
  table(host,head,cand,null,null,60);sheet('候选人结果',head,cand);
 }
 const detail=(r.contests||[]).filter(x=>!local||scoped.geographicVoteOnly).map(x=>[x.county_name,x.district_name,C.overviewBallotLabel(c.office,x.electorate,c.year),x.registered_voters,x.ballots_cast,x.valid_votes,x.invalid_votes,ovRatio(x.ballots_cast,x.registered_voters)?.toFixed(2),ovRatio(x.valid_votes,x.ballots_cast)?.toFixed(2)]);
 if(detail.length){const h=['县市','选区／统计单元','票种','选举人数','投票人数','有效票','无效票','投票率（%）','有效率（%）'];host.append(el('h3','地区／选区明细'));table(host,h,detail,null,null,60);sheet('地区明细',h,detail)}
}


/* Multi-cycle county overview. Reuses the same verified workspace results as
 * the single-period drill-down; the map controls remain single-valued. */
let crossMode='cross',crossState={key:'',years:[],counties:[]};
const crossFields=['选举人数','投票人数','有效票','无效票','投票率（%）','有效率（%）','候选人数','当选人数','当选率（%）'];
const crossMeta=['届次','选举类别','选举性质','票种','统计范围','选举范围','实际选举日期','资料状态'];
const crossMetrics=m=>[m.registeredVoters,m.ballotsCast,m.validVotes,m.invalidVotes,m.turnout?.toFixed(2),m.validRate?.toFixed(2),m.candidateCount,m.electedCount,C.overviewElectionRate(m)?.toFixed(2)];
function crossDates(s,contests){
 const ids=new Set(contests.map(x=>x.election_id));
 return [...new Set([...contests,...(s.elections||[]).filter(e=>ids.has(e.election_id))].map(x=>x.election_date||x.date||x.polling_date||'').filter(Boolean))].sort().join('；');
}
function crossChecks(parent,title,options,selected,changed){
 const box=el('details');box.open=true;box.style.cssText='margin:10px 0;border:1px solid #dce5df;border-radius:8px;padding:8px';
 const summary=el('summary',title+'（'+selected.length+'/'+options.length+'）');box.append(summary);
 const actions=el('div',undefined,'observation-toolbar');
 actions.append(button('全选',()=>changed(options.map(x=>x[0]))),button('清空',()=>changed([])));box.append(actions);
 const grid=el('div');grid.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px 8px;max-height:230px;overflow:auto';
 for(const [value,name] of options){const l=el('label',undefined,'check'),i=el('input');i.type='checkbox';i.checked=selected.includes(value);i.setAttribute('aria-label',title+' '+name);i.onchange=()=>changed(i.checked?[...selected,value]:selected.filter(x=>x!==value));l.append(i,document.createTextNode(' '+name));grid.append(l)}box.append(grid);parent.append(box);
}
function crossSidebar(){
 let node=$('observationCrossFilters');if(node)return node;
 node=el('div');node.id='observationCrossFilters';$('historyCounty')?.after(node);
 const style=el('style');style.textContent='body.analysis-mode[data-observation-tab="overview"] #historyControls:has([data-spectrum-mode="detail"]) #historyElectorateBox{display:none!important}#observationCrossFilters{display:none}body.analysis-mode[data-observation-tab="overview"] #historyNatureBox{display:none!important}body.analysis-mode[data-observation-tab="overview"][data-overview-mode="single"] #historyCounty,body.analysis-mode[data-observation-tab="overview"][data-overview-mode="single"] label[for="historyCounty"],body.analysis-mode[data-observation-tab="overview"][data-overview-mode="single"] #historyScopeHeading,body.analysis-mode[data-observation-tab="overview"][data-overview-mode="single"] #historyFocusBox,body.analysis-mode[data-observation-tab="overview"][data-overview-mode="single"] #historyTownFocusBox{display:none!important}body.analysis-mode[data-observation-tab="overview"] #observationCrossFilters{display:block}body.analysis-mode[data-observation-tab="overview"][data-overview-mode="cross"] #historyYear,body.analysis-mode[data-observation-tab="overview"][data-overview-mode="cross"] label[for="historyYear"],body.analysis-mode[data-observation-tab="overview"][data-overview-mode="cross"] #historyCounty,body.analysis-mode[data-observation-tab="overview"][data-overview-mode="cross"] label[for="historyCounty"],body.analysis-mode[data-observation-tab="overview"][data-overview-mode="cross"] #historyScopeHeading,body.analysis-mode[data-observation-tab="overview"][data-overview-mode="cross"] #historyFocusBox,body.analysis-mode[data-observation-tab="overview"][data-overview-mode="cross"] #historyTownFocusBox,body.analysis-mode[data-observation-tab="overview"][data-overview-mode="cross"] #historyResetFilters{display:none!important}';document.head.append(style);return node;
}
function crossPart(s,c,idx,county,ballot){
 const W=root.HistoryWorkspace,Core=root.HistoryCore,selection={...c,year:s.year,county:county||'',scope:county?'county':'all',area:'',electorate:ballot};
 const q=W.overviewRegionData(idx,selection),o=q?.overview;
 if(county&&c.office==='council'&&!o&&Core.councilCategoryStatus({snapshot:s,county,electorate:ballot,normalize:x=>{const k=C.overviewCountyKey(n(x));return k==='金门'?'金门县':k==='马祖'?'连江县':k}})==='not-held')return {m:{},note:'当届未举行该票种选举',dates:'',county,rows:[],parties:[],notHeld:true};
 if(!o)return null;
 const r=q.result||{},contests=r.contests||[],partial=s.completeness==='partial'||s.elections?.some(e=>e.office===c.office&&e.coverage==='partial');
 const m={...o,registeredVoters:o.partial?.registeredVoters?null:o.registeredVoters,ballotsCast:o.partial?.ballotsCast?null:o.ballotsCast,validVotes:o.partial?.validVotes?null:o.validVotes,invalidVotes:o.partial?.invalidVotes?null:o.invalidVotes,
 turnout:o.partial?.turnout||o.partial?.registeredVoters||o.partial?.ballotsCast?null:ovRatio(o.ballotsCast,o.registeredVoters),
 validRate:o.partial?.validRate||o.partial?.validVotes||o.partial?.ballotsCast||o.partial?.invalidVotes||!ovCount(o.invalidVotes)||o.validVotes+o.invalidVotes!==o.ballotsCast?null:ovRatio(o.validVotes,o.ballotsCast),
 candidateCount:o.hidePeopleMetrics||partial||o.partial?.candidateCount?null:o.candidateCount,electedCount:o.hidePeopleMetrics||partial||o.partial?.electedCount||o.seatCoverage?.complete===false?null:o.electedCount};
 const note=[o.notHeld?'未举行':null,partial?'当届档案部分收录':null,o.peopleNote,...W.overviewMissingStats(o),c.office==='legislative'&&ballot==='party'&&s.year<2008?'旧制席次计算票，非独立政党票':null].filter(Boolean).join('；')||'已收录资料';
 const dates=crossDates(s,contests),partyOnly=c.office==='legislative'&&ballot==='party'||c.office==='national-assembly'&&s.year===2005;
 const byId=new Map(contests.map(x=>[x.contest_id,x])),raw=r.candidacies||[],local=q.geographicVoteOnly||o.hidePeopleMetrics;
 let rows=raw.map(x=>{const d=byId.get(x.contest_id)||{};return [n(d.county_name||county),n(d.district_name),x.ballot_number,x.candidate_name,Core.partyIdentity(Core.historicalParty(x.party_name,n)),x.votes,ovRatio(x.votes,d.valid_votes)?.toFixed(2),partyOnly?null:x.elected_official===true?'是':x.elected_official===false?'否':null]});
 // Local governor results may retain the province-wide roster. Never export it
 // as a county tally; only the official geographic rows may supply local votes.
 if(county&&c.office==='governor'){const src=(s.rows||[]).filter(x=>x.level==='county'&&n(x.county)===n(county));rows=rows.map(x=>{const a=src.find(y=>String(y.number)===String(x[2]));return [county,county,x[2],x[3],x[4],a?.votes??null,ovRatio(a?.votes,m.validVotes)?.toFixed(2),x[7]]});}
 const p=new Map(),seen=new Set();
 for(let i=0;i<rows.length;i++){const x=rows[i],a=p.get(x[4])||{party:x[4],votes:0,candidates:0,seats:0,complete:true};p.set(x[4],a);if(ovCount(x[5]))a.votes+=x[5];else a.complete=false;const z=raw[i],id=z?.original_candidacy_id||z?.candidacy_id||[x[0],x[1],x[2],x[3]].join('|');if(!seen.has(id)){seen.add(id);a.candidates++;if(x[7]==='是')a.seats++}}
 let parties=[...p.values()];
 const votesComplete=ovCount(m.validVotes)&&parties.length>0&&parties.every(x=>x.complete)&&parties.reduce((a,x)=>a+x.votes,0)===m.validVotes;
 const countsComplete=!local&&!partyOnly&&c.office!=='president'&&ovCount(m.candidateCount)&&parties.reduce((a,x)=>a+x.candidates,0)===m.candidateCount&&parties.every(x=>x.party!=='政党资料缺失');
 const seatsComplete=countsComplete&&ovCount(m.electedCount)&&raw.every(x=>typeof x.elected_official==='boolean')&&parties.reduce((a,x)=>a+x.seats,0)===m.electedCount;
 parties=parties.map(x=>({...x,votes:votesComplete?x.votes:null,candidates:countsComplete?x.candidates:null,seats:seatsComplete?x.seats:null}));
 if(partyOnly&&c.office==='legislative'&&!county){const model=C.listModel(root.HistoryLegislativeParty.build(s.year,s));parties=model.parties.map(x=>({...x,candidates:x.candidates??null}));}
 const rowDates=raw.map(x=>crossDates(s,[byId.get(x.contest_id)||{}]));return {m,note,dates,county:county||'全区',rows:partyOnly?[]:rows,rowDates,parties,notHeld:!!o.notHeld};
}
function crossBallots(s,c,idx){
 const ballot=c.electorate||'all';
 if(c.office==='national-assembly')return s.year===2005?['party']:['regional'];
 if(c.office==='legislative')return ballot==='all'?['regional','party','plains','mountain']:ballot==='minority'?['plains','mountain']:[ballot];
 if(c.office==='council'||c.office==='township'||c.office==='provincial-council'||c.office==='national-assembly'){
  const result=root.HistoryWorkspace.overviewRegionData(idx,{...c,year:s.year,scope:'all',county:'',area:'',electorate:ballot});
  // Township heads' county results are already distinct legal contests;
  // retain the actual ballot group labels where the workspace exposes them.
  const groups=result?.overview?.turnoutGroups||[];
  if(c.office==='council'&&groups.length)return [...new Set(groups.map(g=>g.electorate))];
 }
 return [ballot];
}
function crossPartyRows(parts,total,meta){
 const names=[...new Set(parts.flatMap(x=>x?.parties?.map(p=>p.party)||[]))];
 return names.map(name=>{
  const field=k=>C.overviewStrictSum(parts.map(p=>{if(!p||!p.parties.length||p.parties.some(x=>!ovCount(x[k])))return null;return p.parties.find(x=>x.party===name)?.[k]??0}));
  const votes=field('votes'),candidates=field('candidates'),seats=field('seats');
  return [...meta,name,votes,ovRatio(votes,total.validVotes)?.toFixed(2),candidates,seats,ovRatio(seats,total.electedCount)?.toFixed(2),ovRatio(seats,candidates)?.toFixed(2)];
 });
}
async function crossOverview(s,c,side){
 const run=token,body=el('section');host.append(body);const alive=()=>run===token&&tab==='overview'&&body.isConnected;
 const catalog=root.HistoryElectionCatalog,availableYears=[...years(c.office)].sort((a,b)=>b-a),special=['governor','provincial-council','national-assembly'].includes(c.office);
 if(special&&(!s||Number(s.year)!==Number(c.year)||!s.elections?.some(e=>e.office===c.office))){body.append(el('p','正在载入当届资料…'));return}
 let counties=special&&s?root.HistoryWorkspace.overviewRegionChoices(root.HistoryCore.index(s),{...c,scope:'county'}).counties||[]:C.overviewCounties;
 counties=[...new Set(counties.map(x=>C.overviewCountyKey(n(x))))];
 const key=c.office+'|'+overviewNature;
 if(crossState.key!==key){crossState={key,years:[Number(c.year)],counties:c.county?[C.overviewCountyKey(n(c.county))]:[...counties]};if(c.county&&!counties.includes(C.overviewCountyKey(n(c.county)))){const mapped=counties.find(x=>C.overviewHistoricalCounties(x,Number(c.year)).includes(C.overviewCountyKey(n(c.county))));crossState.counties=mapped?[mapped]:[...counties]}}
 if(overviewNature==='by-election'){
  try{const data=await root.HistoryLoader.loadByElectionData();if(!alive())return;const B=root.HistoryByElectionCore,ys=B.years(data,c.office).map(Number).sort((a,b)=>b-a);if(!crossState.years.some(y=>ys.includes(y))&&crossState.years.length===1&&crossState.years[0]===Number(c.year)&&!crossState.byInitialized){crossState.years=ys.slice(0,1)}crossState.byInitialized=true;crossChecks(side,'选举年份',ys.map(y=>[y,String(y)]),crossState.years,v=>{crossState.years=v;render(true)});crossChecks(side,'县市',counties.map(x=>[x,x]),crossState.counties,v=>{crossState.counties=v;render(true)});const rows=[],details=[],cands=[],partyRows=[];
   if(!crossState.years.length||!crossState.counties.length){body.append(el('p','请在左侧勾选至少一个年份和县市。'));return}
   for(const y of ys.filter(y=>crossState.years.includes(y))){
    const batch=B.contestsFor(data,c.office,String(y)).filter(x=>!['council','legislative'].includes(c.office)||!c.electorate||c.electorate==='all'||c.electorate===x.electorate||c.electorate==='minority'&&['plains','mountain','indigenous'].includes(x.electorate)).filter(x=>crossState.counties.some(k=>C.overviewHistoricalCounties(k,y,x.date).includes(C.overviewCountyKey(n(x.county)))));
    const groups=new Map();for(const x of batch){const ballot=x.electorate||'未标注票种';if(!groups.has(ballot))groups.set(ballot,[]);groups.get(ballot).push(x)}
    if(!batch.length)rows.push([String(y),catalog.offices[c.office],'补选','',crossState.counties.join('、'),'','','暂无已收录场次（不代表未举行）',...crossFields.map(()=>null)]);
    for(const [ballot,contests] of groups){
     const {overview:o,complete}=B.overviewData(contests,null),m={...o,turnout:o.partial?.turnout?null:o.turnout,validRate:o.partial?.validRate||!ovCount(o.invalidVotes)||o.validVotes+o.invalidVotes!==o.ballotsCast?null:ovRatio(o.validVotes,o.ballotsCast),candidateCount:complete?o.candidateCount:null,electedCount:complete?o.electedCount:null};
     const note=['仅已收录补选场次；目录可能不完整',complete?'':'部分候选人票表待补',...Object.values(o.partial||{})].filter(Boolean).join('；'),meta=[String(y),catalog.offices[c.office],'补选',ballot,crossState.counties.join('、'),[...new Set(contests.map(x=>n(x.county)))].join('、'),[...new Set(contests.map(x=>x.date))].sort().join('；'),note];rows.push([...meta,...crossMetrics(m)]);
     const ps=new Map();for(const x of contests){const z=B.overviewData([x],null),v=z.overview,dmeta=[...meta.slice(0,5),n(x.county),x.date,note];details.push([...dmeta,n(x.district),...crossMetrics({...v,validRate:v.partial?.validRate||!ovCount(v.invalidVotes)||v.validVotes+v.invalidVotes!==v.ballotsCast?null:ovRatio(v.validVotes,v.ballotsCast),candidateCount:z.complete?v.candidateCount:null,electedCount:z.complete?v.electedCount:null})]);for(const a of B.candidateRows(x)||x.partial_candidate_returns?.rows||[]){const p=root.HistoryCore.partyIdentity(root.HistoryCore.historicalParty(a.party,n));cands.push([...dmeta,n(x.county),n(x.district),a.number,a.name,p,a.votes,a.share?.toFixed(2),a.elected===true?'是':a.elected===false?'否':null]);const t=ps.get(p)||{party:p,votes:0,candidates:0,seats:0};ps.set(p,t);t.votes+=ovCount(a.votes)?a.votes:0;t.candidates++;if(a.elected===true)t.seats++}}
     const parties=[...ps.values()],voteOK=complete&&!o.partial?.validVotes&&parties.reduce((a,x)=>a+x.votes,0)===o.validVotes;for(const p of parties)partyRows.push([...meta,p.party,voteOK?p.votes:null,voteOK?ovRatio(p.votes,o.validVotes)?.toFixed(2):null,complete?p.candidates:null,complete?p.seats:null,complete?ovRatio(p.seats,m.electedCount)?.toFixed(2):null,complete?ovRatio(p.seats,p.candidates)?.toFixed(2):null]);
    }
   }if(alive())crossRender(body,rows,details,cands,partyRows,c.office);return;
  }catch(e){if(alive())body.replaceChildren(el('p','补选资料读取失败：'+e.message));return}
 }
 crossChecks(side,'选举年份',availableYears.map(y=>[y,label(y,c.office)]),crossState.years,v=>{crossState.years=v;render(true)});
 crossChecks(side,'县市',counties.map(x=>[x,x]),crossState.counties,v=>{crossState.counties=v;render(true)});
 const selected=availableYears.filter(y=>crossState.years.includes(y)),chosen=counties.filter(x=>crossState.counties.includes(x)),all=chosen.length===counties.length&&chosen.length>0;
 if(!selected.length||!chosen.length){body.append(el('p','请在左侧勾选至少一个届次和县市。','data-help'));return}
 body.append(el('p','正在读取所选届次…','data-help'));
 const rows=[],details=[],cands=[],partyRows=[],scopeLabels=new Map();
 for(const y of selected){
  const region=all?'所有县市':chosen.join('、'),expected=[...new Set(chosen.flatMap(x=>special?[x]:C.overviewHistoricalCounties(x,y)))];
  try{
   let snap=s?.year===y&&s.elections?.some(e=>e.office===c.office)?s:null;
   if(!snap){if(c.office==='national-assembly')snap=y===1996?root.HistoryAssembly1996.workspaceSnapshot(await root.HistoryAssembly1996.load(),n):root.HistoryNationalAssembly.workspaceSnapshot(await root.HistoryNationalAssembly.load(y));else if(c.office==='governor')snap=await root.HistoryGovernor.load(y);else if(c.office==='provincial-council')snap=root.HistoryProvincialCouncil.workspaceSnapshot(await root.HistoryProvincialCouncil.load(y),n);else snap=await snapshot(c.office,y);}
   if(c.office==='legislative')await root.HistoryLegislativeTurnout?.load(y).catch(()=>null);if(!alive())return;
   const idx=root.HistoryCore.index(snap),actual=root.HistoryWorkspace.overviewRegionChoices(idx,{...c,year:y,scope:'county'}).counties||[],actualNames=new Map(actual.map(x=>[C.overviewCountyKey(n(x)),x]));
   for(const ballot of crossBallots(snap,c,idx)){
    const parts=expected.map(name=>({name,part:crossPart(snap,c,idx,actualNames.get(name)||name,ballot)}));
    const native=all?crossPart(snap,c,idx,'',ballot):null;
    const missing=parts.filter(x=>!x.part).map(x=>x.name),usable=parts.filter(x=>x.part&&!x.part.notHeld).map(x=>x.part);
    const metrics=native?native.m:C.overviewCombineMetrics(missing.length?[...usable.map(p=>p.m),{}]:usable.map(p=>p.m));
    const notHeld=parts.filter(x=>x.part?.notHeld).map(x=>x.name);
    const note=[...new Set([native?.note,...usable.map(p=>p.note),missing.length?'资料缺失或范围待核：'+missing.join('、'):'',notHeld.length?'当届未举行：'+notHeld.join('、'):'',expected.some(x=>!chosen.includes(x))?'按当届原县市统计；历史范围非现行边界':''].filter(Boolean))].join('；');
    const dates=[...new Set((native?[native]:usable).flatMap(p=>p.dates.split('；')).filter(Boolean))].sort().join('；');
    const meta=[label(y,c.office),catalog.offices[c.office],'定期选举',ballot,region,expected.join('、'),dates,note||'已收录资料'];
    if(!special&&!missing.length){
     const universe=[...new Set(C.overviewCounties.flatMap(x=>C.overviewHistoricalCounties(x,y)))],included=expected.filter(x=>!notHeld.includes(x));
     if(included.length&&included.every(x=>universe.includes(x)))scopeLabels.set(JSON.stringify(meta),C.overviewScopeLabel(included,universe));
    }
    rows.push([...meta,...crossMetrics(metrics)]);
    for(const {name,part} of parts){const m=part?.m||{},dm=[...meta.slice(0,5),name,part?.dates||'',part?.note||'资料缺失或范围待核实'];details.push([...dm,'县市合计',...crossMetrics(m)])}
    const resultParts=native?[native]:parts.map(x=>x.part).filter(p=>!p?.notHeld);
    for(const p of resultParts.filter(Boolean)){const cm=[...meta.slice(0,5),p.county,p.dates,p.note];for(const [i,x] of p.rows.entries())cands.push([...cm.slice(0,5),x[0]||p.county,p.rowDates?.[i]||p.dates,p.note,...x])}
    partyRows.push(...crossPartyRows(resultParts,metrics,meta));
   }
  }catch(e){if(!alive())return;rows.push([label(y,c.office),catalog.offices[c.office],'定期选举',c.electorate||'all',region,expected.join('、'),'','读取失败：'+e.message,...crossFields.map(()=>null)])}
 }
 if(alive())crossRender(body,rows,details,cands,partyRows,c.office,scopeLabels);
}
function crossRender(body,rows,details,cands,parties,office,scopeLabels=new Map()){
 body.replaceChildren();body.style.minWidth='0';body.append(el('h3','跨届选举统计'),el('p','当选率＝正式当选人数／候选人数。缺失或不适用的指标留空；原选举日期及核验说明保留在 Excel。','data-help'));
 if(!rows.length){body.append(el('p','没有选定数据。'));return}
 const showBallot=C.overviewRepresentativeOffice(office)||office==='township'&&new Set(rows.map(r=>r[3])).size>1;
 const ballotLabel=r=>showBallot?C.overviewBallotLabel(office,r[3],Number(String(r[0]).split('/').at(-1))):'';
 const ballotColor=r=>C.overviewBallotColor(office,r[3]);
 const rowLabel=r=>[r[0],ballotLabel(r)].filter(Boolean).join(' · ');
 const summaryHead=[...crossMeta,...crossFields],detailHead=[...crossMeta,'地区／选区',...crossFields],candidateHead=[...crossMeta,'县市','法定选区／统计单元','号次','候选人','政党','得票数','得票率（%）','原选区当选'],partyHead=[...crossMeta,'政党','得票数','得票率（%）','提名／参选人数','当选人数','席次率（%）','提名当选率（%）'];
 const actions=el('div',undefined,'observation-toolbar');body.append(actions);const stem=['选举数据',rows[0]?.[1],rows[0]?.[2],[...new Set(rows.map(r=>r[0]))].join('_')].filter(Boolean).join('-').replace(/[\\/:*?"<>|]/g,'_');const sheet=overviewExport(actions,stem);
 const exportRows=data=>data.map(r=>r.map((x,i)=>i===3?ballotLabel(r):x));
 sheet('选举概况',summaryHead,exportRows(rows));sheet('地区明细',detailHead,exportRows(details));sheet('候选人结果',candidateHead,exportRows(cands));sheet('政党统计',partyHead,exportRows(parties));
 const visible=[0,...(showBallot?[3]:[]),5,8,9,10,11,12,13,14,15,16];
 const display=(x,i)=>i===3?ballotLabel(x):i===5?(scopeLabels.get(JSON.stringify(x.slice(0,8)))||x[5]):[8,9,10,11,14,15].includes(i)&&ovCount(x[i])?num(x[i]):x[i];
 const decorate=(tr,i)=>{const scope=tr.cells[showBallot?2:1];if(scope){scope.style.whiteSpace='normal';scope.style.minWidth='72px';scope.style.maxWidth='200px';scope.style.overflowWrap='anywhere'}if(showBallot){const td=tr.cells[1];td.style.color=ballotColor(rows[i]);td.style.fontWeight='600';td.dataset.overviewBallot=rows[i][3]}};
 table(body,visible.map(i=>summaryHead[i]),rows.map(x=>visible.map(i=>display(x,i))),null,null,30,decorate);
 if(showBallot){const legend=el('div',undefined,'observation-legend');legend.style.cssText='display:flex;flex-wrap:wrap;gap:12px;margin:12px 0 4px';for(const r of new Map(rows.filter(r=>ballotLabel(r)).map(r=>[ballotLabel(r),r])).values()){const item=el('span',ballotLabel(r)),dot=el('i');dot.style.cssText='display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;background:'+ballotColor(r);item.prepend(dot);legend.append(item)}body.append(legend)}
 const grid=el('div');grid.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:12px;margin:12px 0;min-width:0;max-width:100%';
 const card=title=>{const c=el('section',undefined,'observation-card');c.style.cssText='min-width:0;max-width:100%;overflow:hidden';c.append(el('h3',title));return c};
 const barLine=(parent,label,val,color,maximum=100,suffix='%')=>{
  if(val===null||val===undefined||val===''||!Number.isFinite(Number(val))||Number(val)<0)return;
  const v=Number(val),line=el('div'),track=el('div'),bar=el('div');
  line.style.cssText='display:grid;grid-template-columns:minmax(0,1.2fr) minmax(35px,2fr) auto;gap:7px;align-items:center;margin:8px 0;font-variant-numeric:tabular-nums';
  track.style.cssText='background:#e9efeb;border-radius:4px;height:10px';bar.style.cssText='height:10px;border-radius:4px;background:'+color+';width:'+Math.min(100,v/maximum*100)+'%';
  const name=el('span',label);name.style.overflowWrap='anywhere';track.append(bar);track.setAttribute('aria-hidden','true');line.append(name,track,el('span',suffix==='%'?v.toFixed(2)+'%':num(v)));parent.append(line);
 };
 for(const [title,index] of [['各届投票率',12],['各届有效率',13],['各届当选率',16]]){
  const chart=card(title);for(const row of rows)barLine(chart,rowLabel(row),row[index],ballotColor(row));if(chart.children.length>1)grid.append(chart);
 }
 const valid=rows.filter(x=>ovCount(x[10])&&ovCount(x[11])&&ovCount(x[9])&&x[10]+x[11]===x[9]);
 if(valid.length){const chart=card('各届有效票与无效票');const max=Math.max(1,...valid.map(x=>x[9]));for(const row of valid){const title=el('strong',rowLabel(row));title.style.color=ballotColor(row);chart.append(title);barLine(chart,'有效票',row[10],ballotColor(row),max,'');barLine(chart,'无效票',row[11],'#a1a9a6',max,'')}grid.append(chart)}
 if(grid.children.length)body.append(grid);
 const groups=C.overviewPartyTrendGroups(rows,parties,office);
 if(groups.length){
  const chart=card('政党得票率与席次率趋势'),controls=el('div',undefined,'observation-toolbar'),out=el('div');
  chart.dataset.overviewPartyTrend='true';out.dataset.trendSeriesScope='overview-party-trends';out.style.cssText='display:grid;grid-template-columns:minmax(0,1fr);gap:12px;min-width:0';
  chart.append(el('p','政党颜色保持一致；缺失、未参选或不适用指标不填零。'+(office==='legislative'?'旧制席次计算票与独立政党票分别绘制。':'')+'','data-help'),controls,out);body.append(chart);
  let chosen=groups[0].key;
  const groupName=g=>showBallot?(g.label||'票种待核'):'全部所选届次';
  const readout=el('p','点击数据点查看对应年份及数值。','data-help');chart.append(readout);
  let engine=null;
  const draw=()=>{
   if(!engine||!chart.isConnected)return;out.replaceChildren();readout.textContent='点击数据点查看对应年份及数值。';
   const group=groups.find(g=>g.key===chosen);if(!group)return;
   const names=[...new Set(group.rows.flatMap(r=>[...Object.keys(r.vote),...Object.keys(r.seat)]))].filter(p=>group.rows.some(r=>Number.isFinite(r.vote[p])||Number.isFinite(r.seat[p])));
   const peak=(p,k)=>Math.max(-1,...group.rows.map(r=>r[k][p]).filter(Number.isFinite));
   names.sort((a,b)=>Math.max(peak(b,'vote'),peak(b,'seat'))-Math.max(peak(a,'vote'),peak(a,'seat'))||a.localeCompare(b,'zh-CN'));
   const hiddenSeries=new Set(names.filter(p=>peak(p,'seat')<=0&&peak(p,'vote')<5&&p!=='无党籍'));
   if(hiddenSeries.size===names.length&&names.length)hiddenSeries.delete(names[0]);
   const axisMax=Math.max(1,...group.rows.flatMap(r=>[...Object.values(r.vote),...Object.values(r.seat)]).filter(Number.isFinite));
   for(const [metric,title] of [['vote','政党得票率'],['seat','政党席次率']]){
    const list=names.filter(p=>group.rows.some(r=>Number.isFinite(r[metric][p]))),heading=[title,showBallot?groupName(group):''].filter(Boolean).join(' · ');
    if(!list.length){const empty=card(heading);empty.append(el('p','所选范围没有可核实的'+title+'；不分摊法定席次。','data-help'));out.append(empty);continue}
    const chartRows=group.rows.map(r=>({...r,complete:true}));
    const series=list.map(p=>({name:p,color:engine.color(p),get:r=>r[metric][p]??null}));
    const graph=engine.chart(chartRows,series,heading,{pct:true,axisMax,hiddenSeries,onPoint:(r,summary)=>{readout.textContent=summary}});
    const node=engine.card(heading,'',graph,heading,{prefix:'选举概况',office:rows[0][1]});node.style.minWidth='0';out.append(node);
   }
  };
  if(groups.length>1)control(controls,'票种',groups.map(g=>[g.key,groupName(g)]),chosen,v=>{chosen=v;draw()});
  out.append(el('p','正在载入趋势图…','data-help'));
  root.HistoryLoader.loadTrends().then(()=>{if(!chart.isConnected)return;engine=root.HistoryTrendCharts;if(!engine)throw Error('图表组件尚未载入');draw()}).catch(e=>{if(chart.isConnected)out.replaceChildren(el('p','趋势图载入失败：'+e.message,'data-help'))});
 }
 for(const [title,h,data] of [['县市／场次明细',detailHead,details],['政党统计',partyHead,parties],['候选人结果',candidateHead,cands]]){const d=el('details',undefined,'observation-card');d.style.minWidth='0';d.append(el('summary',title+'（'+data.length+'条）'));if(data.length){const cols=[0,...(showBallot?[3]:[]),5,6,...h.slice(8).map((_,i)=>i+8)];table(d,cols.map(i=>h[i]),data.map(x=>cols.map(i=>i===3?ballotLabel(x):i===5&&title==='政党统计'?(scopeLabels.get(JSON.stringify(x.slice(0,8)))||x[i]):x[i])),null,null,40)}else d.append(el('p','暂无可核实数据。','data-help'));body.append(d)}
}
const detailCache=root.HistoryQueryCache.createCache(4);
const detailState={office:'',year:0,ballot:'',county:'',town:'',unit:''};
const ballotNames={occupation:'职业团体',unknown:'类型待核',regional:'区域',party:'政党票',plains:'平地少数民族',mountain:'山地少数民族',indigenous:'少数民族（合设）'};
function detailMode(mode,seed={},notify=true){
 Object.assign(detailState,{office:'',year:0,ballot:'',county:'',town:'',unit:''},seed);
 crossMode=mode;
 if(tab==='overview')render(true);else choose('overview',notify);
}
function detailPicker(side,key,title,items,reset=[]){
 const a=detailState;
 if(!items.some(([id])=>id===a[key]))a[key]=items[0]?.[0]??'';
 const field=control(side,title,items,a[key],value=>{
  a[key]=items.find(([id])=>String(id)===value)[0];
  for(const k of reset)a[k]='';
  render(true);
 });
 field.dataset.spectrum=key;
}
function searchableResults(head,rows,stem,voteIndex,fields){
 const tools=el('div',undefined,'observation-toolbar'),body=el('div'),count=el('span',undefined,'data-help');
 body.style.minWidth='0';
 const query=inputControl(tools,'筛选明细','','地区、姓名或党别',draw);
 query.type='search';
 const order=control(tools,'显示顺序',[['original','原表顺序'],['desc','得票从高到低'],['asc','得票从低到高']],'original',draw);
 order.setAttribute('aria-label','显示顺序');
 const search=rows.map(row=>fields.map(k=>row[k]??'').join(' ').toLowerCase());
 count.setAttribute('role','status');tools.append(count);host.append(tools,body);
 function draw(){
  const q=cn(query.value).toLowerCase(),matched=rows.filter((_,i)=>!q||search[i].includes(q));
  if(order.value!=='original')matched.sort((a,b)=>{
   const x=a[voteIndex],y=b[voteIndex];
   if(!Number.isFinite(x)||!Number.isFinite(y))return Number.isFinite(y)-Number.isFinite(x);
   return order.value==='asc'?x-y:y-x;
  });
  body.replaceChildren();count.textContent=matched.length+' / '+rows.length+' 条 · 仅筛选明细及其导出';
  if(!matched.length){body.append(el('p','没有匹配的记录。','data-help'));return}
  table(body,head,matched,stem+(q?'-筛选':''),null,30);
 }
 draw();
}
async function detailOverview(c,side){
 const run=token,alive=()=>run===token&&tab==='overview',a=detailState;
 const cat=root.HistoryElectionCatalog,V=root.HistoryVillages,early=crossMode==='early';
 const title=el('h3',early?'早期选举':'村里得票'),status=el('p','正在载入…','data-help');
 host.append(title,status);
 try{
  const o=c.office;
  if(a.office!==o)Object.assign(a,{office:o,year:c.year,county:c.county||'',town:'',unit:'',ballot:c.electorate||''});
  const manifest=early?null:await V.getManifest();
  if(!alive())return;
  const datasets=manifest?.datasets.filter(d=>d.office===o&&(d.nature||'regular')==='regular'&&d.counties.length&&(d.year!==2026||root.HISTORY_2026_RESULTS_AVAILABLE===true))||[];
  const cycles=early?cat.workspaceYears(o).filter(y=>cat.archiveMap(o,y)):[...new Set(datasets.map(d=>root.HistoryLocal.cycleYear(d.year,o)))].sort((x,y)=>y-x);
  if(!cycles.length){
   status.textContent=early?'本类别没有单列的早期档案，可在单届详细查询查看已收录年份。':'本类别暂未收录村里票表。';
   host.append(button('单届详细查询',()=>detailMode('single')));return;
  }
  detailPicker(side,'year','选举年份',cycles.map(y=>[y,cat.label(o,y)]),['town','unit']);
  const y=a.year,cycle=cat.label(o,y),office=cat.offices[o];
  title.textContent=cycle+'年 · '+office+(early?' · 早期选举':' · 村里得票');
  if(early){
   const rows=await detailCache.get(o+'|'+y,async()=>{
    const raw=['council','township'].includes(o)?await root.HistoryEarlyLocalArchive.loadCycle(o,y):await root.HistoryCandidateArchive.records(o,y);
    return raw.map(r=>({...r,county:n(r.county),district:n(r.district),name:cn(r.name),party:root.HistoryCore.archiveParty(r.party,n)}));
   });
   if(!alive())return;
   if(!rows.length)throw Error('暂无档案记录');
   const ballots=[...new Set(rows.map(r=>r.ballot||'unspecified'))];
   detailPicker(side,'ballot','票种',ballots.map(b=>[b,ballotNames[b]||({unspecified:'原表未分列',list:'名单',overseas:'海外'})[b]||b]),['county','town']);
   const subset=rows.filter(r=>(r.ballot||'unspecified')===a.ballot);
   detailPicker(side,'county','当届县市',[['','全部已收录地区'],...[...new Set(subset.map(r=>r.county).filter(Boolean))].map(x=>[x,x])],['town']);
   const local=subset.filter(r=>!a.county||a.county===r.county);
   if(a.county)detailPicker(side,'town','选区或乡镇市区',[['','全部'],...[...new Set(local.map(r=>r.district).filter(Boolean))].map(x=>[x,x])]);
   const selected=local.filter(r=>!a.county||!a.town||r.district===a.town);
   status.textContent='已收录 '+selected.length+' 条记录，其中 '+selected.filter(r=>Number.isFinite(r.votes)).length+' 条有得票数。部分档案仍待核实，缺项不计为零。';
   const route={mode:'history',office:o,year:y,county:a.county,electorate:a.ballot,view:'map'};
   const actions=el('div',undefined,'observation-toolbar');
   actions.append(button('查看当届图鉴',()=>root.SiteWorkspaceCategories.openHistory(route,()=>true,'history')),button('按县市加入地图对比',()=>{root.HistoryComparePage.addScope(route);choose('compare')}));
   if(o==='mayor'){
    const winners=selected.filter(r=>r.elected===true),counts=new Map();
    for(const row of winners){const party=row.listedParty?'政党待核':row.party||'政党待核';counts.set(party,(counts.get(party)||0)+1)}
    if(winners.length)host.append(el('p','已收录当选人 '+winners.length+' 席 · '+[...counts].map(([party,n])=>party+' '+n+' 席').join(' · '),'data-help'));
   }
   host.append(actions);
   searchableResults(['年份','当届县市','选区或乡镇市区','号次','姓名','党别','得票数','当选','资料说明'],selected.map(r=>[r.year,r.county,r.district,r.number,r.name,r.party||'待核',r.votes,r.elected===true?'是':r.elected===false?'否':'待核',r.sourceStatus||'—']),[cycle,office,a.ballot,a.county,a.town,'早期选举'].filter(Boolean).join('-').replaceAll('/','_'),6,[1,2,4,5]);
   return;
  }
  const choices=[...new Set(datasets.filter(d=>root.HistoryLocal.cycleYear(d.year,o)===y).map(d=>d.ballot))].sort((x,z)=>Number(z==='regional')-Number(x==='regional'));
  detailPicker(side,'ballot','票种',choices.map(b=>[b,b==='party'&&o==='national-assembly'?'名单票':b==='regional'&&['president','mayor','governor'].includes(o)?office:ballotNames[b]||b]),['town','unit']);
  const d=V.cycleDataset(manifest,o,y,a.ballot);
  detailPicker(side,'county','当届县市',d.counties.map(k=>[k.name,k.name]),['town','unit']);
  const entry=d.counties.find(k=>k.name===a.county),s=await detailCache.get(entry.file,()=>V.shard(entry));
  if(!alive())return;
  if(s.countyCode!==entry.code||s.office!==o||s.ballot!==a.ballot||root.HistoryLocal.cycleYear(s.year,o)!==y)throw Error('票表与目录不符');
  const sourceUnits=V.spectrumUnits(s),towns=new Map(sourceUnits.map(u=>[u.townCode,u.town]));
  detailPicker(side,'town','乡镇市区',[['','全部已收录地区'],...towns],['unit']);
  const units=sourceUnits.filter(u=>!a.town||u.townCode===a.town);
  if(a.town)detailPicker(side,'unit','村里',[['','全部已收录单元'],...units.map(u=>[u.id,u.name+(u.unitType==='combined'?'（合并统计）':u.unitType==='village'?'':'（待核）')])]);
  else a.unit='';
  const core=root.HistoryVillageCore,people=new Map(s.candidates.map(r=>[r.id,r]));
  const results=units.filter(u=>!a.unit||u.id===a.unit).map(u=>core.result(u,people));
  const total=core.summary(results),scope=[s.year+'年',office,a.county,towns.get(a.town),a.unit&&results[0]?.unit.name].filter(Boolean).join(' · ');
  title.textContent=scope+' · '+(a.ballot==='regional'?'村里得票':ballotNames[a.ballot]||a.ballot);
  status.textContent='仅统计已收录票表 · 单独村里 '+total.villages+' · 合并统计 '+total.combined+' · 归属待核 '+total.unresolved+' · 有效票 '+num(total.valid_votes)+'。合并票不拆分，历史边界以图鉴标注为准。';
  for(const notice of new Set(results.map(r=>core.courtVersionScope(r.unit)?.notice).filter(Boolean)))host.append(el('p',notice,'data-help'));
  const actions=el('div',undefined,'observation-toolbar');
  const route={mode:'history',office:o,year:y,level:'village',view:'map',county:a.county,villageTown:a.town,villageUnit:a.unit,villageBallot:a.ballot};
  actions.append(button('在图鉴查看村里范围',()=>root.SiteWorkspaceCategories.openHistory(route,()=>true,'history')));
  actions.append(button('加入地图对比',()=>{root.HistoryComparePage.addScope(route);choose('compare')}));
  host.append(actions);
  const cards=el('div',undefined,'history-overview-cards');
  for(const [name,value] of [['选举人数',num(total.registered_voters)],['投票数',num(total.ballots_cast)],['无效票',num(total.invalid_votes)],['投票率',pct(ovRatio(total.ballots_cast,total.registered_voters))]]){
   const card=el('div',undefined,'observation-card');card.append(el('span',name),el('h3',value));cards.append(card);
  }
  host.append(cards);
  const stem=scope+'-'+a.ballot;
  table(host,['党别','得票数','得票率'],total.parties.map(p=>[p.party||'待核',p.votes,pct(p.share)]),stem+'-政党',null,12,(tr,i)=>{
   const p=total.parties[i],bar=el('span');
   if(!Number.isFinite(p.share)||!p.party)return;
   bar.style.cssText='display:inline-block;margin-left:8px;height:8px;border-radius:2px;width:'+p.share+'px;background:'+color(p.party);
   tr.lastChild.append(bar);
  });
  host.append(el('h4','各统计单元得票'));
  const rows=results.flatMap(r=>r.rows.map(v=>{const u=r.unit,t=u.statistics;return [u.town,u.name,({village:'单独村里',combined:'合并统计',unresolved:'归属待核'})[u.unitType],u.districtCode,v.number,v.name,v.party||'待核',v.votes,pct(v.share),t.valid_votes,t.invalid_votes,t.ballots_cast,t.registered_voters]}));
  searchableResults(['乡镇市区','村里','统计口径','选区代码','号次',a.ballot==='party'?'名单':'候选人','党别','票数','得票率','单元有效票','单元无效票','单元投票数','单元选举人数'],rows,stem+'-明细',7,[0,1,2,5,6]);
 }catch(e){if(alive()){status.textContent='读取失败 · '+e.message;host.append(button('重试',()=>render(true)))}}
}

function overviewView(s,c){
 const side=crossSidebar();side.replaceChildren();document.body.dataset.overviewMode=crossMode==='single'?'single':'cross';
 side.dataset.spectrumMode=['early','village'].includes(crossMode)?'detail':'standard';
 control(side,'统计方式',[['cross','跨届／县市统计'],['single','单届详细查询'],['village','村里得票'],['early','早期选举']],crossMode,v=>detailMode(v));
 if(['early','village'].includes(crossMode)){detailOverview(c,side);return}
 const shortcuts=el('div',undefined,'observation-toolbar');
 shortcuts.append(button('村里得票',()=>detailMode('village')));
 if(root.HistoryElectionCatalog.workspaceYears(c.office).some(y=>root.HistoryElectionCatalog.archiveMap(c.office,y)))shortcuts.append(button('早期选举',()=>detailMode('early')));
 host.append(shortcuts);
 if(crossMode==='single'){singleOverviewView(s,c,side);return}
 if(['mayor','council','township','legislative'].includes(c.office))control(side,'选举性质',[['regular','定期选举'],['by-election','补选']],overviewNature,v=>{overviewNature=v;crossState.key='';render(true)});else overviewNature='regular';
 host.append(el('h3','选举概况 · '+(root.HistoryElectionCatalog.offices[c.office]||c.office)));
 crossOverview(s,c,side).catch(e=>{if(tab==='overview')host.append(el('p','选举概况读取失败：'+e.message,'data-help'))});
}

function render(force=false){syncInline();if(root.History2022View?.villageActive?.()){root.History2022View.refreshVillages();return}if(!document.body.classList.contains('analysis-mode'))return;const c=root.HistoryWorkspace?.selection(),s=root.History2022View?.snapshot();if(!c)return;markTab();if(Object.hasOwn(inlineViews,tab)){evolutionCleanup();token++;previous='';if(panel)panel.hidden=true;host.hidden=true;return}if(tab==='overview'){evolutionCleanup();token++;previous='';if(panel)panel.hidden=true;host.hidden=false;host.replaceChildren();try{overviewView(s,c)}catch(e){host.append(el('p','选举概况读取失败：'+e.message,'data-help'))}return}if(tab==='candidate'&&['governor','national-assembly','provincial-council'].includes(c.office)){evolutionCleanup();if(panel)panel.hidden=true;host.hidden=false;if(!force&&previous==='candidate-special')return;previous='candidate-special';const run=++token;host.replaceChildren();candidates(c,run);return}if(c.office==='provincial-council'){evolutionCleanup();token++;previous='';if(panel)panel.hidden=true;host.hidden=false;host.replaceChildren();if(s?.office!=='provincial-council'){host.append(el('p','正在载入选举资料…'));return}host.append(el('h3','1994年台湾省议员'),el('p','仅区域选区具备地图数据，1989年尚待核；少数民族跨县市选区另列。','data-help'));const scoped=root.HistoryProvincialCouncil.workspaceResult(root.HistoryCore.index(s),{scope:c.county?'county':'all',county:c.county},n,root.HistoryCore);if(scoped){const charts=el('div',undefined,'history-overview-charts');root.HistoryWorkspace.renderSharedOverviewCharts(charts,scoped.overview,c);host.append(charts);}host.append(button('查看选举结果及地图',()=>root.SiteWorkspaceCategories.openHistory({mode:'history',office:'provincial-council',year:1994,county:c.county,view:'map'},()=>true,'history')));return}if(c.office==='national-assembly'){evolutionCleanup();token++;previous='';if(panel)panel.hidden=true;host.hidden=false;host.replaceChildren();if(s?.office!=='national-assembly'||s.year!==c.year){host.append(el('p','正在载入选举资料…'));return}if(c.year===1996){host.append(el('h3','1996年“国大代表”区域代表'),el('p','区域、少数民族和旧制名单分别统计；不与2005年名单票混绘趋势。','data-help'));const scoped=root.HistoryAssembly1996.workspaceResult(root.HistoryCore.index(s),{scope:c.county?'county':'all',county:c.county},n,root.HistoryCore);if(scoped){const charts=el('div',undefined,'history-overview-charts');root.HistoryWorkspace.renderSharedOverviewCharts(charts,scoped.overview,c);host.append(charts);}host.append(button('查看选举结果及地图',()=>root.SiteWorkspaceCategories.openHistory({mode:'history',office:'national-assembly',year:1996,county:c.county,view:'map'},()=>true,'history')));return}host.append(el('h3','2005年“国大代表”名单票'),el('p','2005年名单票不与1991、1996旧制票种混合绘制趋势。','data-help'));const scoped=root.HistoryNationalAssembly.workspaceResult(s,{scope:c.county?'county':'all',county:c.county},n);if(scoped){const charts=el('div',undefined,'history-overview-charts');root.HistoryWorkspace.renderSharedOverviewCharts(charts,scoped.overview,c);host.append(charts);}host.append(button('查看选举结果及地图',()=>root.SiteWorkspaceCategories.openHistory({mode:'history',office:'national-assembly',year:2005,county:c.county,view:'map'},()=>true,'history')));return}if(c.office==='governor'){evolutionCleanup();token++;previous='';if(panel)panel.hidden=true;host.hidden=false;host.replaceChildren();if(s?.office!=='governor'){host.append(el('p','正在载入选举资料…'));return}host.append(el('h3','1994年台湾省长选举'),el('p','仅举行一届直接选举；不生成虚假的跨届趋势。当前统计范围：'+(c.county||'台湾省'),'data-help'));const scoped=root.HistoryWorkspace.governorRegionData(root.HistoryCore.index(s),{year:1994,office:'governor',scope:c.county?'county':'all',county:c.county},n);if(scoped){const charts=el('div',undefined,'history-overview-charts');root.HistoryWorkspace.renderSharedOverviewCharts(charts,scoped.overview,c);host.append(charts);}host.append(button('查看选举结果及地图',()=>root.SiteWorkspaceCategories.openHistory({mode:'history',office:'governor',year:1994,county:c.county,view:'map'},()=>true,'history')));return}if(panel)panel.hidden=tab!=='trends';host.hidden=tab==='trends';if(tab==='trends'){evolutionCleanup();token++;previous='';return}const key=['candidate','evolution'].includes(tab)?tab:JSON.stringify([tab,c.office,c.year,c.county,c.electorate]);if(!force&&key===previous&&(['candidate','evolution'].includes(tab)||s===lastData))return;evolutionCleanup();previous=key;lastData=s;const run=++token;host.replaceChildren();if(tab==='candidate'){candidates(c,run);return}if(tab==='evolution'){evolution(c,run);return}if(tab==='categories'){categories(c,run).catch(e=>{if(run===token)host.append(el('p',e.message||'读取失败'))});return}if(!s||s.year!==c.year||!s.elections.some(e=>e.office===c.office)){host.append(el('p','正在载入选举资料…'));return}try{if(tab==='seats')seatView(s,c);else if(tab==='margin')marginView(s,c)}catch(e){host.append(el('p',e.message||'分析失败'))}}
function choose(v,notify=true){if(['seats','margin','categories'].includes(v))lastAnalysis=v;tab=['overview','trends','seats','margin','categories','candidate','evolution','archive','partyArchive','compare'].includes(v)?v:'trends';render(true);syncCandidateReturn();if(tab==='trends')root.HistoryWorkspace?.render();if(notify)root.dispatchEvent(new Event('site-route-change'))}
$('observationAnalysisGroup')?.addEventListener('click',()=>choose(lastAnalysis));for(const [key,id] of Object.entries({archive:'observationRegionOpen',partyArchive:'observationPartyOpen',compare:'historyCompareOpen'}))$(id).onclick=()=>choose(key);buttons.forEach(b=>b.onclick=()=>choose(b.dataset.observation));$('historyViewTrends')?.addEventListener('click',()=>choose('trends'));root.addEventListener('historyselectionchange',()=>render());root.addEventListener('historysnapshotready',()=>render());for(const id of ['categoryHistory','categoryFuture'])$(id)?.addEventListener('click',()=>{evolutionCleanup();token++;previous=''});
document.addEventListener('visibilitychange',()=>{if(tab!=='evolution'||!document.body.classList.contains('analysis-mode'))return;if(document.hidden)evolutionCleanup();else render(true)});
root.HistoryObservation={detailMode,choose,tab:()=>tab,syncTabs,openSection,openPerson};
})(window);
