/* Independent by-election view. Never insert BEL results into the regular history store. */
(()=>{'use strict';
 const $=id=>document.getElementById(id),core=window.HistoryByElectionCore;
 const labels={legislative:'立法机构民代',mayor:'县市长',council:'议员',township:'乡镇市区长'};
 const n=s=>simplify(String(s??'')).replaceAll('臺','台');
 const region=c=>[n(c.county),n(c.district)].filter((v,i,a)=>i===0||v!==a[0]).join(' · ');
 const contestText=c=>c.date+' · '+region(c);
 const fmt=v=>v===null||v===undefined?'—':Number(v).toLocaleString('zh-CN');
 const rate=v=>Number.isFinite(v)?v.toFixed(2)+'%':'—';
 const outline='#758b80',neutral='#eef2ed',pending='#e1e4df',NS='http://www.w3.org/2000/svg';
 const indexURL='https://db.cec.gov.tw/ElecTable/ByElection';
 const picker=$('historyByFilters'),pane=el('section','', 'history-result-section by-election-pane');
 pane.id='byElectionPane';pane.hidden=true;pane.setAttribute('aria-labelledby','byElectionTitle');
 $('mapWithKey').before(pane);
 let ctx=null, archive=null, request=0, drawToken=0, graph=null, graphNotes=[], graphLegend=[];
 const geoCache=new Map();
 function el(tag,text='',className=''){const node=document.createElement(tag);if(text)node.textContent=text;if(className)node.className=className;return node}
 function svg(tag,attrs={},text){const node=document.createElementNS(NS,tag);for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);if(text)node.textContent=text;return node}
 function button(text,handler){const b=el('button',text,'button quiet');b.type='button';b.addEventListener('click',handler);return b}
 function link(text,href){const a=el('a',text);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a}
 function official(text,href){try{const u=new URL(href);return u.protocol==='https:'&&/(^|\.)cec\.gov\.tw$/.test(u.hostname)?link(text,u.href):el('span')}catch{return el('span')}}
 function select(id,label,opts,chosen,handler){
  const l=el('label',label,'label');l.htmlFor=id;const s=el('select');s.id=id;
  s.replaceChildren(...opts.map(([v,t])=>new Option(t,v)));
  s.value=String(chosen??'');s.disabled=opts.length===0;s.onchange=()=>handler(s.value);
  picker.append(l,s);return s;
 }
 function table(headers,records){
  const box=el('div','','history-table-wrap');box.tabIndex=0;box.setAttribute('role','region');box.setAttribute('aria-label',headers.join('、'));
  const t=el('table','','history-candidate-table'),thead=el('thead'),head=el('tr');
  for(const h of headers){const th=el('th',h);th.scope='col';head.append(th)}
  thead.append(head);
  const tb=el('tbody');
  for(const rr of records){const tr=el('tr');for(const x of rr){const td=el('td');if(x instanceof Node)td.append(x);else td.textContent=x??'—';tr.append(td)}tb.append(tr)}
  t.append(thead,tb);box.append(t);return box;
 }
 const route=()=>ctx&&({mode:'history',office:ctx.office,year:ctx.year,nature:'by-election',byContest:ctx.id||undefined,byTown:ctx.town||undefined});
 const notify=()=>window.dispatchEvent(new Event('site-route-change'));
 function loadArchive(){
  if(!archive)archive=fetch('assets/history-by-elections.json?v=20261203-by1').then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()}).then(j=>{
   const errors=core.validate(j);if(errors.length)throw Error(errors[0]);return j
  }).catch(e=>{archive=null;throw e});
  return archive;
 }
 async function open(r,valid=()=>true){
  const token=++request;
  ctx={office:r.office,year:Number(r.year)||null,id:r.byContest||'',town:r.byTown||'',data:null};
  $('historyOffice').value=r.office;$('historyNature').value='by-election';
  $('historyNatureBox').hidden=false;picker.hidden=false;pane.hidden=false;document.body.classList.add('by-election-mode');
  picker.replaceChildren();pane.replaceChildren(el('p','正在载入补选资料…','data-help'));graph=null;
  try{
   const [dataset]=await Promise.all([loadArchive(),mapPromise]);
   if(token!==request||!valid())return;
   ctx.data=dataset;ctx.year=ctx.year||core.years(dataset,ctx.office)[0]||null;
   const batch=core.contestsFor(dataset,ctx.office,ctx.year),selected=batch.find(c=>c.id===ctx.id);
   ctx.id=selected?.id||'';ctx.town=selected?.town_results?.find(t=>n(t.name)===n(ctx.town))?.name||'';
   draw();
  }catch(error){
   if(token!==request||!valid())return;
   pane.replaceChildren(el('p','补选资料暂时未能载入。','data-help'),button('重试',()=>open(r)));
  }
 }
 function close(){
  if(!ctx)return;request++;drawToken++;ctx=null;graph=null;picker.hidden=true;pane.hidden=true;
  picker.replaceChildren();pane.replaceChildren();document.body.classList.remove('by-election-mode');
  $('historyNature').value='regular';
 }
 function choose(id,town=''){if(!ctx)return;ctx.id=id;ctx.town=town;draw();notify()}
 const historicYear=d=>d<'2010-12-25'?2008:2012;
 async function countiesFor(date){
  const y=date<'2012-01-14'?historicYear(date):null;
  if(!y)return data.counties;
  const key='counties:'+y;
  if(!geoCache.has(key))geoCache.set(key,HistoryPresidential.load(y).then(r=>HistoryPresidential.geometry(r,data,n,HistoryCore.mergePaths).counties).catch(e=>{geoCache.delete(key);throw e}));
  return geoCache.get(key);
 }
 function cached(key,fn){
  if(!geoCache.has(key))geoCache.set(key,Promise.resolve().then(fn).catch(e=>{geoCache.delete(key);throw e}));
  return geoCache.get(key);
 }
 async function regional(c){
  if(c.electorate!=='regional')return null;
  const ordinary={7:historicYear(c.date),8:2012,9:2016,10:2020,11:2024}[c.term];
  if(!ordinary)return null;
  // The first post-merger by-elections pre-date the next general election.
  // Avoid attributing later district boundaries to those transitional contests.
  if(c.term===7&&c.date>='2010-12-25')return null;
  const fs=await cached('leg:'+ordinary,async()=>{
   const [shard,modern,villages]=await Promise.all([HistoryLegislative.load(ordinary),HistoryLegislative.loadMap(),HistoryLegislative.loadKaohsiungVillages(ordinary)]);
   const geo=HistoryLegislative.scopeGeometry(shard,data,n,HistoryCore.mergePaths,HistoryPresidential.modernCounty,HistoryPresidential.baseTown);
   return HistoryLegislative.periodSingleMemberGeometry(shard,modern,{...data,...geo,villages},n,HistoryCore.mergePaths,HistoryPresidential.modernCounty,HistoryPresidential.baseTown);
  });
  return fs.find(f=>n(f.county)===n(c.county)&&Number(f.number)===(c.districtNumber||1))||null;
 }
 async function shapeFor(c,countyShapes){
  const county=countyShapes.find(f=>n(f.county||f.name)===n(c.county));
  if(c.office==='mayor')return county;
  if(c.office==='township')return data.towns.find(f=>n(f.county)===n(c.county)&&n(f.name)===n(c.district));
  if(c.office==='legislative')return regional(c);
  if(c.geometry?.type==='council-town-coverage'&&c.geometry.year===2022){
   const doc=await cached('council-2022',async()=>{
    const res=await fetch('assets/history-council-districts-2022.json');
    if(!res.ok)throw Error('议员历史选区资料未载入');return res.json()
   });
   const row=doc.rows.find(r=>n(r.county)===n(c.county)&&r.number===c.districtNumber&&HistoryCore.identity(r.electorate)===c.electorate);
   if(!row?.scopeTowns?.length)return null;
   const towns=row.scopeTowns.map(t=>data.towns.find(f=>n(f.county)===n(c.county)&&n(f.name)===n(t)));
   if(towns.some(t=>!t)||new Set(towns.map(f=>f.id)).size!==towns.length)return null;
   const box=bounds(towns),d=HistoryCore.mergePaths(towns.map(t=>t.d));
   return {d,box,name:c.district,county:c.county,coverageOnly:c.electorate!=='regional'};
  }
  return null;
 }
 function partyName(p){const name=n(p);return name==='國民黨'||name==='国民党'?'中国国民党':name.startsWith('無黨')||name.startsWith('无党')||name==='無'||name==='无'?'无党籍':name}
 function party(p){
  const name=partyName(p),matched=partyMatch(name);
  const result={...matched,name,color:matched?.color||'#77877f'};return {...result,logo:logoFor(result)};
 }
 function partyCell(value){
  const p=party(value),span=el('span','','history-party-inline');
  if(p.logo){const img=el('img');img.src=p.logo;img.alt='';img.width=20;img.height=20;span.append(img)}
  span.append(document.createTextNode(p.name));return span;
 }
 function turnoutNode(t,town=false){
  if(!t)return el('p','投票统计待补。','data-help');
  const dl=el('dl','','by-election-stats');
  for(const [k,v] of [['选举人数',fmt(t.electorate)],['投票人数',fmt(t.ballots)],['有效票',fmt(t.valid)],['无效票',fmt(t.invalid)],['投票率',rate(t.electorate?100*t.ballots/t.electorate:null)]]){
   const cell=el('div');cell.append(el('dt',k),el('dd',v));dl.append(cell)
  }
  dl.setAttribute('aria-label',town?'当前乡镇投票统计':'场次投票统计');return dl;
 }
 function candidateRows(c,town){
  return core.candidateRows(town?{...c,candidates:town.candidates,turnout:town.turnout}:c);
 }
 function renderResult(c,town){
  const result=el('section','','by-election-result');result.id='byElectionResult';
  result.append(el('h3',contestText(c)+(town?' · '+n(town.name):'')));
  const source=el('p','','data-help');source.append(official('官方场次来源',c.source_url));
  if(c.result_source)source.append(' · ',official('候选人票表',town?c.town_result_source:c.result_source));
  if(c.turnout_source)source.append(' · ',official('投开票概况',town?c.town_turnout_source:c.turnout_source));
  if(c.winner_source)source.append(' · ',official('当选公告',c.winner_source));
  if(c.geometry?.source)source.append(' · ',official('当届选区范围',c.geometry.source));
  result.append(source);
  if(c.source_notes)result.append(el('p',c.source_notes,'data-help'));
  const rows=candidateRows(c,town);
  if(!rows){result.append(el('p','已确认场次，候选人票表待补。','data-help'));return result}
  result.append(turnoutNode(town?.turnout||c.turnout,!!town));
  result.append(table(['号次','候选人','政党','性别','当届现任','得票数','得票率','当选'],rows.map(r=>[r.number,n(r.name),partyCell(r.party),r.gender??'—',r.incumbent===true?'是':r.incumbent===false?'否':'—',fmt(r.votes),rate(r.share),r.elected?(town?'原选区当选':'当选'):''])));
  if(c.office==='legislative'&&town)result.append(el('p','乡镇票数只计本补选选区辖内部分；乡镇领先不等于当选。','data-help'));
  return result;
 }
 function rowsAsCsv(batch,town){
  const headed=[['选举性质','选举类别','投票日期','县市','选区','乡镇市区','资料状态','号次','候选人','政党','性别','现任','得票数','得票率','原选区当选','选举人数','投票人数','有效票','无效票','官方资料']];
  for(const c of batch){
   const fields=['补选',labels[c.office],c.date,n(c.county),n(c.district),town?n(town.name):'',c.status==='catalog-only'?'已确认场次，票表待补':'已核对'];
   const rows=candidateRows(c,town),t=town?.turnout||c.turnout;
   if(!rows)headed.push([...fields,'','','','','','','','','','','','',c.source_url]);
   else for(const r of rows)headed.push([...fields,r.number,n(r.name),partyName(r.party),r.gender??'',r.incumbent===true?'是':r.incumbent===false?'否':'',r.votes,Number.isFinite(r.share)?r.share.toFixed(4):'',r.elected?'是':'否',t?.electorate,t?.ballots,t?.valid,t?.invalid,(town?c.town_result_source:c.result_source)||c.source_url]);
  }
  return '\uFEFF'+headed.map(r=>r.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
 }
 function save(blob,name){const a=el('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)}
 async function exportGraphic(ext,title,b){
  if(!graph)return;
  const {out,width,height}=HistoryExport.decorate(graph,{title,notes:graphNotes,legend:graphLegend});
  const source=new XMLSerializer().serializeToString(out);
  b.disabled=true;
  try{
   const blob=ext==='svg'?new Blob([source],{type:'image/svg+xml'}):ext==='png'?await HistoryExport.pngBlob(source,width,height,true):await HistoryExport.pdfBlob(source,width,height,true);
   save(blob,HistoryExport.filename(title)+'.'+ext);
  }catch(e){toast('导出失败：'+e.message)}finally{b.disabled=false}
 }
 function geometryLabel(f){
  return (f.center||f.labelAnchor||[(f.box[0]+f.box[2])/2,(f.box[1]+f.box[3])/2]);
 }
 function drawShape(group,f,fill,aria,key,action){
  const p=svg('path',{d:f.d,fill,stroke:outline,'stroke-width':.85,'vector-effect':'non-scaling-stroke','fill-rule':f.fillRule||'evenodd','aria-label':aria});
  p.append(svg('title',{},aria));
  if(key)p.dataset.byRegion=key;
  if(action){
   p.setAttribute('tabindex','0');p.setAttribute('role','button');p.addEventListener('click',action);
   p.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();action()}};
  }
  group.append(p);return p;
 }
 async function drawMap(host,batch,selected,town,token){
  const date=selected?.date||batch[0]?.date||ctx.year+'-12-31';
  const local=ctx.office;
  graphLegend=[];graphNotes=[];
  if(!batch.length)return;
  try{
   const counties=await countiesFor(date);
   const latest=selected?[selected]:core.latestForMap(batch);
   const shapes=await Promise.all(latest.map(async c=>{
    try{return {c,f:await shapeFor(c,await countiesFor(c.date))}}
    catch{return {c,f:null}}
   }));
   if(token!==drawToken)return;
   const f=selected?shapes[0]?.f:null;
   const county=selected?counties.find(f=>n(f.county||f.name)===n(selected.county)):null;
   const frame=selected?(county||f?[county||f]:[]):counties;
   if(!frame.length){
    host.replaceChildren(el('p','场次历史边界待核实，暂不绘制。','data-help'));return
   }
   const [x0,y0,x1,y1]=bounds(frame),pad=Math.max(x1-x0,y1-y0)*.095||10;
   const map=svg('svg',{viewBox:[x0-pad,y0-pad,x1-x0+2*pad,y1-y0+2*pad].join(' '),role:'group','aria-label':'补选地图'});
   const locations=svg('g'),names=svg('g',{'pointer-events':'none'});
   for(const feature of frame)drawShape(locations,feature,neutral,n(feature.name));
   let shown=0;const legend=new Map();
   for(const {c,f} of shapes){
    if(!f){
     const loc=frame.find(g=>n(g.county||g.name)===n(c.county));
     if(loc){const [x,y]=geometryLabel(loc),marker=svg('circle',{cx:x,cy:y,r:pad*.07,fill:'#817561',stroke:'#fff','stroke-width':.75,tabindex:0,role:'button','aria-label':contestText(c)+'，仅标位置，边界待核实'});const open=()=>choose(c.id);marker.onclick=open;marker.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}};marker.append(svg('title',{},contestText(c)+' · 仅位置示意'));locations.append(marker)}
     continue;
    }
    shown++;
    const winners=(c.candidates||[]).filter(r=>r.elected),w=winners.length===1?party(winners[0].party):null;
    const fill=w&&!f.coverageOnly&&local!=='council'?w.color:pending;if(w)legend.set(w.name,w.color);
    drawShape(locations,f,fill,contestText(c)+(w?' · '+w.name:' · 票表待补'),c.id,()=>choose(c.id));
    const [x,y]=geometryLabel(f);const marker=svg('text',{x,y,'text-anchor':'middle','font-size':Math.max(pad*.15,1.35),fill:w?'#fff':'#334d41',stroke:w?'#30453a':'#fff','stroke-width':.2,'paint-order':'stroke'},c.districtNumber?'第'+c.districtNumber+'区':n(c.district));
    names.append(marker);
    if(local==='council'&&Number.isInteger(c.seats)){
     const size=Math.max(pad*.21,1.6);
     for(let i=0;i<c.seats;i++){
      const winner=winners[i],p=winner?party(winner.party):null,xx=x+(i-(c.seats-1)/2)*size*1.25,yy=y+size*1.35;
      names.append(svg('circle',{cx:xx,cy:yy,r:size*.55,fill:p?.color||'#999',stroke:'#fff','stroke-width':.3}));
      if(p?.logo?.startsWith('data:image/'))names.append(svg('image',{x:xx-size*.42,y:yy-size*.42,width:size*.84,height:size*.84,href:p.logo}));
      else names.append(svg('text',{x:xx,y:yy+.1,fill:'#fff','text-anchor':'middle','dominant-baseline':'central','font-size':size*.45},p?.name.slice(0,1)||'？'));
     }
    }
   }
   if(selected&&f&&selected.town_results&&(local==='mayor'||local==='legislative')){
    for(const tr of selected.town_results){
     const base=data.towns.find(t=>n(t.county)===n(HistoryPresidential.modernCounty(selected.county))&&HistoryPresidential.baseTown(n(t.name))===HistoryPresidential.baseTown(n(tr.name)));
     if(!base)continue;
     const geometry=local==='legislative'?HistoryTownGeometry.intersection(base,f):base;
     if(!geometry)continue;
     const focus=town?.name===tr.name, rank=candidateRows(selected,tr);
     const top=rank?.length&&rank[0].votes>0&&(!rank[1]||rank[0].votes>rank[1].votes)?party(rank[0].party):null;
     const region=drawShape(locations,geometry,top?.color||pending,n(tr.name)+(top?' · '+top.name+'得票领先':''),tr.name,()=>choose(selected.id,tr.name));
     if(focus){region.setAttribute('stroke','#193e32');region.setAttribute('stroke-width','3')}
     const [x,y]=geometryLabel(geometry);
     names.append(svg('text',{x,y,'text-anchor':'middle','font-size':Math.max(pad*.12,1),fill:'#263b32',stroke:'#fff','stroke-width':.23,'paint-order':'stroke'},n(tr.name)));
     if(top)legend.set(top.name,top.color);
    }
   }
   map.append(locations,names);host.replaceChildren(map);
   const description=el('p',selected
    ? '仅对已匹配的场次范围着色。乡镇小区显示当地得票领先，不代表当选。历史轮廓为示意。'
    : '同一选区同年多次补选时，地图只显示最后一场；下方场次表保留全部。灰色不代表未举行，点位不代表确切选区边界。','data-help');
   if(local==='council')description.append(' 少数民族选区仅示意涵盖的行政区；每枚标记代表一席已补选结果。');
   if(shown<latest.length)description.append(' '+(latest.length-shown)+' 场选区范围仍待核实。');
   graphNotes=[description.textContent,'淡灰色：未着色；深灰色：场次确认、票表待补。','资料仅覆盖已核实的补选目录，不纳入定期选举趋势。'];
   graphLegend=[...legend].map(([label,color])=>({label,color}));host.append(description);
   if(graphLegend.length){const key=el('ul','','by-election-map-legend');for(const {label,color} of graphLegend){const li=el('li'),sample=el('span');sample.style.backgroundColor=color;li.append(sample,document.createTextNode(label));key.append(li)}host.append(key)}
   graph=map;
  }catch(e){if(token===drawToken)host.replaceChildren(el('p','底图未能核对。实际场次与候选人结果仍可查询、下载。','data-help'))}
 }
 function draw(){
  if(!ctx?.data)return;
  const token=++drawToken;graph=null;picker.replaceChildren();pane.replaceChildren();
  const year=ctx.year,batch=core.contestsFor(ctx.data,ctx.office,year),selected=batch.find(c=>c.id===ctx.id);
  const town=selected?.town_results?.find(t=>t.name===ctx.town);
  const years=core.years(ctx.data,ctx.office),yearValues=years.map(y=>[String(y),y+'年']);
  if(year&&!years.includes(year))yearValues.unshift([String(year),year+'年（目录未收录）']);
  select('byElectionYear','选举年份',yearValues,year,v=>{ctx.year=Number(v);choose('')});
  select('byElectionContest','补选场次',batch.length?[['','全年汇总'],...batch.map(c=>[c.id,contestText(c)])]:[],ctx.id,v=>choose(v));
  if(selected?.town_results?.length)select('byElectionTown','乡镇市区',[['','选区合计'],...selected.town_results.map(t=>[t.name,n(t.name)])],ctx.town,v=>choose(ctx.id,v));
  const totals=core.coverage(ctx.data,ctx.office),title=[year?year+'年':'',labels[ctx.office]+'补选',selected?region(selected)+'（'+selected.date+'）':'全年汇总',town?n(town.name):''].filter(Boolean).join(' · ');
  const heading=el('h2',title);heading.id='byElectionTitle';
  const coverage=el('p','','data-help');
  coverage.append('补选数据完整度：已收录 '+totals.knownContests+' 场，其中 '+totals.districtResults+' 场有核对过的选区票表。未收录不等于未举行。',document.createTextNode(' '),link('查看中选会补选目录',indexURL));
  pane.append(heading,coverage);
  if(!batch.length){pane.append(el('p','当前年份未收录可确认的补选场次。','data-help'));return}
  const bar=el('div','','data-actions by-election-downloads');
  bar.append(button('导出结果 CSV',()=>save(new Blob([rowsAsCsv(selected?[selected]:batch,town)],{type:'text/csv;charset=utf-8'}),HistoryExport.filename(title)+'.csv')));
  const images=['svg','png','pdf'].map(ext=>{
   const b=button('下载 '+ext.toUpperCase(),()=>exportGraphic(ext,title,b));b.disabled=true;bar.append(b);return b
  });
  const host=el('div','','by-election-map');host.append(el('p','正在核对历史底图…','data-help'));pane.append(bar,host);
  drawMap(host,batch,selected,town,token).then(()=>{if(token===drawToken&&graph)for(const b of images)b.disabled=false});
  const cHeading=el('h3','场次记录（全年）');pane.append(cHeading);
  pane.append(table(['投票日期','县市／选区','应补席次','资料状态','查看'],batch.map(c=>[
   c.date,region(c),fmt(c.seats),c.status==='catalog-only'?'已确认场次，票表待补':'已核对选区票表',
   button('查看场次',()=>{choose(c.id);$('byElectionResult')?.scrollIntoView({block:'nearest'})})
  ])));
  if(selected)pane.append(renderResult(selected,town));
  else{
   const known=batch.filter(c=>core.candidateRows(c));
   if(!known.length)pane.append(el('p','此年收录的场次均尚无可展示票表。','data-help'));
   else for(const c of known)pane.append(renderResult(c));
  }
 }
 window.HistoryByElection={open,close,route,active:()=>!!ctx};
})();
