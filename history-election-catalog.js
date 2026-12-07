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
 // Early regular results share the history workspace. Aggregate trend snapshots remain separate.
 function workspaceYears(office,published2026=false,analysis=false){return analysis?mapYears(office,published2026):coverageYears(office,published2026).filter(y=>office!=='council'||y!==1989)}
 function totals(published2026=false){const total=Object.keys(offices).reduce((n,o)=>n+workspaceYears(o,published2026).length,0);return {standard:total,archive:0,total}}
 function entry(office,year,published2026=false){const early=archiveMap(office,year),mapped=mapYears(office,published2026).includes(year);return {office,year,nature:'regular',map:mapped||early,observation:early?'partial-cycle':mapped?(special.includes(office)?'single-cycle':'standard'):'unavailable',coverage:coverageYears(office,published2026).includes(year)}}
 function byMode(office){return byMap.includes(office)?'map':byArchive.includes(office)?'archive':null}
 function label(office,year){if(office==='council'&&Number(year)===1990)return '1989/1990';if(office==='mayor'&&[1994,1998,2002,2006,2010].includes(year)||office==='council'&&[2006,2010].includes(year))return (year-1)+'/'+year;return String(year)}
 // Presentation order is independent of chronological trend and coverage data.
 function displayYears(office,published2026=false,analysis=false){return workspaceYears(office,published2026,analysis).sort((a,b)=>b-a)}
 const countyOrder=['台北市','新北市','台北县','桃园市','桃园县','台中市','原台中市','台中县','原台中县','台南市','原台南市','台南县','原台南县','高雄市','原高雄市','高雄县','原高雄县','新竹县','苗栗县','彰化县','南投县','云林县','嘉义县','屏东县','宜兰县','花莲县','台东县','澎湖县','基隆市','新竹市','嘉义市','金门县','连江县'];
 const countyAliases={'新北市／台北县':'新北市','桃园市／桃园县':'桃园市','原台北县':'台北县','原桃园县':'桃园县','马祖':'连江县'};
 function sortCountyOptions(counties){const rank=value=>{const i=countyOrder.indexOf(countyAliases[value]||value);return i<0?countyOrder.length:i};return [...new Set(counties)].sort((a,b)=>rank(a)-rank(b)||String(a).localeCompare(String(b),'zh-CN',{numeric:true}))}
 const api={offices,cutoff,mapYears,coverageYears,entry,byMode,label,archiveMap,workspaceYears,displayYears,sortCountyOptions,totals};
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
  else for(const y of displayYears(office,published)){const e=entry(office,y,published),actions=[];if(e.map)actions.push(btn(mode==='analysis'&&e.observation!=='partial-cycle'?'查看统计':'查看地图',()=>{dialog.close();const target=mode==='analysis'&&e.observation!=='partial-cycle'?'analysis':'history';root.SiteWorkspaceCategories.openHistory({mode:'history',office,year:y,view:target==='analysis'?'trends':'map'},()=>true,target)}));actions.push(btn('数据完整度',()=>audit(office,'regular',y)));row(label(office,y),e.map?(e.observation==='partial-cycle'?'已接入结果；部分资料待补':e.observation==='single-cycle'?'已接入结果；专项统计':'已接入结果及统计'):'资料待补',actions)}
  const wrap=el('div');wrap.className='coverage-scroll';wrap.append(table);const count=totals(published),note=el('p',by?'补选仅列已知场次，历史目录仍待普查。':'全部定期选举：'+count.total+' 个届次，统一在岛屿图鉴查询。数据核验及缺项见完整度。');note.className='data-help';host.replaceChildren(note,wrap)
 }
 function open(from='history'){mode=from==='analysis'?'analysis':'history';select.value=$('historyOffice')?.value||'mayor';nature.value=root.HistoryByElection?.active()?'by-election':'regular';draw();dialog.showModal()}
 for(const [value,name] of Object.entries(offices))select.add(new Option(name,value));
 select.onchange=draw;nature.onchange=draw;
 $('historyElectionCatalogOpen')?.addEventListener('click',()=>open(root.SiteWorkspaceCategories?.group()));
 $('coverageElectionCatalogOpen')?.addEventListener('click',()=>{const old=$('historyCoverageOffice').value,kind=$('historyCoverageNature').value;$('historyCoverageDialog').close();open();select.value=old;nature.value=kind;draw()});
})(typeof globalThis!=='undefined'?globalThis:this);
