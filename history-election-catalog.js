/* Unified directory. A listed archive is not necessarily a validated map snapshot. */
(function(root){
 'use strict';
 const offices=Object.freeze({president:'台湾地区领导人',legislative:'立法机构民代',mayor:'县市长',council:'县市议员',township:'乡镇市区长',governor:'台湾省长','provincial-council':'台湾省议员','national-assembly':'“国大代表”'});
 const map=Object.freeze({president:[1996,2000,2004,2008,2012,2016,2020,2024],legislative:[1992,1995,1998,2001,2004,2008,2012,2016,2020,2024],mayor:[1994,1998,2002,2006,2010,2014,2018,2022],council:[1994,1998,2002,2006,2010,2014,2018,2022],township:[1994,1998,2002,2005,2009,2014,2018,2022],governor:[1994],'provincial-council':[1994],'national-assembly':[1996,2005]});
 const archives=Object.freeze({legislative:[1989],mayor:[1989],council:[1989,1990],township:[1990],'provincial-council':[1989],'national-assembly':[1991]});
 const byMap=['legislative','mayor','council','township'],byArchive=['provincial-council','national-assembly'],local=['mayor','council','township'];
 const special=['governor','provincial-council','national-assembly'];
 const cutoff='1987-07-15';
 function mapYears(office,published2026=false){return [...(map[office]||[]),...(published2026&&local.includes(office)?[2026]:[])]}
 function coverageYears(office,published2026=false){return [...(archives[office]||[]),...mapYears(office,published2026)].sort((a,b)=>a-b)}
 function archiveMap(office,year){return (archives[office]||[]).includes(year)}
 // Archive choices open a read-only result dialog, not a standard snapshot.
 // The sentinel prevents numeric-year consumers from treating them as trend data.
 function archiveChoices(office){return (archives[office]||[]).map(year=>({year,value:'archive:'+year,label:year+'（档案地图）'}))}
 function archiveChoiceYear(office,value){return archiveChoices(office).find(x=>x.value===value)?.year??null}
 function standardOptions(select){return Array.from(select.options).filter(o=>!o.value.startsWith('archive:'))}
 function syncArchiveOptions(select,office,enabled){
  if(!select)return;
  const desired=enabled?archiveChoices(office):[],old=Array.from(select.options).filter(o=>o.value.startsWith('archive:'));
  if(old.length===desired.length&&old.every((o,i)=>o.value===desired[i].value&&o.textContent===desired[i].label))return;
  for(const o of old)o.remove();
  if(desired.length){const group=select.ownerDocument.createElement('optgroup');group.label='早期选举档案';group.dataset.archiveYears='true';for(const x of desired){const o=select.ownerDocument.createElement('option');o.value=x.value;o.textContent=x.label;group.append(o)}select.prepend(group)}
  for(const g of select.querySelectorAll('optgroup[data-archive-years]'))if(!g.children.length)g.remove();
 }
 function totals(published2026=false){const standard=Object.keys(offices).reduce((n,o)=>n+mapYears(o,published2026).length,0),archive=Object.values(archives).reduce((n,ys)=>n+ys.length,0);return {standard,archive,total:standard+archive}}
 function entry(office,year,published2026=false){const mapped=mapYears(office,published2026).includes(year);return {office,year,nature:'regular',map:mapped,observation:mapped?(special.includes(office)?'single-cycle':'standard'):'archive',coverage:coverageYears(office,published2026).includes(year)}}
 function byMode(office){return byMap.includes(office)?'map':byArchive.includes(office)?'archive':null}
 function label(office,year){if(office==='mayor'&&[1994,1998,2002,2006,2010].includes(year)||office==='council'&&[2006,2010].includes(year))return (year-1)+'/'+year;return String(year)}
 const api={offices,cutoff,mapYears,coverageYears,entry,byMode,label,archiveMap,archiveChoices,archiveChoiceYear,standardOptions,syncArchiveOptions,totals};
 if(typeof module!=='undefined'&&module.exports){module.exports=api;return}
 root.HistoryElectionCatalog=api;
 const doc=root.document,$=id=>doc.getElementById(id),dialog=$('historyElectionCatalogDialog'),host=$('historyElectionCatalogRows'),select=$('historyElectionCatalogOffice'),nature=$('historyElectionCatalogNature');if(!dialog||!host||!select||!nature)return;
 const el=(tag,t)=>{const n=doc.createElement(tag);if(t!==undefined)n.textContent=t;return n};
 const btn=(t,fn)=>{const b=el('button',t);b.type='button';b.className='button quiet';b.onclick=fn;return b};
 let mode='history';
 function audit(office,n,year=null,singleYear=false){dialog.close();root.HistoryCoverage.openDialog({office,nature:n,year,singleYear})}
 function draw(){
  const published=root.HISTORY_2026_RESULTS_AVAILABLE===true,office=select.value,by=nature.value==='by-election';
  const table=el('table'),head=el('thead'),hr=el('tr'),body=el('tbody');table.className='history-candidate-table';
  for(const t of ['选举届次','查询状态','操作']){const th=el('th',t);th.scope='col';hr.append(th)}head.append(hr);table.append(head,body);
  function row(title,state,actions){const tr=el('tr'),td=el('td');td.append(...actions);tr.append(el('td',title),el('td',state),td);body.append(tr)}
  if(by){const b=byMode(office);if(b)row('已知补选场次',b==='map'?'已接入补选查询；目录总量待核':'已有专项档案；部分乡镇得票地图及县市位置示意',[...(b==='map'&&mode==='history'?[btn('补选结果',()=>{dialog.close();root.SiteWorkspaceCategories.openHistory({mode:'history',office,nature:'by-election',year:null,view:'map'},()=>true,'history')})]:[]),btn('查看场次与完整度',()=>audit(office,'by-election'))]);else row('补选','无已接入的补选类别；不推定目录完整',[])}
  else for(const y of coverageYears(office,published).slice().reverse()){const e=entry(office,y,published),actions=[];if(e.map)actions.push(btn(mode==='analysis'?'查看统计':'查看地图',()=>{dialog.close();root.SiteWorkspaceCategories.openHistory({mode:'history',office,year:y,view:mode==='analysis'?'trends':'map'},()=>true,mode)}));if(!e.map&&archiveMap(office,y))actions.push(btn('查看档案地图',()=>audit(office,'regular',y,true)));actions.push(btn('数据完整度',()=>audit(office,'regular',y)));row(label(office,y),e.map?(e.observation==='single-cycle'?'已接入结果；专项统计':'已接入结果及统计'):archiveMap(office,y)?'已有档案地图；标准趋势待接入':'已有档案；标准地图与趋势待接入',actions)}
  const wrap=el('div');wrap.className='coverage-scroll';wrap.append(table);const count=totals(published),note=el('p',by?'补选仅列已知场次，历史目录仍待普查。':'全部定期选举：'+count.total+' 个届次（标准地图 '+count.standard+'，档案地图 '+count.archive+'）。档案地图可以查询部分结果；标准地图接入不等于数据完整。');note.className='data-help';host.replaceChildren(note,wrap)
 }
 function open(from='history'){mode=from==='analysis'?'analysis':'history';select.value=$('historyOffice')?.value||'mayor';nature.value=root.HistoryByElection?.active()?'by-election':'regular';draw();dialog.showModal()}
 for(const [value,name] of Object.entries(offices))select.add(new Option(name,value));
 select.onchange=draw;nature.onchange=draw;
 $('historyElectionCatalogOpen')?.addEventListener('click',()=>open(root.SiteWorkspaceCategories?.group()));
 $('coverageElectionCatalogOpen')?.addEventListener('click',()=>{const old=$('historyCoverageOffice').value,kind=$('historyCoverageNature').value;$('historyCoverageDialog').close();open();select.value=old;nature.value=kind;draw()});
})(typeof globalThis!=='undefined'?globalThis:this);
