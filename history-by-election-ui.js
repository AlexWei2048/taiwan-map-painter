/* Independent by-election view. Never insert BEL results into the regular history store. */
(()=>{'use strict';
 const $=id=>document.getElementById(id),core=window.HistoryByElectionCore;
 const labels={legislative:'立法机构民代',mayor:'县市长',council:'议员',township:'乡镇市区长'};
 const electorateLabels={all:'全部类型',regional:'区域',plains:'平地少数民族',mountain:'山地少数民族',indigenous:'少数民族（合设）',unknown:'选区类型待核实'};
 const n=s=>simplify(String(s??'')).replaceAll('臺','台');
 const region=c=>[n(c.county),n(c.district)].filter((v,i,a)=>i===0||v!==a[0]).join(' · ');
 const contestText=c=>c.date+' · '+region(c)+(c.citywide_summary?' · 增额补选':'');
 // Map labels describe the contest, not its containing county. Full names remain in tooltips and tables.
 function contestHasNumber(c){return ['council','legislative'].includes(c.office)&&c.districtNumber!=null&&String(c.districtNumber).trim()!==''&&Number(c.districtNumber)>0}
 function contestMapLabel(c){
  const district=n(c.district).trim(),county=n(c.county).trim();
  if(contestHasNumber(c)){if(state.districtNumbers!==false)return '第'+c.districtNumber+'选区';if(!state.labels)return '';const local=county&&district.startsWith(county)?district.slice(county.length).trim():district;const name=local.replace(/^(?:第\s*)?\d+\s*(?:选|選)(?:举|舉)?(?:区|區)?\s*/,'').replace(/^[（(\s·:：-]+|[）)\s]+$/g,'').trim();return name||county;}
  if(district&&district!==county&&county&&district.startsWith(county))return district.slice(county.length).replace(/^[\s·、：:／/－-]+/,'').trim()||district;
  // A county-wide contest may have the county itself as its official constituency name.
  return district||(c.office==='mayor'?county:'选区待核');
 }
 const fmt=v=>v===null||v===undefined?'—':Number(v).toLocaleString('zh-CN');
 const rate=v=>Number.isFinite(v)?v.toFixed(2)+'%':'—';
 const neutral='#f3f5f1',pending='#dce1df',NS='http://www.w3.org/2000/svg';
 const indexURL='https://db.cec.gov.tw/ElecTable/ByElection';
 const townRows=c=>c?.town_results||c?.partial_town_results||[];
 const townLabel=t=>t?.reporting_group?.display_label||n(t?.name);
 const partialTown=t=>!!t?.sourceStatus;
 const partialLabel=t=>t?.sourceStatus==='gazetteer-votes-electorate-conflict'?'该乡镇票数与统计已按县志对账；全县选举人数仍有差异。':t?.sourceStatus==='mirror-votes-official-electorate'?'部分收录：候选人票数来自次级资料，原表待核；投票人数、无效票待补。':t?.sourceStatus==='electorate-only'?'部分收录：仅选举人数已核实，候选人票表及其余投票统计待补。':'部分收录：投票统计来自官方年报，候选人分乡镇票表待补。';
 const picker=$('historyByFilters'),pane=el('section','', 'history-result-section by-election-pane');
 pane.id='byElectionPane';pane.hidden=true;pane.setAttribute('aria-labelledby','byElectionTitle');
 $('mapWithKey').before(pane);
 let indexCleanup=null,railCleanup=null;let resultView='candidates',searchText='',resultParty='',resultPage=0,currentTitle='', ctx=null, request=0, drawToken=0, graph=null, graphNotes=[], graphLegend=[], graphLegendNode=null, fitViewBox='', mapFit=null, nameLayer=null, mapResize=null, byAppearance=null;
 let renderedPanels=[],panelCleanups=[];
 const geoCache=new Map();
 function el(tag,text='',className=''){const node=document.createElement(tag);if(text)node.textContent=text;if(className)node.className=className;return node}
 function svg(tag,attrs={},text){const node=document.createElementNS(NS,tag);for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);if(text)node.textContent=text;return node}
 function button(text,handler){const b=el('button',text,'button quiet');b.type='button';b.addEventListener('click',handler);return b}
 function link(text,href){const a=el('a',text);a.href=href;a.target='_blank';a.rel='noopener noreferrer';return a}
 function official(text,href){try{const u=new URL(href);return u.protocol==='https:'&&(/(^|\.)gov\.tw$/.test(u.hostname)||u.href==='https://tcmb.culture.tw/zh-tw/detail?id=165709&indexCode=Culture_Object'||u.href==='https://www.epochtimes.com/b5/8/1/26/n1991637.htm'||u.href==='https://web.archive.org/web/20250322013558/https://www.epochtimes.com/b5/8/1/26/n1991637.htm'||['electionsarchive.com','zh.wikipedia.org','jestw.nccu.edu.tw','vote.nccu.edu.tw','votetw.com','stat.nuk.edu.tw','tw.news.yahoo.com','www.taiwanvotes.tw','taiwanvotes.tw','mil.news.sina.com.cn','news.tvbs.com.tw','www.cna.com.tw'].includes(u.hostname))?link(text,u.href):el('span')}catch{return el('span')}}
 function select(id,label,opts,chosen,handler){
  const l=el('label',label,'label');l.htmlFor=id;const s=el('select');s.id=id;
  s.replaceChildren(...opts.map(([v,t])=>new Option(t,v)));
  s.value=String(chosen??'');s.disabled=opts.length===0;s.onchange=()=>handler(s.value);
  if(opts.length===1&&['byElectionElectorate','byElectionCandidate','byElectionParty'].includes(id)){l.hidden=true;s.hidden=true;}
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
 function drawVillageReference(rows,candidates,reference,contestId,grouped=false){
  const wrap=el('section','','by-village-reference'),detail=el('p','','data-help');detail.hidden=true;
  const panels=core.villageReferencePanels(contestId,rows),mapGroup=el('div','','by-village-reference-panes'),mapById=new Map();
  mapGroup.classList.toggle('is-split',panels.length>1);
  for(const panel of panels){
   const bounds=[Math.min(...panel.rows.map(r=>r.shape.box[0])),Math.min(...panel.rows.map(r=>r.shape.box[1])),Math.max(...panel.rows.map(r=>r.shape.box[2])),Math.max(...panel.rows.map(r=>r.shape.box[3]))],w=bounds[2]-bounds[0],h=bounds[3]-bounds[1],pad=Math.max(w,h)*.04;
   const map=svg('svg',{viewBox:[bounds[0]-pad,bounds[1]-pad,w+2*pad,h+2*pad].join(' '),role:'group','aria-label':(panel.title?panel.title+' · ':'')+(grouped?'补选整组合报历史参考地图':'补选村里领先候选人历史参考地图'),[grouped?'data-by-combined-reference':'data-by-village-reference']:'','data-reference-pane':panel.id});
   const pane=el('section');if(panel.title)pane.append(el('h4',panel.title));pane.append(map);mapGroup.append(pane);
   for(const row of panel.rows)mapById.set(row.shape.id,map);
  }
  const legend=el('ul','','by-village-reference-key'),tallies=new Map(),paths=[];
  detail.dataset[grouped?'byCombinedDetail':'byVillageDetail']='';detail.setAttribute('role','status');
  let current=0;
  const colorFor=k=>k==='tie'?'#a9a0af':k==='zero'?'#e3e7e4':party(candidates[k].party).color;
  const labelFor=k=>k==='tie'?'并列领先':k==='zero'?'无有效票':n(candidates[k].name)+'（'+partyName(candidates[k].party)+'）';
  const activate=(i,focus=false)=>{
   if(i<0||i>=rows.length)return;
   paths[current].setAttribute('tabindex','-1');paths[current].classList.remove('is-active');current=i;paths[i].setAttribute('tabindex','0');paths[i].classList.add('is-active');if(focus)paths[i].focus();
   const r=rows[i].unit,v=r.turnout;
   detail.hidden=false;detail.textContent=n(r.townNameAsPrinted)+' · '+n(r.villageNameAsPrinted)+'：'+r.ballotVotes.map((x,j)=>n(candidates[j].name)+' '+fmt(x)+' 票（'+rate(v.valid?100*x/v.valid:null)+'）').join('；')+'。选举人数 '+fmt(v.electorate)+'，实投 '+fmt(v.ballots)+'，有效票 '+fmt(v.valid)+'，无效票 '+fmt(v.invalid)+'。';
  };
  rows.forEach((r,i)=>{
   const k=r.leaders.length===1?r.leaders[0]:r.leaders.length?'tie':'zero',text=n(r.unit.townNameAsPrinted)+' · '+n(r.unit.villageNameAsPrinted)+'：'+labelFor(k);
   tallies.set(k,(tallies.get(k)||0)+1);
   const p=svg('path',{d:r.shape.d,fill:colorFor(k),'fill-rule':'evenodd',stroke:'#f8faf7','stroke-width':'.8','vector-effect':'non-scaling-stroke',role:'button',tabindex:i===0?0:-1,'aria-label':text,[grouped?'data-reference-group':'data-reference-village']:r.shape.id});
   p.append(svg('title',{},text));p.onclick=()=>activate(i,true);p.onfocus=()=>{if(current!==i||!p.classList.contains('is-active'))activate(i)};
   p.onkeydown=e=>{const k=e.key;if(['Enter',' ','ArrowRight','ArrowDown','ArrowLeft','ArrowUp','Home','End'].includes(k)){e.preventDefault();activate(k==='Home'?0:k==='End'?rows.length-1:k.startsWith('Arrow')?(i+(k==='ArrowRight'||k==='ArrowDown'?1:rows.length-1))%rows.length:i,true)}};
   paths.push(p);mapById.get(r.shape.id).append(p);
  });
  // Use the same geometry-aware, collision-free printed place names as the
  // regular village view; never add a label to an unmatched historic shape.
  const updateReferenceNames=()=>{
   if(!mapGroup.isConnected)return;
   for(const panel of panels){
    const map=mapById.get(panel.rows[0]?.shape.id);if(!map)continue;
    map.querySelector('[data-by-village-labels]')?.remove();
    if($('showLabels')?.checked===false)continue;
    const box=map.getAttribute('viewBox').split(/\s+/).map(Number),rect=map.getBoundingClientRect(),scale=Math.min((rect.width||420)/box[2],(rect.height||320)/box[3]);
    if(!(scale>0))continue;
    const layer=svg('g',{'data-by-village-labels':'','pointer-events':'none'}),font=11/scale,used=[];
    const ordered=[...panel.rows].sort((a,b)=>(a.shape.box[2]-a.shape.box[0])*(a.shape.box[3]-a.shape.box[1])-(b.shape.box[2]-b.shape.box[0])*(b.shape.box[3]-b.shape.box[1]));
    for(const row of ordered){
     const f=row.shape,text=n(grouped?f.name:row.unit.villageNameAsPrinted),[x,y]=geometryLabel(f),w=(Array.from(text).length+.6)*font,h=font*1.45;
     if(!text||f.box[2]-f.box[0]<w*.75||f.box[3]-f.box[1]<h*.75)continue;
     const b=[x-w/2,y-h/2,x+w/2,y+h/2];
     if(b[0]<box[0]||b[1]<box[1]||b[2]>box[0]+box[2]||b[3]>box[1]+box[3]||used.some(a=>leaderOverlap(a,b)))continue;
     used.push(b);layer.append(svg('text',{x,y,'font-size':font,'font-weight':650,'text-anchor':'middle','dominant-baseline':'middle',fill:'#234738',stroke:'#fff','stroke-width':font*.27,'paint-order':'stroke','stroke-linejoin':'round','data-by-village-label':f.id},text));
    }
    map.append(layer);
   }
  };
  let labelFrame=0;const scheduleReferenceNames=()=>{if(!labelFrame)labelFrame=requestAnimationFrame(()=>{labelFrame=0;updateReferenceNames()})};
  scheduleReferenceNames();if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(()=>{if(!mapGroup.isConnected){observer.disconnect();return}scheduleReferenceNames()});observer.observe(mapGroup)}
  for(const [k,count] of tallies){const li=el('li'),swatch=el('span');swatch.style.backgroundColor=colorFor(k);swatch.setAttribute('aria-hidden','true');li.append(swatch,el('span',labelFor(k)+'：'+fmt(count)+(grouped?' 组':' 里')));legend.append(li)}
  const source=el('p','历史参考边界 '+reference.version+'。仅供定位，非投票日法定界线。'+(grouped?(reference.scopeBasis==='official-form8'?'依据当届开票原表，使用整组完整统计；色彩仅表示合报范围领先，不代表组内单村里得票或正式当选。':'按当届设所公告合并同组参考地图；色彩表示整组合报领先，不代表组内任何单里独立得票或正式当选。'):'色彩表示村里领先，不代表正式当选。'),'data-help');
  if(reference.sourceUrl==='https://github.com/g0v/twgeojson/blob/85212c5cff73b706730e624024120b134c15f861/json/twVillage1982.topo.json'){
   source.append(' 图资：',link('运研所旧制村里图（g0v 开放镜像）',reference.sourceUrl),'。');
  }else if(reference.separateTownReference){
   source.append(' 竹南镇：',link('运研所旧制村里图（g0v 开放镜像）','https://github.com/g0v/twgeojson/blob/85212c5cff73b706730e624024120b134c15f861/json/twVillage1982.topo.json'),'；其余乡镇：',official('内政部历史村里界','https://data.gov.tw/dataset/130549'),'。两个版本不叠合。');
  }else source.append(' 图资：',official(reference.sourceLabel||'内政部地政司',reference.sourceUrl||'https://data.gov.tw/dataset/130549'),'；Kaz9487/tw-election-atlas 简化转制，',official('政府资料开放授权条款第1版','https://data.gov.tw/license'),'。');
  const info=el('details','','village-source-info');info.append(el('summary','图资来源'),source);wrap.append(el('h3',grouped?'跨村里合报参考地图':'村里得票参考地图'),el('span','历史参考边界 · 非投票日法定界线','village-boundary-badge'),mapGroup,legend,detail,info);return wrap;
 }
 function printedVillageTable(contest,town){
  const options={"by:legislative:2013-01-26:台中市:2":{"file":"assets/historical-by-election-returns/2013-taichung-d2-village-results.json","count":92},"by:legislative:2010-02-27:嘉義县:2":{"file":"assets/historical-by-election-returns/2010-chiayi-d2-village-results.json","count":178},"by:legislative:2023-01-08:台北市:3":{"file":"assets/historical-by-election-returns/2023-taipei-d3-village-tabulation.json","count":62},"by:legislative:2015-02-07:南投县:2":{"file":"assets/historical-by-election-returns/2015-nantou-d2-village-results.json","count":142},"by:legislative:2015-02-07:台中市:6":{"file":"assets/historical-by-election-returns/2015-taichung-d6-village-results.json","count":72},"by:legislative:2015-02-07:彰化县:4":{"file":"assets/historical-by-election-returns/2015-changhua-d4-village-results.json","count":164},"by:legislative:2019-03-16:新北市:3":{"file":"assets/historical-by-election-returns/2019-new-taipei-d3-village-results.json","count":103},"by:legislative:2019-03-16:彰化县:1":{"file":"assets/historical-by-election-returns/2019-changhua-d1-village-results.json","count":119},"by:legislative:2019-03-16:台南市:2":{"file":"assets/historical-by-election-returns/2019-tainan-d2-village-results.json","count":179},"by:legislative:2019-03-16:金门县:all":{"file":"assets/historical-by-election-returns/2019-kinmen-village-results.json","count":37},"by:legislative:2019-01-27:台北市:2":{"file":"assets/historical-by-election-returns/2019-taipei-d2-village-results.json","count":63},"by:legislative:2011-03-05:台南市:4":{"file":"assets/historical-by-election-returns/2011-tainan-d4-village-results.json","count":99},"by:legislative:2011-03-05:高雄市:4":{"file":"assets/historical-by-election-returns/2011-kaohsiung-d4-village-results.json","count":72},"by:legislative:2009-09-26:云林县:2":{"file":"assets/historical-by-election-returns/2009-yunlin-d2-village-results.json","count":178},"by:legislative:2022-01-09:台中市:2":{"file":"assets/historical-by-election-returns/2022-taichung-d2-village-results.json","count":90},"by:legislative:2023-03-04:南投县:2":{"file":"assets/historical-by-election-returns/2023-nantou-d2-village-results.json","count":143}};
  Object.assign(options,{"by:legislative:2009-12-05:南投县:1":{"file":"assets/historical-by-election-returns/2009-nantou-d1-village-results.json","count":117,"partial":true},"by:legislative:2010-02-27:花蓮县:all":{"file":"assets/historical-by-election-returns/2010-hualien-village-results.json","count":171,"partial":true}});
  Object.assign(options,{"by:legislative:2015-02-07:苗栗县:2":{"file":"assets/historical-by-election-returns/2015-miaoli-d2-village-results.json","count":140,"partial":true},"by:legislative:2015-02-07:屏东县:3":{"file":"assets/historical-by-election-returns/2015-pingtung-d3-village-results.json","count":148,"partial":true}});
  Object.assign(options,{"by:legislative:2010-02-27:新竹县:all":{"file":"assets/historical-by-election-returns/2010-hsinchu-county-village-results.json","count":184,"partial":true}});
  Object.assign(options,{"by:legislative:2006-03-11:嘉义市:all":{"file":"assets/historical-by-election-returns/2006-chiayi-city-village-results.json","count":108,"workbook":true}});
  Object.assign(options,{"by:legislative:2010-02-27:桃園县:3":{"file":"assets/historical-by-election-returns/2010-taoyuan-d3-village-results.json","count":73}});
  Object.assign(options,{"by:legislative:2010-01-09:桃園县:2":{"file":"assets/historical-by-election-returns/2010-01-09-taoyuan-d2-village-results.json","count":93,"partial":true},"by:legislative:2010-01-09:台中县:3":{"file":"assets/historical-by-election-returns/2010-01-09-taichung-county-d3-village-results.json","count":64}});
  Object.assign(options,{"by:legislative:2010-01-09:台东县:all":{"file":"assets/historical-by-election-returns/2010-01-09-taitung-village-results.json","count":110,"partial":true}});
  Object.assign(options,{"by:legislative:2009-03-28:台北市:6":{"file":"assets/historical-by-election-returns/2009-03-28-taipei-d6-village-results.json","count":53}});
  Object.assign(options,{"by:legislative:2009-03-14:苗栗县:1":{file:"assets/historical-by-election-returns/2009-miaoli-d1-village-results.json",count:130}});
  Object.assign(options,{"by:township:2025-02-15:台东县:兰嶼鄉":{"file":"assets/historical-by-election-returns/2025-02-15-lanyu-village-results.json","count":4,"office":"township","ballot":"regional"},"by:council:2024-06-01:台东县:16":{"file":"assets/historical-by-election-returns/2024-06-01-lanyu-village-results.json","count":4,"office":"council","ballot":"mountain"}});
  Object.assign(options,{"by:township:2024-04-13:台东县:大武鄉":{"file":"assets/historical-by-election-returns/2024-04-13-dawu-village-results.json","count":5,"office":"township","ballot":"regional"}});
  Object.assign(options,{"by:council:2020-09-05:澎湖县:3":{"file":"assets/historical-by-election-returns/2020-09-05-baisha-village-results.json","count":15,"office":"council","ballot":"regional"}});
  Object.assign(options,{"by:council:2008-04-12:澎湖县:3":{"file":"assets/historical-by-election-returns/2008-04-12-baisha-verified-village-results.json","count":15,"office":"council","ballot":"regional"},"by:township:2024-07-27:屏东县:長治鄉":{"file":"assets/historical-by-election-returns/2024-07-27-changzhi-verified-village-results.json","count":16,"office":"township","ballot":"regional"},"by:township:2024-04-13:苗栗县:苗栗市":{"file":"assets/historical-by-election-returns/2024-04-13-miaoli-verified-village-results.json","count":28,"office":"township","ballot":"regional"},"by:township:2024-04-13:云林县:虎尾鎮":{"file":"assets/historical-by-election-returns/2024-04-13-huwei-verified-village-results.json","count":29,"office":"township","ballot":"regional"}});
  Object.assign(options,{"by:council:2024-04-13:宜兰县:4":{"file":"assets/historical-by-election-returns/2024-04-13-yilan-council-verified-village-results.json","count":16,"office":"council","ballot":"regional"},"by:council:2024-06-01:新竹县:7":{"file":"assets/historical-by-election-returns/2024-06-01-hsinchu-council-verified-village-results.json","count":12,"office":"council","ballot":"regional"}});
  Object.assign(options,{"by:council:2024-04-13:台中市:15":{"file":"assets/historical-by-election-returns/2024-04-13-taichung-verified-village-results.json","count":2,"office":"council","ballot":"plains","partial":true},"by:township:2024-04-13:云林县:麥寮鄉":{"file":"assets/historical-by-election-returns/2024-04-13-mailiao-verified-village-results.json","count":13,"office":"township","ballot":"regional"},"by:township:2025-01-18:南投县:草屯鎮":{"file":"assets/historical-by-election-returns/2025-01-18-caotun-verified-village-results.json","count":27,"office":"township","ballot":"regional"}});
  Object.assign(options,{"by:mayor:2020-08-15:高雄市:all":{"file":"assets/historical-by-election-returns/2020-08-15-kaohsiung-village-partial.json","count":891,"office":"mayor","ballot":"regional","publicationStatus":"official-cec-database-village-results"}});
  Object.assign(options,{"by:township:2023-10-21:桃園市:復興區":{"file":"assets/historical-by-election-returns/2023-10-21-fuxing-village-results.json","count":10,"office":"township","ballot":"regional"}});
  Object.assign(options,{"by:township:2023-08-05:彰化县:北斗鎮":{"file":"assets/historical-by-election-returns/2023-08-05-beidou-verified-village-results.json","count":15,"office":"township","ballot":"regional"},"by:township:2023-06-18:花蓮县:富里鄉":{"file":"assets/historical-by-election-returns/2023-06-18-fuli-verified-village-results.json","count":13,"office":"township","ballot":"regional"},"by:township:2025-01-11:屏东县:新埤鄉":{"file":"assets/historical-by-election-returns/2025-01-11-xinpi-verified-village-results.json","count":7,"office":"township","ballot":"regional"}});
  Object.assign(options,{"by:legislative:2019-01-27:台中市:5":{"file":"assets/historical-by-election-returns/2019-01-27-taichung-d5-verified-village-results.json","count":78,"office":"legislative","ballot":"regional"}});
  Object.assign(options,{"by:township:2020-08-22:屏东县:恆春鎮":{"file":"assets/historical-by-election-returns/2020-08-22-hengchun-village-results.json","count":17,"office":"township","ballot":"regional","scopeRollup":true}});
  Object.assign(options,{"by:township:2020-07-11:屏东县:崁頂鄉":{"file":"assets/historical-by-election-returns/2020-07-11-kanding-village-results.json","count":8,"office":"township","ballot":"regional","scopeRollup":true}});
  const proof=options[contest?.id];if(!proof)return null;
  const block=el('details','','region-trend-disclosure');
  block.id='byElectionPrintedVillageReturns';
  const content=el('div'),sourceUrl=proof.file,reference=core.villageReference(contest.id);
  block.append(el('summary',(reference?'查看村里地图、得票与统计':'查看村里得票与统计')+(town?' · '+townLabel(town):'')),content);
  let busy=false,loaded=false;
  async function load(){
   if(busy||loaded)return;
   busy=true;content.setAttribute('aria-busy','true');content.replaceChildren(el('p','正在载入官方村里票表…','data-help'));
   try {
    const res=await fetch(sourceUrl);if(!res.ok)throw Error('票表载入失败');
    const data=await res.json();
    if(data.contestId!==contest.id||data.date!==contest.date||data.mapRenderable!==false||
       (proof.office&&(contest.office!==proof.office||contest.electorate!==proof.ballot||data.office!==proof.office||data.ballot!==proof.ballot))||
       !(proof.publicationStatus?[proof.publicationStatus]:proof.partial?['official-form8-partial-village-results','official-cec-database-partial-village-results']:['official-printed-village-download-only','official-form8-village-results', 'official-cec-database-village-results','official-cec-workbook-village-results']).includes(data.publicationStatus)||!Array.isArray(data.units)||data.units.length!==proof.count||
       !Array.isArray(data.ballotOrder)||data.ballotOrder.length!==contest.candidates.length||
       !data.ballotOrder.every((b,i)=>b.number===contest.candidates[i]?.number&&n(b.name)===n(contest.candidates[i]?.name)))throw Error('村里票表与场次不符');
    if(!block.isConnected)return;
    const rows=data.units.filter(u=>!town||n(u.townNameAsPrinted)===n(town.name));
    const headers=['乡镇市区','村里',...data.ballotOrder.map(b=>n(b.name)+'（得票／得票率）'),'领先候选人','选举人数','实投人数','有效票','无效票','投票率'];
    const note=el('p',(proof.partial?'部分村里结果，仅列可独立核实的村里，不列跨村里合报及受影响的村里。':(proof.workbook?'按当届官方工作簿及村里名录汇总。':proof.scopeRollup?'按官方原表和当届辖里公告汇总。':'官方原表村里统计。'))+' 当前范围 '+fmt(rows.length)+' 个村里。当届准确边界待核，仅提供票表，不为村里地图着色。','data-help');
    note.append(' · ',official('官方原表',data.source.catalog||data.source.url));
    if(proof.scopeRollup&&data.source.scopeNotice?.url)note.append(' · ',official('当届辖里公告',data.source.scopeNotice.url));
    const view=table(headers,rows.map(u=>{
     const v=u.turnout,votes=u.ballotVotes,top=Math.max(...votes);
     const leading=top>0?data.ballotOrder.filter((_,i)=>votes[i]===top).map(x=>n(x.name)).join('、'):'—';
     return [n(u.townNameAsPrinted),n(u.villageNameAsPrinted),
      ...votes.map(x=>fmt(x)+'／'+rate(v.valid>0?100*x/v.valid:null)),leading,
      fmt(v.electorate),fmt(v.ballots),fmt(v.valid),fmt(v.invalid),rate(v.electorate>0?100*v.ballots/v.electorate:null)];
    }));
    view.setAttribute('aria-label','村里得票与投票统计');
    content.replaceChildren(note,view);loaded=true;
    const legacy=core.legacyVillageReportReference(contest.id);
    if(legacy&&(!town||n(town.name)===n('楊梅鎮'))){
     try{
      const response=await fetch(legacy+'?v=b61529c12ef2');if(!response.ok)throw Error('旧里名表读取失败');
      const extra=core.legacyVillageReport(await response.json(),contest,data);
      if(!extra)throw Error('旧里名票表与场次不符');
      if(!block.isConnected)return;
      const heading=el('h3','分设前原印旧里名票表');
      const info=el('p','设所公告与开票表仍使用分设前旧里名。以下数字是分设前完整辖邻的原印得票；不计入独立村里，不拆票。已核历史参考范围按整组着色，富冈／富丰、三湖／头湖两组原图拓扑待核，不着色。','data-help');
      info.append(' · ',official('当届原表与设所公告',extra.source));
      const t=table(['原印旧里名',...extra.ballotOrder.map(b=>n(b.name)+'（票）'),'选举人数','实投人数','有效票','无效票'],extra.rows.map(r=>[n(r.labelAsPrinted),...r.ballotVotes.map(v=>fmt(v)),...[r.turnout.electorate,r.turnout.ballots,r.turnout.valid,r.turnout.invalid].map(v=>fmt(v))]));
      t.setAttribute('aria-label','原印旧里名范围得票与投票统计');content.append(heading,info,t);
      const ref=core.legacyVillageMapReference(contest.id);
      if(ref){
       try{
        const geoResponse=await fetch(ref.file+'?v='+ref.sha256.slice(0,12));if(!geoResponse.ok)throw Error('旧里组参考图读取失败');
        const joined=core.legacyVillageMapRows(extra,contest,data,await geoResponse.json());if(!joined)throw Error('旧里组成员核验失败');
        if(block.isConnected)content.append(drawVillageReference(joined,contest.candidates,ref,contest.id,true));
       }catch{if(block.isConnected)content.append(el('p','旧里组合报参考地图暂未载入；六组原印票表保留。','data-help'))}
      }

     }catch{if(block.isConnected)content.append(el('p','原印旧里名票表暂时无法载入；独立村里票表不受影响。','data-help'))}
    }
    if(core.combinedVillageCount(contest.id)){
     try{
      const response=await fetch('assets/by-election-combined-village-returns.json?v=20261224-four-whole-groups-v1');
      if(!response.ok)throw Error('合报资料读取失败');
      const grouped=core.combinedVillageCase(await response.json(),contest);
      if(!grouped)throw Error('合报资料与场次不符');
      const selected=grouped.groups.filter(r=>!town||n(r.town)===n(town.name));
      if(!block.isConnected)return;
      if(selected.length){
       const heading=el('h3','原表跨村里合报');
       const info=el('p',grouped.groupReference?.derivedGroupCount?'以下原表合报仅是该合报所的统计，不代表整个跨村里范围的完整得票；下方另列完整合计及参考地图，票数与统计不拆分。':grouped.groupReference?'以下是原表合报，票数与统计不拆分。不计入上方单村里行数；只按整组合报范围着色，不用于单村里着色。':'以下是原表合报，票数与统计不拆分。不计入上方单村里行数，不用于地图着色。','data-help');
       info.append(' · ',official(grouped.scopeNotice?'当届设所范围公告':'当届开票原表',grouped.scopeNotice||grouped.form8),' · ',official('官方选举资料库','https://data.gov.tw/dataset/13119'));
       const result=table(['乡镇市区','原表合报范围',...grouped.ballotOrder.map(b=>n(b.name)+'（票）'),'选举人数','实投人数','有效票','无效票'],selected.map(r=>[n(r.town),n(r.printedGroup),...r.ballotVotes.map(v=>fmt(v)),...[r.turnout.electorate,r.turnout.ballots,r.turnout.valid,r.turnout.invalid].map(v=>fmt(v))]));
       result.setAttribute('aria-label','跨村里合报得票与投票统计');
       content.append(heading,info,result);
       if(grouped.groupReference){
        try{
         const ref=grouped.groupReference,response=await fetch(ref.file+'?v='+ref.sha256.slice(0,12));
         if(!response.ok)throw Error('合报参考图读取失败');
         const joined=core.combinedVillageReferenceRows(grouped,await response.json());
         if(!joined)throw Error('合报成员核验失败');
         const visible=town?joined.filter(r=>n(r.unit.townNameAsPrinted)===n(town.name)):joined;
         if(block.isConnected&&visible.length){
          const expanded=visible.filter(r=>r.unit.derivedWholeGroup);
          if(expanded.length){const h=el('h3','跨村里完整合计（不拆票）'),p=el('p','纳入同一范围的原表合报及其他原报投开票所，完整覆盖该组。原印合报数保留在上表；完整合计不重复加计原印合报，也不推算任何单村票数。','data-help'),t=table(['乡镇市区','完整组范围',...grouped.ballotOrder.map(b=>n(b.name)+'（票）'),'选举人数','实投人数','有效票','无效票'],expanded.map(({unit:r})=>[n(r.townNameAsPrinted),n(r.villageNameAsPrinted),...r.ballotVotes.map(v=>fmt(v)),...[r.turnout.electorate,r.turnout.ballots,r.turnout.valid,r.turnout.invalid].map(v=>fmt(v))]));t.setAttribute('aria-label','跨村里完整合计得票与投票统计');content.append(h,p,t);}
          content.append(drawVillageReference(visible,contest.candidates,ref,contest.id,true));
         }
        }catch{if(block.isConnected)content.append(el('p','跨里合报参考图暂未载入；合报原表及单村里地图不受影响。','data-help'))}
       }
      }
     }catch{if(block.isConnected)content.append(el('p','跨村里合报暂未载入；单村里票表不受影响。','data-help'))}
    }
    if(reference&&reference.returns===sourceUrl){
     try{
      const shapeResponse=await fetch(reference.file+'?v='+reference.sha256.slice(0,12));
      if(!shapeResponse.ok)throw Error('图资读取失败');
      const joined=core.villageReferenceRows(data,await shapeResponse.json());
      if(!joined)throw Error('图资与原票表对应失败');
      const visual=town?joined.filter(r=>n(r.unit.townNameAsPrinted)===n(town.name)):joined;
      if(!block.isConnected)return;
      if(visual.length){
       const panel=drawVillageReference(visual,contest.candidates,reference,contest.id);
       note.firstChild.textContent=(proof.workbook?'按当届官方工作簿及村里名录汇总。':proof.scopeRollup?'按官方原表和当届辖里公告汇总。':'官方原表村里统计。')+'当前范围 '+fmt(rows.length)+' 个村里；下图为历史参考，不是投票日法定边界。'+(reference.withheldTown&&!town?' 仅为 '+fmt(visual.length)+' 个村里着色；'+n(reference.withheldTown)+'的票表在下方保留，历史范围待核，不着色。':'');
       if(reference.partialCoverage)note.firstChild.textContent='部分村里结果。当前范围 '+fmt(rows.length)+' 个已核独立村里；下图为历史参考，不是投票日法定边界。没有独立票表的范围不着色，不推算票数。';
       if(reference.combinedOnlyTown){
        const limited=!town||n(town.name)===n(reference.combinedOnlyTown);
        note.firstChild.textContent='部分村里结果。当前范围 '+fmt(rows.length)+' 个村里；下图为历史参考，不是投票日法定边界。'+(limited?' '+n(reference.combinedOnlyTown)+'的'+reference.combinedOnlyVillages.map(n).join('、')+'有原表合报，分别的完整票数未核实，不作独立村里着色；整组地图另列。':'');
       }
       if(reference.uncoloredTowns){
        note.firstChild.textContent='部分村里结果。当前范围 '+fmt(rows.length)+' 个村里；下图为历史参考，不是投票日法定边界。'+(!town?' '+reference.uncoloredTowns.map(n).join('、')+'缺完整的独立村里票表，不作单村里着色；整组地图另列。':'');
       }
       if(reference.withheldVillages){
        const pending=reference.withheldVillages.filter(([t])=>!town||n(t)===n(town.name));
        note.firstChild.textContent='部分村里结果。当前范围 '+fmt(rows.length)+' 个村里；下图为历史参考，不是投票日法定边界。'+(pending.length?' '+pending.map(([t,v])=>n(t)+n(v)).join('、')+(core.combinedVillageCount(contest.id)?'尚无可核对的独立票表，不作独立村里着色；整组地图另列，不拆票。':'尚无可核对的独立票表，不着色；不根据参考地名拆分或归票。'):'');
       }
       if(reference.withheldSourceRows){
        note.firstChild.textContent='部分村里结果。当前范围 '+fmt(rows.length)+' 个村里；下图为历史参考，不是投票日法定边界。仅显示已经按原表名称及代码核实的独立票表，原表合报或范围未确定部分不着色、不拆票。';
       }
       const tableOnly=reference.tableOnlyVillages?.filter(([t])=>!town||n(t)===n(town.name));
       if(tableOnly?.length)note.append(' '+tableOnly.map(([t,v])=>n(t)+n(v)).join('、')+'尚无可对应的旧界，仅列票表，不着色。');
       content.insertBefore(panel,view);
      }else if(town&&reference.uncoloredTowns?.some(x=>n(x)===n(town.name))){
       note.firstChild.textContent=n(town.name)+'缺完整的独立村里票表，不绘制单村里着色；可查看乡镇总计、原表合报及整组地图。';
      }else if(reference.withheldTown&&town&&n(town.name)===n(reference.withheldTown)){
       note.firstChild.textContent='官方原表村里统计。当前范围 '+fmt(rows.length)+' 个村里；历史范围待核，'+n(reference.withheldTown)+'仅列票表，暂不着色。';
      }
     }catch{if(block.isConnected)note.append(' 历史参考图暂不可用；下方票表不受影响。')}
    }
   }catch{
    content.replaceChildren(el('p','村里票表暂时无法载入，选区及乡镇结果仍可查看。','data-help'),button('重试村里票表',load));
   }finally{busy=false;content.removeAttribute('aria-busy')}
  }
  block.addEventListener('toggle',()=>{if(block.open)void load()});
  return block;
 }
 // An explicit archive year is never silently replaced by the latest known year.
 function requestedYear(value,availableYears){
  const y=Number(value);return Number.isInteger(y)&&y>=1000&&y<=9999?y:(availableYears[0]||null);
 }
 function restoreArchiveScope(context,batch,lookup){
  const selected=batch.find(c=>c.id===lookup),requestedId=context.id;
  context.id=selected?.id||'';
  context.scopeNotice=requestedId&&!selected?'链接中的补选场次未在所选年份及类别目录中找到，以下仅显示当前范围已收录的资料。':'';
  if(selected&&context.office==='council'&&context.electorate!=='all'&&context.electorate!==(selected.electorate||'unknown'))context.electorate=selected.electorate||'unknown';
  context.county=n(context.county);
  if(selected&&context.county&&context.county!==n(selected.county))context.county=n(selected.county);
  // A missing county is an unverified scope, not permission to show every county.
  context.town=townRows(selected).find(t=>n(t.name)===n(context.town))?.name||'';
  return selected;
 }
 function reconcileMapFilters(context,selected,batch){
  if(context.metric==='party'){context.party='';context.candidate='';return}
  const records=(selected?[selected]:batch).flatMap(c=>candidateRows(c)||[]);
  if(context.party&&!records.some(r=>partyName(r.party)===context.party))context.party='';
  if(context.party||!selected||!records.some(r=>n(r.name)===context.candidate))context.candidate='';
 }
 const route=()=>ctx&&({mode:'history',office:ctx.office,year:ctx.year,nature:'by-election',electorate:ctx.office==='council'?ctx.electorate:undefined,byContest:ctx.id||undefined,byTown:ctx.town||undefined,level:ctx.level||undefined,metric:ctx.metric,candidate:ctx.candidate||undefined,party:ctx.party||undefined,county:ctx.county||undefined,view:resultView});
 const notify=()=>window.dispatchEvent(new Event('site-route-change'));
 async function open(r,valid=()=>true,refresh=false){
  const token=++request;
  ctx={office:r.office,electorate:r.office==='council'&&Object.hasOwn(electorateLabels,r.electorate)?r.electorate:'all',year:Number(r.year)||null,id:r.byContest||'',town:r.byTown||'',level:r.byTown?'town':r.level||null,metric:['party','share','votes'].includes(r.metric)?r.metric:'party',candidate:r.candidate||'',party:r.party||'',county:r.county||'',data:null};resultView=r.view==='overview'?'overview':'candidates';searchText='';resultParty='';resultPage=0;
  $('historyOffice').value=r.office;$('historyNature').value='by-election';
  $('historyNatureBox').hidden=false;picker.hidden=false;pane.hidden=false;document.body.classList.add('by-election-mode');
  picker.replaceChildren();pane.replaceChildren(el('p','正在载入补选资料…','data-help'));graph=null;
  try{
   // Election returns are usable independently of map downloads and map initialization.
   const dataset=await window.HistoryLoader.loadByElectionData({refresh});
   if(token!==request||!valid())return;
   ctx.data=dataset;const availableYears=core.years(dataset,ctx.office);ctx.year=requestedYear(ctx.year,availableYears);
   const lookup=ctx.id==='by:township:2007-04-22:桃園县:蘆竹鄉'?'by:township:2007-04-21:桃園县:蘆竹鄉':ctx.id;
   const batch=core.contestsFor(dataset,ctx.office,ctx.year);
   restoreArchiveScope(ctx,batch,lookup);
   draw();
  }catch(error){
   if(token!==request||!valid())return;
   console.error('补选资料载入失败',error);
   const message=el('p',ctx?.data?'补选页面显示出现问题，请重试。':'补选资料暂时未能载入，请重试。','data-help');message.setAttribute('role','alert');
   const details=el('details','','data-help');details.append(el('summary','查看错误详情'),el('p',error?.message||String(error)));
   pane.replaceChildren(message,details,button('重试',()=>open(r,valid,true)));
  }
 }
 function close(){railCleanup?.();railCleanup=null;
  if(!ctx)return;if($('historyResultDialog')?.open)$('historyResultDialog').close();indexCleanup?.();indexCleanup=null;panelCleanups.splice(0).forEach(fn=>fn());renderedPanels=[];request++;drawToken++;ctx=null;graph=null;byAppearance=null;mapResize?.disconnect();picker.hidden=true;pane.hidden=true;
  picker.replaceChildren();pane.replaceChildren();document.body.classList.remove('by-election-mode');
  $('historyNature').value='regular';syncBorderControls();
 }
 function choose(id,town=''){if(!ctx)return;ctx.scopeNotice='';const changed=id!==ctx.id;ctx.id=id;ctx.town=town;if(changed){ctx.level=null;ctx.candidate='';ctx.party='';resultPage=0;resultParty=''}if(town)ctx.level='town';draw();window.dispatchEvent(new Event('site-route-commit'))}
 function laterServiceWitnesses(c){
  // Only independently re-opened later service statements. Never set 1999 candidate fields from these.
  if(c?.nature!=='by-election'||c.office!=='council'||c.county!=='屏东县'||c.date!=='1999-09-26'||c.status!=='catalog-only'||c.partial_candidate_returns?.rosterComplete!==false)return [];
  const proof=[{"id":"by:council:1999-09-26:屏东县:8","name":"潘裕隆","pr":561,"source":"https://eebulletin.cec.gov.tw/103/14%E5%B1%8F%E6%9D%B1%E7%B8%A3/02%E7%B8%A3%E8%AD%B0%E5%93%A1/%E5%B1%8F%E6%9D%B1%E7%B8%A3%E7%AC%AC08%E3%80%8109%E3%80%8110%E3%80%8111%E3%80%8112%E3%80%8113%E3%80%8114%E3%80%8115%E3%80%8116%E9%81%B8%E8%88%89%E5%8D%80.pdf#page=1","locator":"2014 公报 PDF 1页，第8区1号，候选人自报经历第1项","terms":"14、15、16、17","sha":"6a6c1865bdfc2758dcdce8d21cad523d72e6f2ca776cd57c8467c561a8683e0c","bytes":1503476},{"id":"by:council:1999-09-26:屏东县:7","name":"陳惠琴","pr":664,"source":"https://bulletin.cec.gov.tw/01%E9%81%B8%E8%88%89%E5%85%AC%E5%A0%B1/06%E7%B8%A3%E5%B8%82%E8%AD%B0%E5%93%A1/098%E5%B9%B4/23%E5%B1%8F%E6%9D%B1%E7%B8%A3/%E5%B1%8F%E6%9D%B1%E7%B8%A3%E7%AC%AC7%E9%81%B8%E8%89%89%E5%8D%80%E8%AD%B0%E5%93%A1.pdf#page=1","locator":"2009-12-05第17届选举公报第1页，第7选区2号经历栏","terms":"14、16","sha":"5b299bfc57cd72752b168e892fa90d7194114fa0613bb5425599710c472c12ef","bytes":1663265},{"id":"by:council:1999-09-26:屏东县:5","name":"楊嘉慶","pr":561,"source":"https://eebulletin.cec.gov.tw/103/14%E5%B1%8F%E6%9D%B1%E7%B8%A3/02%E7%B8%A3%E8%AD%B0%E5%93%A1/%E5%B1%8F%E6%9D%B1%E7%B8%A3%E7%AC%AC05%E3%80%8106%E3%80%8107%E9%81%B8%E8%88%89%E5%8D%80.pdf#page=1","locator":"2014 公报 PDF 1页，第5区5号，候选人自报经历第3项","terms":"14、16、17","sha":"175526d3db072319f0111f92590a32c73b592430097057d1897c9cf539150dd0","bytes":1152634}];
  return (c.partial_candidate_returns.rows||[]).flatMap(r=>{
   const a=r.laterServiceCorroboration,z=a?.independentReview,p=proof.find(v=>v.id===c.id&&v.name===r.name);
   return p&&r.incumbent===null&&r.number===null&&r.party===null&&r.votes===null&&a.scope==='later service only; not initial election result'&&a.researchPR===p.pr&&a.source===p.source&&a.locator===p.locator&&a.reportedTerms===p.terms&&z?.evidenceReport==='reports/research-handoffs/20261227-open-pr-423-561-664-original-replay.json'&&z.sha256===p.sha&&z.bytes===p.bytes&&z.pdfPage===1?[{name:r.name,terms:a.reportedTerms,source:a.source}]:[];
  });
 }
 function openMapResult(c,town=null){
  if(!ctx)return;const scopeChanged=c.id!==ctx.id||ctx.town!==(town?.name||'');
  const partial=!town&&c.partial_candidate_returns,rows=candidateRows(c,town)||partial?.rows||[],p=town?town.turnout:(c.turnout||c.partial_turnout),source=el('span');source.append(official('场次来源',c.source_url));const src=town?(town.ticketSource||c.town_result_source):c.result_source;if(src)source.append(' · ',official('候选人票表',src));if(!town&&c.candidate_bulletin_evidence)source.append(' · ',official('当届选举公报',c.candidate_bulletin_evidence.source));if(!town)for(const a of core.councilArchiveWitnessLinks(c))source.append(' · ',link(a.label,a.source));if(partial?.retrospectiveWinnerAdjudication)source.append(' · ',official('当选依据（回顾原件）',partial.retrospectiveWinnerAdjudication.resultSource));if(c.source_conflicts?.length)source.append(' · ',el('strong','存在来源票数差异，待核实'));
  const msg=[c.date+' · '+(partial?'已收录 '+rows.length+' 位候选人资料，完整票表待补':rows.length+' 位候选人 · 按得票数排序'),p?'选举人数 '+fmt(p.electorate)+' · 投票人数 '+fmt(p.ballots)+' · 有效票 '+fmt(p.valid)+' · 无效票 '+fmt(p.invalid)+' · 投票率 '+rate(p.reportedTurnoutPercent??(p.electorate>0&&Number.isFinite(p.ballots)?100*p.ballots/p.electorate:null))+' · 有效率 '+rate(p.ballots>0&&Number.isFinite(p.valid)?100*p.valid/p.ballots:null):'投票统计待补',town?'当地得票；当选依据原选区正式结果。':'',partialTown(town)?partialLabel(town):!c.turnout&&c.partial_turnout?(c.partial_turnout.originalReplay?'四项投票统计原年鉴已复验，完整候选票表待补。':'统计原表待核。'):'',c.result_source_status==='secondary-primary-pending'?'票表原件待核。':''].filter(Boolean).join(' · ');
  const townGroups=!town&&['legislative','council','mayor'].includes(c.office)?townRows(c).filter(tr=>!partialTown(tr)).map(tr=>{const p=tr.turnout;return{town:townLabel(tr),source:tr.ticketSource||c.town_result_source,profile:p?{registered_voters:p.electorate,ballots_cast:p.ballots,valid_votes:p.valid,invalid_votes:p.invalid,source_url:tr.profileSource}:null,rows:(candidateRows(c,tr)||[]).map(r=>({number:r.number,name:n(r.name),party:r.party?partyName(r.party):'—',votes:r.votes}))}}):undefined;
  History2022View.openByElectionResult({townGroups,title:region(c)+(town?' · '+townLabel(town):'')+' · '+c.date.slice(0,4)+'年 '+labels[c.office]+'补选结果',message:msg,sourceNode:source,rows:rows.map(r=>({number:r.number,name:n(r.name),gender:r.gender,incumbent:r.incumbent,party:r.party?partyName(r.party):'—',votes:r.votes,share:r.share,officialWinner:r.elected})),overview:()=>{resultView='overview';if(scopeChanged)choose(c.id,town?.name||'');else{draw();notify()}pane.querySelector('.by-election-results')?.scrollIntoView({block:'start'})},drilldown:!town&&townRows(c).length?()=>{ctx.id=c.id;if(ctx.county)ctx.county=n(c.county);ctx.level='town';ctx.town='';ctx.candidate='';ctx.party='';draw();notify()}:null,back:ctx.town||ctx.id||ctx.county?()=>{if(ctx.town)choose(ctx.id);else if(ctx.id&&ctx.level==='town'){ctx.level='district';draw();notify()}else{ctx.county='';choose('')}}:null,archive:()=>window.HistoryDiscovery?.openRegion(c.county,{office:c.office,ballot:c.electorate,town:town?.name||''})});
 }
 // Geographic scope copied from the matching regular-election archive, not from later district numbers.
 // Sources: assets/history-local-{1998,2002,2005,2009,2014,2018}.json;
 // the two 1994 matches use assets/history-local-1994-council.json.
 const councilScopes={"by:council:2007-01-27:澎湖县:3":{"year":2005,"towns":["白沙乡"],"electorate":"regional"},"by:council:2008-04-12:澎湖县:3":{"year":2005,"towns":["白沙乡"],"electorate":"regional"},"by:council:2020-09-05:新竹县:4":{"year":2018,"towns":["关西镇"],"electorate":"regional"},"by:council:2020-09-05:澎湖县:3":{"year":2018,"towns":["白沙乡"],"electorate":"regional"},"by:council:2019-10-26:花莲县:8":{"year":2018,"towns":["吉安乡","寿丰乡","新城乡","秀林乡","花莲市"],"electorate":"mountain"},"by:council:2016-06-25:屏东县:9":{"year":2014,"towns":["三地门乡","九如乡","盐埔乡","里港乡","高树乡"],"electorate":"mountain"},"by:council:2016-01-16:台东县:12":{"year":2014,"towns":["关山镇","池上乡","海端乡","鹿野乡"],"electorate":"mountain"},"by:council:2015-11-14:桃園市:12":{"year":2014,"towns":["观音区"],"electorate":"regional"},"by:council:2015-09-05:宜兰县:2":{"year":2014,"towns":["头城镇"],"electorate":"regional"},"by:council:2012-11-24:台东县:11":{"year":2009,"towns":["关山镇","池上乡","海端乡","鹿野乡"],"electorate":"mountain"},"by:council:2011-10-08:屏东县:15":{"year":2009,"towns":["恒春镇","满州乡","牡丹乡","车城乡"],"electorate":"mountain"},"by:council:2008-04-19:屏东县:14":{"year":2005,"towns":["枋山乡","狮子乡"],"electorate":"mountain"},"by:council:2007-12-22:台中市:7":{"year":2005,"towns":["东区","中区","北区","北屯区","南区","南屯区","西区","西屯区"],"electorate":"plains"},"by:council:2007-04-15:彰化县:9":{"year":2005,"towns":["二林镇","二水乡","伸港乡","北斗镇","员林镇","和美镇","埔心乡","埔盐乡","埤头乡","大城乡","大村乡","彰化市","永靖乡","溪州乡","溪湖镇","田中镇","田尾乡","社头乡","福兴乡","秀水乡","竹塘乡","线西乡","芬园乡","花坛乡","芳苑乡","鹿港镇"],"electorate":"plains"},"by:council:2004-07-17:高雄市:2":{"year":2002,"towns":["左营区","楠梓区"],"electorate":"regional"},"by:council:2004-07-17:高雄市:3":{"year":2002,"towns":["三民区"],"electorate":"regional"},"by:council:2004-07-17:高雄市:4":{"year":2002,"towns":["前金区","新兴区","苓雅区"],"electorate":"regional"},"by:council:2004-07-17:高雄市:5":{"year":2002,"towns":["前镇区","小港区"],"electorate":"regional"},"by:council:2004-07-17:高雄市:indigenous":{"year":2002,"towns":["三民区","前金区","前镇区","小港区","左营区","新兴区","旗津区","楠梓区","盐埕区","苓雅区","鼓山区"],"electorate":"indigenous"},"by:council:2003-12-27:台中市:7":{"year":2002,"towns":["东区","中区","北区","北屯区","南区","南屯区","西区","西屯区"],"electorate":"plains"},"by:council:2000-11-19:高雄市:indigenous":{"year":1998,"towns":["三民区","前金区","前镇区","小港区","左营区","新兴区","旗津区","楠梓区","盐埕区","苓雅区","鼓山区"],"electorate":"indigenous"},"by:council:2000-04-08:台东县:10":{"year":1998,"towns":["东河乡","卑南乡","延平乡","成功镇","长滨乡"],"electorate":"mountain"},"by:council:1999-09-26:屏东县:5":{"year":1998,"towns":["佳冬乡","南州乡","崁顶乡","林边乡"],"electorate":"regional"},"by:council:1999-09-26:屏东县:7":{"year":1998,"towns":["琉球乡"],"electorate":"regional"},"by:council:1999-09-26:屏东县:8":{"year":1998,"towns":["万丹乡","万峦乡","三地门乡","东港镇","九如乡","佳冬乡","内埔乡","南州乡","屏东市","崁顶乡","恒春镇","新园乡","新埤乡","春日乡","来义乡","枋寮乡","枋山乡","林边乡","泰武乡","满州乡","潮州镇","牡丹乡","狮子乡","玛家乡","琉球乡","盐埔乡","竹田乡","车城乡","里港乡","长治乡","雾台乡","高树乡","麟洛乡"],"electorate":"plains"},"by:council:1999-09-26:屏东县:9":{"year":1998,"towns":["三地门乡","九如乡","盐埔乡","里港乡","高树乡"],"electorate":"mountain"},"by:council:1999-06-26:台东县:2":{"year":1998,"towns":["卑南乡","延平乡"],"electorate":"regional"},"by:council:1999-04-17:台南县:8":{"year":1998,"towns":["南化乡","左镇乡","楠西乡","玉井乡"],"electorate":"regional"},"by:council:1997-01-19:屏东县:16":{"year":1994,"towns":["雾台乡"],"electorate":"mountain"},"by:council:1995-09-23:台东县:13":{"year":1994,"towns":["达仁乡","大武乡"],"electorate":"mountain"}};
 // CEC notice 1003150007, 2011-01-05: https://web.cec.gov.tw/api/file/40ef86f0-2ee0-4c53-ac7d-75642705b533.pdf
 const transitionalScopes={'台南市':['安平区','南区','东区'],'高雄市':['仁武区','鸟松区','大寮区','林园区']};
 function districtScopeTextSource(c){
  const d=c?.district_scope_notice,p=d?.partialTowns;
  if(c?.office!=='legislative'||c?.nature!=='by-election'||c?.electorate!=='regional'||!d||d.scopeType!=='official-text-only'||d.contestId!==c.id||d.pollDate!==c.date||d.seats!==c.seats||d.geometryCertified!==false||d.exactElectionDayBoundary!==false||d.actualVillageMappingVerified!==false||!/^https:\/\/web\.cec\.gov\.tw\/api\/file\/[a-f0-9-]+\.pdf#page=\d+$/.test(d.source||'')||!(/^[a-f0-9]{64}$/.test(d.sourceSha256||''))||!Array.isArray(d.fullTowns)||!d.fullTowns.length||!p||typeof p!=='object'||Array.isArray(p)||Object.values(p).some(v=>!Array.isArray(v)||!v.length||v.some(n=>typeof n!=='string'||!n.trim())))return null;
  const towns=[...d.fullTowns,...Object.keys(p)],actual=(c.town_results||[]).map(t=>t.name);
  return towns.every(t=>typeof t==='string'&&t.trim())&&new Set(towns).size===towns.length&&JSON.stringify(towns.slice().sort())===JSON.stringify(actual.slice().sort())?d.source:null;
 }

 const historicYear=d=>d<'2010-12-25'?2008:2012;
 async function areasFor(date){
  if(date>='2014-12-25')return data;
  const y=historicYear(date);
  return cached('areas:'+y,()=>HistoryPresidential.load(y).then(r=>HistoryPresidential.geometry(r,data,n,HistoryCore.mergePaths)));
 }
 async function countiesFor(date){return (await areasFor(date)).counties}
 function cached(key,fn){
  if(!geoCache.has(key))geoCache.set(key,Promise.resolve().then(fn).catch(e=>{geoCache.delete(key);throw e}));
  return geoCache.get(key);
 }
 const townKey=s=>HistoryPresidential.baseTown(n(s)).replace(/^乌丘$/,'乌坵');
 function findTown(areas,county,name){
  const matches=areas.towns.filter(t=>n(t.county)===n(county)&&townKey(t.name)===townKey(name));
  return matches.length===1?matches[0]:null;
 }
 function scopeShape(c,areas,names,coverageOnly=false){
  const towns=names.map(name=>findTown(areas,c.county,name));
  if(!towns.length||towns.some(t=>!t)||new Set(towns.map(t=>t.id)).size!==towns.length)return null;
  const box=bounds(towns),d=HistoryCore.mergePaths(towns.map(t=>t.d));
  const unresolved=towns.some(t=>HistoryCore.historicalBoundaryStatus(t)==='unresolved');
  return {d,box,name:c.district,county:c.county,coverageOnly,scopeNames:names,historicalBoundaryQuality:unresolved?'incomplete':'modern-outline'};
 }
 async function regional(c,county){
  if(c.electorate!=='regional')return null;
  // Before 2008 these recorded county-wide contests have no numbered district.
  if(c.term<=6&&c.districtNumber==null&&n(c.district)===n(c.county))return county;
  if(c.term===7&&c.date==='2011-03-05'&&c.districtNumber===4&&transitionalScopes[n(c.county)])
   return scopeShape(c,await areasFor(c.date),transitionalScopes[n(c.county)]);
  const ordinary={7:2008,8:2012,9:2016,10:2020,11:2024}[c.term];
  if(!ordinary||c.term===7&&c.date>='2010-12-25')return null;
  const fs=await cached('leg:'+ordinary,async()=>{
   const [shard,modern,villages]=await Promise.all([HistoryLegislative.load(ordinary),HistoryLegislative.loadMap(),HistoryLegislative.loadKaohsiungVillages(ordinary)]);
   const geo=HistoryLegislative.scopeGeometry(shard,data,n,HistoryCore.mergePaths,HistoryPresidential.modernCounty,HistoryPresidential.baseTown);
   return HistoryLegislative.periodSingleMemberGeometry(shard,modern,{...data,...geo,villages},n,HistoryCore.mergePaths,HistoryPresidential.modernCounty,HistoryPresidential.baseTown);
  });
  return fs.find(f=>n(f.county)===n(c.county)&&Number(f.number)===(c.districtNumber||1))||null;
 }
 // A county-wide regional constituency is not a numbered subdistrict.
 // Match the archived constituency identity, not the number of by-elections
 // in the current filter (one by-election can occur in a multi-district county).
 function countyWideLabel(c,f,county){
  if(!f||!county||c.electorate!=='regional')return false;
  if(c.office==='mayor')return true;
  if(c.office!=='legislative'&&c.office!=='council')return false;
  return (c.office==='legislative'&&c.districtNumber==null&&n(c.district)===n(c.county))||f===county||f.d===county.d;
 }
 async function shapeFor(c,countyShapes){
  const county=countyShapes.find(f=>n(f.county||f.name)===n(c.county));
  if(c.office==='mayor')return county;
  if(c.office==='township')return findTown(await areasFor(c.date),c.county,c.district);
  if(c.office==='legislative')return regional(c,county);
  // This dated official result names the entire single-town constituency.
  // Its outline is intentionally a labelled reference, not election-day survey geometry.
  if(c.id==='by:council:2004-02-21:宜兰县:2'&&c.electorate==='regional'&&c.scope_evidence?.townsOriginal?.length===1&&n(c.scope_evidence.townsOriginal[0])==='头城镇'&&c.town_scope_source==='https://web.cec.gov.tw/api/file/2c85cafd-a98a-4faa-98ad-b0a528c12717.pdf#page=1'){
   const outline=scopeShape(c,await areasFor(c.date),c.scope_evidence.townsOriginal);
   return outline?{...outline,publishedScopeReference:'头城镇'}:null;
  }
  const historic=councilScopes[c.id];
  if(historic)return scopeShape(c,await areasFor(c.date),historic.towns,historic.electorate!=='regional');
  if(c.geometry?.type==='council-town-coverage'&&c.geometry.year===2022){
   const doc=await cached('council-2022',async()=>{
    const res=await fetch('assets/history-council-districts-2022.json');
    if(!res.ok)throw Error('议员历史选区资料未载入');return res.json()
   });
   const row=doc.rows.find(r=>n(r.county)===n(c.county)&&r.number===c.districtNumber&&HistoryCore.identity(r.electorate)===c.electorate);
   if(!row?.scopeTowns?.length)return null;
   return scopeShape(c,await areasFor(c.date),row.scopeTowns,c.electorate!=='regional');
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
 function electedMark(elected,town){
  if(!elected)return '';
  const mark=el('img');
  mark.src='assets/elected-mark.png';mark.alt=town?'原选区当选':'当选';
  mark.width=18;mark.height=18;
  return mark;
 }
 function turnoutNode(t,town=false){
  if(!t)return el('p','投票统计待补。','data-help');
  const dl=el('dl','','by-election-stats');
  for(const [k,v] of [['选举人数',fmt(t.electorate)],['投票人数',fmt(t.ballots)],['有效票',fmt(t.valid)],['无效票',fmt(t.invalid)],['投票率',rate(Number.isFinite(t.reportedTurnoutPercent)?t.reportedTurnoutPercent:t.electorate&&Number.isFinite(t.ballots)?100*t.ballots/t.electorate:null)],['有效率',rate(t.ballots&&Number.isFinite(t.valid)?100*t.valid/t.ballots:null)]]){
   const cell=el('div');cell.append(el('dt',k),el('dd',v));dl.append(cell)
  }
  dl.setAttribute('aria-label',town?'当前乡镇投票统计':'场次投票统计');return dl;
 }
 function candidateRows(c,town){
  return core.candidateRows(town?{...c,candidates:town.candidates,turnout:town.turnout}:c);
 }
 function renderResult(c,town,selected=false,visibleRows=null){
  const result=el('section','','by-election-result');if(selected)result.id='byElectionResult';
  const title=el('h3');title.append(button(contestText(c)+(town?' · '+townLabel(town):''),()=>openMapResult(c,town)));result.append(title);result.dataset.byResultKey=town?.name||c.id;for(const [event,active] of [['pointerenter',true],['pointerleave',false]])result.addEventListener(event,()=>{for(const path of pane.querySelectorAll('[data-by-region]'))if(path.dataset.byRegion===result.dataset.byResultKey)path.classList.toggle('label-region-highlighted',active)});
  const source=el('p','','data-help');source.append(official('官方场次来源',c.source_url));
  const ticketSource=town?(town.ticketSource||c.town_result_source):c.result_source,profileSource=town?(town.profileSource||c.town_turnout_source):c.turnout_source;
  if(ticketSource)source.append(' · ',official((partialTown(town)||!town&&c.result_source_status==='secondary-primary-pending'||/electionsarchive\.com|zh\.wikipedia\.org|jestw\.nccu\.edu\.tw/.test(ticketSource))?'候选人票表（次级资料，原表待核）':c.result_source_status==='official-election-register-reprint'?'候选人票表（市志复刻）':'候选人票表',ticketSource));
  if(profileSource)source.append(' · ',official((town?.sourceStatus==='gazetteer-votes-electorate-conflict'||!town&&c.partial_turnout?.status==='electorate-conflict-ballots-verified')?'县志投开票概况':(partialTown(town)&&town.sourceStatus!=='official-statistics-only'||!town&&c.partial_turnout?.status==='official-electorate-rate-only')?'官方选举人数统计':'投开票概况',profileSource));
  if(c.candidate_roster_evidence)source.append(' · ',official('当届候选人名单',c.candidate_roster_evidence.source));if(c.candidate_bulletin_evidence)source.append(' · ',official('当届选举公报',c.candidate_bulletin_evidence.source));
  if(!town)for(const a of core.councilArchiveWitnessLinks(c))source.append(' · ',link(a.label,a.source));
  const announcement=core.winnerAnnouncementLink(c);if(announcement)source.append(' · ',official(announcement.label,announcement.source));
  if(c.geometry?.source)source.append(' · ',official('当届选区范围',c.geometry.source));
  const districtTextSource=districtScopeTextSource(c);if(districtTextSource)source.append(' · ',official('选区范围依据（文字）',districtTextSource));
  const scope=councilScopes[c.id];if(scope)source.append(' · ',el('span',scope.year+'年定期选举对应范围：'+scope.towns.map(n).join('、')));
  if(c.office==='legislative'&&c.date==='2011-03-05'&&transitionalScopes[n(c.county)])source.append(' · ',official('当届选区范围','https://web.cec.gov.tw/api/file/40ef86f0-2ee0-4c53-ac7d-75642705b533.pdf'));
  if(c.electorateEvidence){const e=c.electorateEvidence;source.append(' · ',official(e.byElectionSource?'补选选区类型公告':'同届选区类型依据',e.byElectionSource||e.source));if(!e.byElectionSource)source.append('（同届定期选举选区匹配）')}
  if(c.town_scope_source)source.append(' · ',official('单一乡镇范围依据',c.town_scope_source));
  result.append(source);
  const archive=!town&&(core.precinctArchiveReference(c)||core.chiayiPrecinctArchiveReference(c));
  if(archive){
   const note=el('p','已归档 '+fmt(archive.count)+' 个投开票所的原始票表；不代表村里票表或历史边界已完整核实。','data-help');
   const link=el('a',archive.label||'查看2010年三场补选逐所档案（JSON）');
   link.href=archive.path;link.target='_blank';link.rel='noopener noreferrer';
   note.append(' · ',official('官方原表',archive.source),' · ',link);result.append(note);
  }
  if(town?.reporting_group){const g=town.reporting_group,p=el('p','原表共同统计：'+g.members.map(m=>n(m.name)+'选举人数 '+fmt(m.electorate)).join('、')+'；得票及投票人数不拆分，历史边界未核。','data-help');p.append(' · ',official('选举人数公告',g.source),' · ',official('共同投票规则',g.rule_source));result.append(p);}
  if(partialTown(town))result.append(el('p',partialLabel(town),'data-help'));
  else if(!town&&c.partial_town_results?.length)result.append(el('p',c.partial_turnout?.status==='electorate-conflict-ballots-verified'?'六乡候选人得票与投票人数、有效票、无效票已对账。可选择乡镇查看；全县选举人数仍待核。':'已取得 '+c.partial_town_results.length+' 个乡镇市区的部分资料，可通过乡镇市区选择器查看；完整分区票表仍待核。','data-help'));
  if(!town&&c.partial_turnout?.countyLevelReview){const rev=c.partial_turnout.countyLevelReview,notice=el('p','县级待复核统计：选举人数 '+fmt(rev.electorate)+'，投票率 '+rate(rev.reportedTurnoutPercent)+'；同期报纸与县志县栏一致，乡镇合计仍有差异，不作为正式分母。','data-help');notice.append(' · ',official('同期报纸',rev.source),' · ',official('县志',rev.corroboration));result.append(notice);}
  const context=!town&&core.historicalContext?.(c.id);
  if(context){
   const [pr,heading,copy,label,url]=context,box=el('details','','region-trend-disclosure');
   const evidence=el('p','','data-help');
   evidence.append(official(label,url),' · ',link('查看核对依据','./research.html?pr='+pr));
   box.append(el('summary',heading),el('p',copy,'data-help'),evidence);result.append(box);
  }
  const sourceNote=window.HistoryCoverage.publicCoverageNote(c.source_notes);
  if(sourceNote||c.source_conflicts?.length){const detail=el('details','','region-trend-disclosure');detail.append(el('summary','资料来源及核验说明'));if(sourceNote)detail.append(el('p',sourceNote,'data-help'));for(const conflict of c.source_conflicts||[]){const note=el('p',n(conflict.candidate)+'：当前收录 '+fmt(conflict.selected)+' 票；其他来源 '+fmt(conflict.alternative)+' 票，仍待原表核验。','data-help');note.append(' · ',official('差异来源',conflict.source));detail.append(note)}result.append(detail)}
  if(c.status==='district-results')result.append(el('p','现任仅指本次补缺席位，不代表候选人未担任其他职务。','data-help'));
  const rows=candidateRows(c,town);
  if(!rows){if(town?.turnout)result.append(turnoutNode(town.turnout,true));
   const summary=!town&&c.citywide_summary;if(summary){
    const heading=el('p','增额补选 · 全市投票统计（不代表单一选区）','data-help');
    for(const proof of summary.sources){heading.append(' · ',official(proof.locator,proof.source))}
    result.append(heading,turnoutNode(summary));
    result.append(el('p','应补 '+c.scheduledSeats+' 席'+(summary.candidateCounts?'；'+summary.candidateCounts.candidates+' 人参选，'+summary.candidateCounts.elected+' 人当选。':'；实投、有效票、无效票尚待原表，投票率为官方公布值。'),'data-help'));
   }
if(Number.isInteger(c.womenGuaranteedSeats)){const quota=el('p','应补 '+c.scheduledSeats+' 席，妇女保障名额 '+c.womenGuaranteedSeats+' 席','data-help');quota.append(' · ',official('原公告',c.womenQuotaEvidence.source));if(c.womenQuotaEvidence.amendmentSource)quota.append(' · ',official('修订公告',c.womenQuotaEvidence.amendmentSource));result.append(quota)}
result.append(el('p',c.status==='catalog-only'?'已确认场次，候选人票表待补。':'候选人票表待补。','data-help'));const p=!town&&c.partial_candidate_returns;if(p){const reported=!!p.reportedResults;result.append(el('p',(c.winner_roster_evidence?'已核完整当选名单（候选人票表待补）':p.retrospectiveWinnerAdjudication?'已核当选单项（完整名册及票表待补）':p.rosterComplete?'候选人名册已收录':'候选人名册部分收录')+'：'+p.rows.length+(p.expectedCandidates?' / '+p.expectedCandidates:'')+' 人。'+p.notes,'data-help'),table(['号次','候选人','性别','选举时现任',reported?'政党（报道）':'政党',reported?'得票数（报道）':p.rows.some(r=>r.voteDerivation)?'得票数（含推导）':'得票数','得票率','当选'],p.rows.map(r=>[r.number??'—',n(r.name),r.gender??'—',r.incumbent===true?'现任':r.incumbent===false?'':'—',r.party?partyCell(r.party):'—',fmt(r.votes),'—',r.elected===false?'未当选':r.elected===null?'—':electedMark(true,false)])));const src=el('p','','data-help');const urls=[...new Set([...p.rows.flatMap(r=>[r.source,r.partySource,r.winnerSource,r.genderSource,r.incumbentSource,r.nameSource,r.voteSource]),p.reportedResults?.archiveSource].filter(Boolean))];urls.forEach((url,i)=>{if(i)src.append(' · ');src.append(official('核验来源'+(i+1),url))});result.append(src);const later=laterServiceWitnesses(c);for(const w of later){const note=el('p',n(w.name)+'：后期公报自报曾任第'+w.terms+'届县议员；非本场选举时现任证明。','data-help');note.append(' · ',official('后期公报任职旁证',w.source));result.append(note)}}return result}
  const provisional=!town&&!c.turnout?c.partial_turnout:null;
  if(provisional){const note=el('p',(provisional.status==='secondary-derived-valid-primary-pending'?'投票统计待补：次级候选人票数合计，正式有效票原表待核；不推算投票人数及无效票。':provisional.validSource?'有效票按当届完整候选人票数加总，投票人数及无效票待原表。':'投票统计（部分已核实／官方原表待核）：')+provisional.notes,'data-help');for(const [i,u] of provisional.sources.entries())note.append(' · ',official('来源'+(i+1),u));result.append(note)}
  const turnout=turnoutNode(town?town.turnout:(c.turnout||provisional),!!town);if(selected&&turnout.tagName==='DL')turnout.classList.add('by-scope-turnout-duplicate');result.append(turnout);
  result.append(table(['号次','候选人','性别','选举时现任',c.result_source_status==='official-election-register-reprint'?'党籍（非正式推荐）':'政党','得票数','得票率','当选'],(visibleRows||rows).map(r=>[r.number,n(r.name),r.gender??'—',r.incumbent===true?'现任':r.incumbent===false?'':'—',partyCell(r.party),fmt(r.votes),voteShareCell(r.share,party(r.party).color),electedMark(r.elected,!!town)])));
  if(town)result.append(el('p',c.office==='legislative'
   ?'乡镇票数仅计本补选选区辖内部分。当选标记依据整个选区的结果。'
   :'当选标记依据整个选区的结果。','data-help'));
  return result;
 }
 function rowsAsCsv(batch,town){
  const headed=[['选举性质','选举类别','投票日期','县市','选区','乡镇市区','资料状态','号次','候选人','政党','性别','现任','得票数','得票率','原选区当选','选举人数','投票人数','有效票','无效票','资料来源']];
  for(const c of batch){
   const provisional=!town&&!c.turnout?c.partial_turnout:null;
   const summary=!town&&c.citywide_summary,rows=candidateRows(c,town),t=town?town.turnout:(c.turnout||provisional||summary);
   const crossChecked=c.result_source_status==='secondary-primary-pending'||/electionsarchive\.com|zh\.wikipedia\.org|jestw\.nccu\.edu\.tw/.test(c.result_source||'');
   const fields=['补选',labels[c.office],c.date,n(c.county),n(c.district),town?townLabel(town):'',summary?'增额补选；全市统计；当选名单已核；候选人票表待补；公布投票率 '+rate(summary.reportedTurnoutPercent):partialTown(town)?partialLabel(town):provisional?(provisional.originalReplay?'官方回顾年鉴四项统计原件已复验；具名当选单项已核；票表待补；投票率':provisional.status==='official-electorate-rate-only'?'官方选举人数及投票率；投开票张数待核；投票率':provisional.status==='secondary-derived-valid-primary-pending'?'次级候选票合计，正式有效票原表待核；投票人数及无效票待核；投票率':provisional.validSource?'有效票按当届完整候选票加总；投票人数及无效票待核；投票率':'次级资料，投票统计原表待核；报道投票率')+rate(provisional.reportedTurnoutPercent)+'；'+provisional.notes:c.status==='catalog-only'?(c.partial_candidate_returns?.retrospectiveWinnerAdjudication?'县政府县志具名当选单项已核；正式公告及完整票表待补':c.partial_candidate_returns?.reportedResults?'同期新闻初步开票，正式票表待补':'已确认场次，票表待补'):crossChecked?'次级票表，官方原表待核':c.result_source_status==='official-election-register-reprint'?'当届票表已核；列历史党籍，正式推荐待核':t?'已核对':'票表已核，投票统计待补'];
   if(!rows){const partial=!town&&c.partial_candidate_returns;if(partial)for(const r of partial.rows)headed.push([...fields,r.number,n(r.name),r.party?partyName(r.party):'',r.gender,r.incumbent===true?'是':r.incumbent===false?'否':'',r.votes,'',r.elected===true?'是':r.elected===false?'否':'',t?.electorate,t?.ballots,t?.valid,t?.invalid,[...new Set([r.source,r.partySource,r.winnerSource,r.genderSource,r.incumbentSource,r.nameSource,r.voteSource,...(summary?[c.source_url,...summary.sources.map(x=>x.source)]:[])].filter(Boolean))].join('；')]);else headed.push([...fields,'','','','','','','','',t?.electorate,t?.ballots,t?.valid,t?.invalid,town?.profileSource||(summary?[c.source_url,...summary.sources.map(x=>x.source)].join('；'):c.source_url)])}
   else for(const r of rows)headed.push([...fields,r.number,n(r.name),partyName(r.party),r.gender??'',r.incumbent===true?'是':r.incumbent===false?'否':'',r.votes,Number.isFinite(r.share)?r.share.toFixed(4):'',r.elected?'是':'否',t?.electorate,t?.ballots,t?.valid,t?.invalid,(town?(partialTown(town)?[town.ticketSource,town.profileSource].filter(Boolean).join('；'):c.town_result_source):provisional?[c.result_source,...provisional.sources].filter(Boolean).join('；'):c.result_source)||c.source_url]);
  }
  return '\uFEFF'+headed.map(r=>r.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
 }
 function save(blob,name){const a=el('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)}
 function exportSource(){
  if(!graph)throw Error('补选地图尚未载入');
  const panels=renderedPanels.map(p=>{
   const copy=p.map.cloneNode(true);for(const node of copy.querySelectorAll('.party-filter-muted,.party-filter-selected'))node.classList.remove('party-filter-muted','party-filter-selected');copy.setAttribute('viewBox',p.fitViewBox);
   for(const node of copy.querySelectorAll('.label-region-highlighted,.by-election-highlighted'))node.classList.remove('label-region-highlighted','by-election-highlighted');
   const furniture=copy.querySelector('[data-by-map-furniture]');if(furniture){furniture.removeAttribute('transform');mapFurniture(furniture,p.scene.t,p.scene.width,p.scene.height);}
   const legend=p.legend&&state.legend.show!==false?p.legend.cloneNode(true):null,kw=legend?Number(legend.getAttribute('width')):0,kh=legend?Number(legend.getAttribute('height')):0;
   if(legend&&typeof exportElectedMark==='string'&&exportElectedMark)for(const mark of legend.querySelectorAll('[data-by-elected-mark]'))mark.setAttribute('href',exportElectedMark);
   const side=!!legend,w=p.scene.width+(side?kw+18:0),h=side?Math.max(p.scene.height,kh+24):p.scene.height;
   if(legend){legend.setAttribute('x',side?p.scene.width+6:Math.max(0,w-kw-12));legend.setAttribute('y',side?Math.max(12,h-kh-12):p.scene.height+4);copy.append(legend);}
   copy.setAttribute('viewBox','0 0 '+w+' '+h);copy.setAttribute('width',w);copy.setAttribute('height',h);return {copy,w,h,notes:p.notes,type:p.panelType};
  });
  const w=Math.max(...panels.map(p=>p.w)),h=panels.reduce((v,p)=>v+p.h+(p.type?30:0)+10,0),exportMap=svg('svg',{width:w,height:h,viewBox:'0 0 '+w+' '+h});let y=0;
  for(const p of panels){if(p.type){exportMap.append(svg('text',{x:16,y:y+22,'font-size':16,'font-weight':600,fill:mapInk},electorateLabels[p.type]));y+=30;}p.copy.setAttribute('x',(w-p.w)/2);p.copy.setAttribute('y',y);exportMap.append(p.copy);y+=p.h+10;}
  const {out,width,height}=HistoryExport.decorate(exportMap,{prepareGraph:HistoryExport.normalizeMapAnnotations,title:currentTitle,notes:[...new Set(panels.flatMap(p=>p.notes)),state.exportSettings.note||''].filter(Boolean)});
  const selected=core.contestsFor(ctx.data,ctx.office,ctx.year).find(c=>c.id===ctx.id),town=townRows(selected).find(t=>t.name===ctx.town),showAll=state.exportSettings.candidateScope==='all';
  const contests=selected?[selected]:visibleBatch();
  const rows=state.exportSettings.winnerTable?contests.flatMap(c=>(candidateRows(c,showAll?town:null)||[]).filter(r=>showAll||r.elected).map(r=>{const p=party(r.party);return {historical:true,estimated:false,district:c.date+' · '+region(c)+(showAll&&town?' · '+townLabel(town):''),number:r.number,name:n(r.name),gender:r.gender??'—',incumbent:r.incumbent===true?'现任':'',party:p.name,color:p.color,logo:p.logo,votes:fmt(r.votes),share:rate(r.share),elected:r.elected,allCandidates:showAll}})):[];
  if(rows.length){const layout=exportPredictionTableLayout(rows),newWidth=Math.max(width,layout.width+80),tableY=height+12;out.setAttribute('width',newWidth);out.setAttribute('height',tableY+layout.height+24);out.setAttribute('viewBox','0 0 '+newWidth+' '+(tableY+layout.height+24));const mapGroup=svg('g',{transform:'translate('+((newWidth-width)/2)+' 0)'});mapGroup.append(...Array.from(out.children));out.append(svg('rect',{width:newWidth,height:tableY+layout.height+24,fill:'#fff'}),mapGroup);appendExportPredictionTable(out,rows,tableY,expandExportWinnerLayout(layout,newWidth-80))}
  return new XMLSerializer().serializeToString(out);
 }
 async function exportGraphic(ext,title,b){
  if(!graph)return;
  const source=exportSource(),doc=new DOMParser().parseFromString(source,'image/svg+xml'),width=Number(doc.documentElement.getAttribute('width')),height=Number(doc.documentElement.getAttribute('height'));
  b.disabled=true;
  try{
   const blob=ext==='svg'?new Blob([source],{type:'image/svg+xml'}):ext==='png'?await HistoryExport.pngBlob(source,width,height,true):await HistoryExport.pdfBlob(source,width,height,true);
   save(blob,HistoryExport.filename(title)+'.'+ext);
  }catch(e){toast('导出失败：'+e.message)}finally{b.disabled=false}
 }
 function geometryLabel(f){
  return (f.center||f.labelAnchor||[(f.box[0]+f.box[2])/2,(f.box[1]+f.box[3])/2]);
 }
 const mapInk='#2c493b';
 function drawShape(group,f,fill,aria,key,action,tier='county'){
  const p=svg('path',{d:f.d,fill,'vector-effect':'non-scaling-stroke','fill-rule':f.fillRule||'evenodd','aria-label':aria,'data-by-boundary':tier});
  p.append(svg('title',{},aria));
  if(key){p.dataset.byRegion=key;p.dataset.region=key;}
  if(action){
   p.setAttribute('tabindex','0');p.setAttribute('role','button');p.addEventListener('click',action);
   const highlight=active=>{p.classList.toggle('label-region-highlighted',active);for(const node of pane.querySelectorAll('[data-by-result-key],[data-by-index-key]'))if(node.dataset.byResultKey===key||node.dataset.byIndexKey===key)node.classList.toggle('number-key-highlighted',active)};
   p.addEventListener('pointerenter',()=>highlight(true));p.addEventListener('focus',()=>highlight(true));p.addEventListener('blur',()=>highlight(false));p.addEventListener('pointerleave',()=>{highlight(false);const tip=p.closest('svg')?.parentElement.querySelector('.tooltip');if(tip)tip.hidden=true});
   p.addEventListener('pointermove',e=>{const stage=p.closest('svg')?.parentElement,tip=stage?.querySelector('.tooltip');if(!tip)return;const rect=stage.getBoundingClientRect();if(tip.dataset.signature!==aria){const parts=aria.split(' · ');tip.replaceChildren(el('span',parts.shift()),el('small',parts.join(' · ')));tip.dataset.signature=aria}tip.hidden=false;tip.style.left=Math.max(0,Math.min(e.clientX-rect.left+15,rect.width-200))+'px';tip.style.top=Math.max(45,e.clientY-rect.top-48)+'px'});
   p.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();action()}};
  }
  group.append(p);return p;
 }
 const byTiers={county:['countyBorderColor','countyBorderWidth'],town:['townBorderColor','townBorderWidth'],district:['borderColor','borderWidth']};
 function mapAppearance(){
  if(!graph)return;
  for(const panel of renderedPanels){panel.names.setAttribute('display',($('showLabels').checked||['council','legislative'].includes(ctx?.office)&&state.districtNumbers!==false)?'inline':'none');
  for(const path of panel.map.querySelectorAll('[data-by-boundary]')){
   const tier=path.dataset.byBoundary,style=boundaryStyle(tier);
   const active=path.hasAttribute('data-by-region');path.setAttribute('stroke',style.color);path.setAttribute('stroke-width',style.width);path.setAttribute('stroke-opacity',active?'1':'.65');
  }}
 }
 $('showLabels').addEventListener('change',()=>{if(ctx&&['council','legislative'].includes(ctx.office))draw();else mapAppearance()});
 $('showDistrictNumbers').addEventListener('change',()=>{if(ctx&&['council','legislative'].includes(ctx.office))draw()});
 // The ordinary appearance controls own values/persistence; the independent
 // by-election SVG reflects changes without replacing the active map or focus.
 for(const control of document.querySelectorAll('.boundary-settings input'))
  control.addEventListener('input',()=>queueMicrotask(mapAppearance));
 function mapText(x,y,value,font,attrs={}){
  return svg('text',{x,y,'data-label':'','font-size':font,'text-anchor':'middle','dominant-baseline':'middle','font-weight':650,fill:mapInk,stroke:'#fff','stroke-width':Math.max(2.6,font*.18),'stroke-linejoin':'round','paint-order':'stroke',...attrs},value);
 }
 function bindMapLabel(node,q){
  if(!q?.path||!q.action)return node;
  // Interior labels lie entirely within their polygon: let the region own the hit target.
  if(node.getAttribute('data-placement')==='inside'){node.style.pointerEvents='none';return node}
  node.style.pointerEvents='auto';node.style.cursor='pointer';
  node.addEventListener('click',q.action);node.addEventListener('pointermove',e=>q.path.dispatchEvent(new PointerEvent('pointermove',{clientX:e.clientX,clientY:e.clientY,pointerType:e.pointerType})));node.addEventListener('pointerleave',()=>q.path.dispatchEvent(new PointerEvent('pointerleave')));
  for(const [event,active] of [['pointerenter',true],['pointerleave',false],['focus',true],['blur',false]])node.addEventListener(event,()=>q.path.classList.toggle('by-election-highlighted',active));
  return node;
 }
 // Keep legible interior names; never place a district callout or its
 // number on the mapped land. The index remains available on narrow screens.
 function placeNames(layer,items,t,area,font,frame,insets,allowIndex=false){
  const placed=[],leaders=svg('g',{'data-map-leader-layer':'true'}),texts=svg('g'),remaining=[],index=[],routes=[];
  const project=b=>[b[0]*t.scale+t.tx,b[1]*t.scale+t.ty,b[2]*t.scale+t.tx,b[3]*t.scale+t.ty];
  const offshore=new Set(insets.map(q=>n(q.county))),main=frame.filter(f=>!offshore.has(n(f.county||f.name)));
  const land=frame.map(f=>project(f.box)),frames=insets.map(q=>project(q.box)),mainBox=project(bounds(main.length?main:frame));
  const size=q=>[(Array.from(q.label).length+.7)*font,font*1.4+4],extent=q=>(q.f.box[2]-q.f.box[0])*(q.f.box[3]-q.f.box[1]);
  const numbered=items.filter(q=>q.external&&!q.island&&q.action).sort((a,b)=>String(a.f.county||'').localeCompare(String(b.f.county||''),'zh-CN')||a.label.localeCompare(b.label,'zh-CN',{numeric:true}));
  const nums=new Map(numbered.map((q,i)=>[q,String(i+1)])),ordered=[...items].sort((a,b)=>Number(!!b.external)-Number(!!a.external)||extent(b)-extent(a));
  for(const q of ordered.filter(q=>q.island&&!q.external)){
   const [w,h]=size(q),box=project(q.island.box),x=q.island.label[0]*t.scale+t.tx;
   let found=false;for(const y of [box[3]-h/2-7,box[3]+h/2+5,box[1]-h/2-5]){const rect=[x-w/2,y-h/2,x+w/2,y+h/2];
    const ownFrame=rect[0]>=box[0]+4&&rect[2]<=box[2]-4&&rect[1]>=box[1]+4&&rect[3]<=box[3]-4;
    if(rect[0]<area.left||rect[2]>area.right||rect[1]<area.top||rect[3]>area.bottom||placed.some(b=>leaderOverlap(b,rect))||frames.some(b=>leaderOverlap(b,rect)&&!(ownFrame&&b.every((v,i)=>v===box[i])))||frame.some(f=>mapLabelRectOnLand(f,rect,t)))continue;
    placed.push(rect);texts.append(bindMapLabel(mapText(x,y,q.label,font,{'data-placement':'inset-bottom'}),q));found=true;break;
   }if(!found&&q.action)index.push({...q,number:'—',label:q.indexLabel||q.label});
  }
  function outside(q,forceNumber=false){
   const anchor=q.anchor||mapLabelAnchor(q.f,t);if(!anchor)return false;
   const number=allowIndex&&(!q.useName||forceNumber)?nums.get(q):null,label=number||q.label,w=number?font*(number.length*.68+1):size(q)[0],h=font*1.25+4;
   const inset=insets.find(v=>n(v.county)===n(q.f.county||q.f.name)),box=inset?project(inset.box):mainBox;
   const preferLeft=anchor.x-box[0]<box[2]-anchor.x;
   for(const left of [preferLeft,!preferLeft]){
    const dir=left?-1:1,edge=left?box[0]:box[2],rail=edge+dir*9,x=rail+dir*(w/2+12);
    if(x-w/2<area.left||x+w/2>area.right)continue;
    for(let step=0;step<26;step++){
     const delta=step?Math.ceil(step/2)*(step%2?1:-1)*(h+4):0,y=clamp(anchor.y+delta,area.top+h/2,area.bottom-h/2);
     const rect=[x-w/2,y-h/2,x+w/2,y+h/2],end=x-dir*(w/2+2);
     if([...placed,...land,...frames].some(b=>leaderOverlap(b,rect)))continue;
     const points=[[anchor.x,anchor.y],[rail,anchor.y],[rail,y],[end,y]];
     if(!mapLeaderRectIsClear(rect,routes)||!mapLeaderRectIsClear(rect,[points])||!mapLeaderClear(points,routes,placed,[],.7))continue;
     if(frames.some(b=>!leaderIn(anchor.x,anchor.y,b)&&points.slice(1).some((p,i)=>leaderCross(points[i][0],points[i][1],p[0],p[1],b))))continue;
     routes.push(points);placed.push(rect);
     leaders.append(svg('path',{d:`M${anchor.x},${anchor.y}H${rail}V${y}H${end}`,fill:'none',stroke:'#537d6b','stroke-width':.85,'vector-effect':'non-scaling-stroke'}));
     texts.append(bindMapLabel(mapText(x,y,label,font,{'data-placement':'outside',...(number?{'data-map-number':number}:{})}),q));
     if(number)index.push({...q,number,label:q.indexLabel||q.label});return true;
    }
   }return false;
  }
  function nearby(q){
   if(typeof archiveNearbyNameFit!=='function')return false;
   const p=archiveNearbyNameFit(q.f,{...t,insetFrames:insets},q.label,font,placed,area,null,items.map(i=>i.f),routes);
   if(!p)return false;
   placed.push(p.rect);if(p.leaderPoints){routes.push(p.leaderPoints);leaders.append(svg('path',{d:p.leaderPath,fill:'none',stroke:'#537d6b','stroke-width':.85,'vector-effect':'non-scaling-stroke'}))}
   texts.append(bindMapLabel(mapText(p.x,p.y,q.label,font,{'data-placement':p.leaderPoints?'outside':'inside'}),q));return true;
  }
  for(const q of ordered.filter(q=>q.external))if(!outside(q)&&!nearby(q)&&!(allowIndex&&q.useName&&nums.has(q)&&outside(q,true))&&q.action)index.push({...q,number:'—',label:q.indexLabel||q.label});
  for(const q of ordered.filter(q=>!q.external&&!q.island)){
   const [w,h]=size(q),p=townInsideLabelFit(q.f,t,w+4,h+3,placed,area,null);
   if(p&&mapLeaderRectIsClear(p.rect,routes)){placed.push(p.rect);texts.append(bindMapLabel(mapText(p.x,p.y,q.label,font,{'data-placement':'inside'}),q));}
   else remaining.push(q);
  }
  for(const q of remaining)if(!nearby(q)&&!outside(q)&&q.action)index.push({...q,number:'—',label:q.indexLabel||q.label});
  // All actual contest labels remain reachable even when an annual or district
  // map cannot safely fit its text. Reference numbers are still local-only.
  layer.append(leaders,texts);return index.sort((a,b)=>(Number(a.number)||Infinity)-(Number(b.number)||Infinity));
 }
 // Same row geometry, emblem, type and header as the regular history legend.

 function buildByLegend(entries,title,metric,maxValue,maxWidth,seatInfo=null,voteRows=[],docked=false){
  const font=Math.max(docked?15:11,Math.min(22,Number(state.legend.fontSize)||12)),g=legendRowGeometry(font);
  const width=docked?maxWidth:Math.min(maxWidth,Math.max(300,g.labelX+font*9+18)),titles=legendTextLines(title,width-36,font+1),voteSegments=metric==='party'?HistoryCore.voteLegendComposition(voteRows,entries.filter(e=>e.party)):[],composition=voteSegments.length>0,chartHeight=seatInfo?Math.max(font*8.5,width*.45+font*2.5):0,header=Math.max(48,24+titles.length*(font+1)*1.3)+(seatInfo?chartHeight+8:composition?font*2.25+12:0);
  const remainders=seatInfo?[]:HistoryCore.voteLegendRemainders(voteSegments).map(r=>({label:r.text,color:r.color,remainder:r.kind||'other'}));
  const displayEntries=[...entries.filter(e=>e.party),...remainders,...entries.filter(e=>!e.party)];
  const rows=displayEntries.map(e=>{const x=e.party||e.remainder?g.labelX:font+28,seatRow=!!seatInfo&&!!e.party&&!e.name,available=width-x-14,seatColumns=seatRow&&available-font*7.4>=font*6,singleResult=!!e.singleResult,lines=legendTextLines(singleResult?(e.name?e.name+'｜'+e.party:e.party):seatRow?e.party:e.label,Math.max(font*3,available-(seatColumns?font*7.4:singleResult?font*6.3:0)),font),detail=seatRow&&!seatColumns?legendTextLines(e.count+'席 · '+(e.share==='得票率暂无资料'?'得票率待核':e.share),available,font*.88):[];return {...e,x,lines,detail,seatColumns,h:Math.max(e.party?g.rowHeight:font*1.85,lines.length*font*1.4+detail.length*font*1.25+8)+(e.party&&metric!=='party'?font*3.2:0)};});
  const height=header+12+rows.reduce((a,e)=>a+e.h,0),root=svg('svg',{width,height,viewBox:`0 0 ${width} ${height}`,role:'group','aria-label':'地图图例','data-by-legend':''});
  root.append(svg('rect',{x:.5,y:.5,width:width-1,height:height-1,rx:12,fill:'#fff',stroke:'#dce5df'}));
  appendLegendLines(root,svg('text',{x:18,y:24,'font-size':font+1,'font-weight':600,fill:'#294a3a'}),titles,18,(font+1)*1.3);
  root.append(svg('line',{x1:18,y1:header-9,x2:width-18,y2:header-9,stroke:'#e5ece6'}));
  if(seatInfo){appendSeatLegendChart(root,entries.filter(e=>e.party),{x:18,y:header-chartHeight-13,width:width-36,height:chartHeight,font,expected:seatInfo.expected,color:p=>party(p).color,partyAttrs:p=>({'data-by-legend-party':p})});}
  else if(composition){appendVoteLegendBar(root,voteSegments,{x:18,y:header-16-font*.86,width:width-36,font,color:e=>e.color,label:e=>e.name?e.name+'｜'+e.party:e.party,attrs:e=>({'data-by-legend-party':e.party})});}
  let y=header;
  for(const [i,e] of rows.entries()){
   const row=svg('g',e.party?{'data-by-legend-party':e.party,tabindex:0,'aria-label':e.label+(e.electedMark?'，当选':'')+'，聚焦关联地图区域'}:e.remainder?{'data-vote-remainder-legend':e.remainder,'aria-label':e.label}:{});
   if(e.color||e.tieColors){const chip=svg('rect',{x:18,y:y+3,width:font,height:font,rx:3,fill:e.tieColors?voteTieLegendFill(row,e.tieColors):e.color,stroke:e.party?'none':'#9eaaa2'});row.append(chip);if(e.hatch){for(let k=3;k<font;k+=4)row.append(svg('path',{d:`M${18+k},${y+3}l-${k},${k} M${18+font},${y+3+k}l-${font-k},${font-k}`,stroke:'#9da8a4','stroke-width':.8}));}}
   if(e.party){const logo=party(e.party).logo;if(logo)appendCircularPartyLogo(row,logo,g.logoX,y,g.logoSize);}
   appendLegendLines(row,svg('text',{x:e.x,y:y+font+1,'font-size':font,fill:'#426052'}),e.lines,e.x,font*1.4);
   if(e.singleResult){const size=font*1.12,baseline=y+font+1;if(e.electedMark)row.append(svg('image',{href:'assets/elected-mark.png',x:width-14-font*4.7-size,y:baseline-size+2,width:size,height:size,'data-by-elected-mark':'true','aria-label':'当选',role:'img'}));row.append(svg('text',{x:width-14,y:baseline,'text-anchor':'end','font-size':font*.94,fill:'#426052'},e.share==='得票率暂无资料'?'—':e.share));}
   if(e.detail.length)appendLegendLines(row,svg('text',{x:e.x,y:y+font+1+e.lines.length*font*1.4,'font-size':font*.88,fill:'#526c60'}),e.detail,e.x,font*1.25);
   if(e.seatColumns){row.append(svg('text',{x:width-14-font*4.1,y:y+font+1,'text-anchor':'end','font-size':font*.94,fill:'#426052'},e.count+'席'),svg('text',{x:width-14,y:y+font+1,'text-anchor':'end','font-size':font*.94,fill:'#426052'},e.share==='得票率暂无资料'?'—':e.share));}
   if(e.party&&metric!=='party'){
    ElectionCore.drawBands(svg,row,e.color,{min:0,max:maxValue},metric,18,y+e.h-font*2.8,width-36,font*1.1,font);
   }
   root.append(row);y+=e.h;
  }return root;
 }
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function fitScene(items,insets,local,width){
  const [x0,y0,x1,y1]=bounds([...items,...insets]),dx=Math.max(.01,x1-x0),dy=Math.max(.01,y1-y0);
  const mobile=width<580;
  // Same viewport height and geographic frame across annual, county, contest and town maps.
  const height=mobile?clamp(Math.round(window.innerHeight*.65),360,570):clamp(window.innerHeight-164,540,960);
  const lane=mobile?Math.min(34,width*.075):local?64:90;
  const t=standardGeographicTransform([x0,y0,x1,y1],{left:10,right:width-10,top:44,bottom:height-36},lane);
  return {width,height,t};
 }
 function mapFurniture(furniture,t,w,h,zoom=1){
  const ink='#365d49',back='#ffffffed',x=w-23,y=18;
  const north=svg('g',{'data-decoration':'north-arrow',transform:`translate(${x} ${y})`});
  north.append(svg('path',{d:'M0,8L-8,32L0,26L8,32Z',fill:ink}),svg('path',{d:'M0,8L0,26L8,32Z',fill:'#fff',stroke:ink,'stroke-width':.8}),svg('text',{x:0,y:0,'font-size':12,'font-weight':600,'text-anchor':'middle',fill:ink},'N'));
  // Base geometry is the same projection as the regular map. Its scale
  // convention is 10,000 projected units per earth radius (km).
  const units=t.scale*zoom*10000/6371.0088,best=w<520?76:102;
  const km=[.01,.02,.05,.1,.2,.5,1,2,5,10,20,50,100,200,500].reduce((a,b)=>Math.abs(b*units-best)<Math.abs(a*units-best)?b:a);
  const originY=({'澎湖县':500,'金门县':190,'连江县':80}[ctx?.county]||300),centerY=((t.area.top+t.area.bottom)/2-t.ty)/t.scale,calibrated=units*Math.cosh((originY-centerY)/10000);
  const length=km*units,sy=h-18,sx=21,bar=svg('g',{'data-decoration':'scale-bar','data-distance-km':km,'data-length':length,'data-pixels-per-km':calibrated});
  bar.append(svg('rect',{x:sx-15,y:sy-21,width:length+39,height:33,rx:5,fill:back}));
  for(let i=0;i<2;i++)bar.append(svg('rect',{x:sx+i*length/2,y:sy,width:length/2,height:5,fill:i?'#fff':ink,stroke:ink,'stroke-width':.7}));
  for(let i=0;i<3;i++)bar.append(svg('text',{x:sx+i*length/2,y:sy-6,'font-size':10,'text-anchor':'middle',fill:ink},Number(((km<1?km*1000:km)*i/2).toFixed(2))+(i===2?(km<1?' m':' km'):'')));
  furniture.replaceChildren(north,bar);
 }
 function insetFrames(layer,insets,t){
  for(const q of insets){
   const [x,y,r,b]=q.box;
   const g=svg('g',{'data-inset':q.name,...INSET_FRAME_STYLE});
   const p=q.d?svg('path',{d:q.d,transform:transformOf(t),'vector-effect':'non-scaling-stroke'}):svg('rect',{x:x*t.scale+t.tx,y:y*t.scale+t.ty,width:(r-x)*t.scale,height:(b-y)*t.scale,rx:0,...INSET_FRAME_STYLE});
   g.append(p);layer.append(g);
  }
 }
 function createNavigation(map,toolbar,furniture,t,w,h){
  let v={x:0,y:0,w,h};
  const current=()=>[v.x,v.y,v.w,v.h].join(' ');
  const render=()=>{
   // Fixed furniture stays in view while its distance scale recomputes.
   map.setAttribute('viewBox',current());
   furniture.setAttribute('transform',`translate(${v.x} ${v.y}) scale(${v.w/w})`);
   mapFurniture(furniture,t,w,h,w/v.w);
  };
  function zoom(factor,x=v.x+v.w/2,y=v.y+v.h/2){
   const next=zoomedView(v,{x:0,y:0,w,h},factor,[(x-v.x)/v.w,(y-v.y)/v.h]);if(!next)return;v=next;render();
  }
  const reset=()=>{v={x:0,y:0,w,h};render()};
  const controls=el('div','','zoom-controls by-election-navigation');controls.setAttribute('aria-label','地图缩放');
  for(const [caption,aria,action] of [['＋','放大地图',()=>zoom(.8)],['−','缩小地图',()=>zoom(1.25)],['⊡','适合画布',reset]]){
   const b=button(caption,action);b.setAttribute('aria-label',aria);b.title=aria;controls.append(b);
  }
  toolbar.append(controls);
  map.addEventListener('dblclick',e=>{if(e.target.closest?.('[data-by-region]'))return;e.preventDefault();reset()});
  // Match ordinary history: scroll-wheel zoom, pointer drag and pinch.
  let drag=null,skipClick=false,pinch=null;const pointers=new Map();
  map.addEventListener('wheel',e=>{
   if(!e.deltaY)return;if(window.IslandMapLayout?.pageScrollWheel()&&!e.ctrlKey&&!e.metaKey)return;e.preventDefault();const matrix=map.getScreenCTM();if(!matrix)return;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());zoom(e.deltaY>0?1.1:1/1.1,p.x,p.y);
  },{passive:false});
  map.addEventListener('pointerdown',e=>{if(e.button!==0)return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2){const [a,b]=[...pointers.values()],matrix=map.getScreenCTM()?.inverse();if(matrix){const distance=Math.hypot(a.x-b.x,a.y-b.y);if(distance>0){pinch={initial:{...v},matrix,distance,center:new DOMPoint((a.x+b.x)/2,(a.y+b.y)/2).matrixTransform(matrix)};drag=null;skipClick=true;for(const id of pointers.keys())map.setPointerCapture(id);return}}}drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};skipClick=false});
  map.addEventListener('pointermove',e=>{
   if(pointers.has(e.pointerId))pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pinch&&pointers.size>=2){const [a,b]=[...pointers.values()],point=new DOMPoint((a.x+b.x)/2,(a.y+b.y)/2).matrixTransform(pinch.matrix);const next=pinchView(pinch.initial,{x:0,y:0,w,h},pinch.distance,Math.hypot(a.x-b.x,a.y-b.y),pinch.center,point);if(next){v=next;render()}return}if(!drag||e.pointerId!==drag.id)return;
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   if(!drag.moved&&Math.hypot(dx,dy)<5)return;
   if(!drag.moved){drag.moved=true;map.setPointerCapture(e.pointerId)}
   const units=v.w/map.getBoundingClientRect().width;v.x-=dx*units;v.y-=dy*units;drag.x=e.clientX;drag.y=e.clientY;render();
  });
  const end=e=>{pointers.delete(e.pointerId);if(pinch){if(pointers.size<2)pinch=null;skipClick=true;drag=null;return}if(drag?.id===e.pointerId){skipClick=drag.moved;drag=null}};
  map.addEventListener('pointerup',end);map.addEventListener('pointercancel',end);map.addEventListener('pointerleave',e=>{if(drag&&!drag.moved)end(e)});
  map.addEventListener('click',e=>{if(skipClick){e.stopImmediatePropagation();skipClick=false}},true);
  render();return current();
 }
 async function drawMapPanel(host,batch,selected,town,token,panelType=''){
  const date=selected?.date||batch[0]?.date||ctx.year+'-12-31',local=ctx.office;
  let graphLegend=[],graphNotes=[],graphLegendNode=null,fitViewBox='',mapFit=null;
  if(!batch.length)return null;
  try{
   const areas=await areasFor(date),counties=areas.counties;
   const latest=selected?[selected]:core.latestForMap(batch);
   const shapes=await Promise.all(latest.map(async c=>{
    try{const f=await shapeFor(c,await countiesFor(c.date));const boundary=HistoryCore.historicalBoundaryStatus(f||{});return {c,f:boundary==='unresolved'?null:f,boundary}}
    catch{return {c,f:null}}
   }));
   if(token!==drawToken)return;
   const f=selected?shapes[0]?.f:null;
   const county=selected?counties.find(f=>n(f.county||f.name)===n(selected.county)):null;
   const townShapes=[];
   if(selected&&f&&ctx.level==='town'&&townRows(selected).length&&['mayor','legislative','council'].includes(local)){
    for(const tr of townRows(selected)){
     const base=tr.reporting_group?null:findTown(areas,selected.county,tr.name);
     const feature=base&&HistoryCore.historicalBoundaryStatus(base)!=='unresolved'&&(local==='legislative'||local==='council'&&selected.electorate==='regional'?HistoryTownGeometry.intersection(base,f):base);
     if(!feature)continue;
     const rank=partialTown(tr)?[]:candidateRows(selected,tr)||[],leaders=rank[0]?.votes>0?HistoryCore.voteLeaders(rank):[],top=leaders.length===1?party(leaders[0].party):null;
     townShapes.push({tr,feature,top,leaders});
    }
   }
   const focus=townShapes.find(z=>z.tr===town),offshore=selected&&['金门县','澎湖县','连江县'].includes(n(selected.county));
   const frame=focus?[focus.feature]:selected?[ctx.level==='county'?county||f:f||county].filter(Boolean):ctx.county?counties.filter(f=>n(f.county||f.name)===ctx.county):counties;
   if(!frame.length){host.replaceChildren(el('p','场次历史边界待核实，暂不绘制。','data-help'));return}
   const localCounty=selected?n(selected.county):ctx.county,localBox=bounds(frame),insetPad=Math.max(localBox[2]-localBox[0],localBox[3]-localBox[1],1)*.05,insets=(!selected&&!ctx.county?insetDefinitions():['金门县','连江县','澎湖县'].includes(localCounty)?[{name:localCounty,county:localCounty,box:[localBox[0]-insetPad,localBox[1]-insetPad,localBox[2]+insetPad,localBox[3]+insetPad]}]:[]),wideLegend=host.clientWidth>=1040&&state.legend.show!==false&&!host.closest('.by-election-map-layout')?.classList.contains('map-rail-open'),width=Math.max(265,Math.round(host.clientWidth)-(wideLegend?320:0)),scene=fitScene(frame,insets,!!selected||!!ctx.county,width),{t}=scene;
   const map=svg('svg',{width:scene.width,height:scene.height,role:'group','aria-label':'补选地图','data-by-map-scope':focus?'town':selected?'contest':'annual'});
   const furniture=svg('g',{'data-by-map-furniture':'','aria-hidden':'true','pointer-events':'none'});
   const hatchId='by-missing-'+token+'-'+(panelType||'single'),defs=svg('defs'),pattern=svg('pattern',{id:hatchId,patternUnits:'userSpaceOnUse',width:5,height:5,patternTransform:'rotate(45)'});
   pattern.append(svg('rect',{width:5,height:5,fill:'#f0f1f2'}),svg('rect',{width:1.2,height:5,fill:'#9da8a4'}));defs.append(pattern);map.append(defs);const hatch='url(#'+hatchId+')';
   const shiftedInFocus=!!(focus&&offshore);
   const cartography=svg('g'),locations=svg('g',{transform:transformOf(t)}),names=svg('g',{'pointer-events':'none','data-by-label-layer':''}),badges=svg('g',{'pointer-events':'none'}),frames=svg('g');
   const named=[],body=el('div','','canvas by-election-map-stage'+(wideLegend?' by-legend-side':'')),toolbar=el('div','','by-election-map-toolbar');
   const legend=new Map(),showTown=focus?[focus]:townShapes;
   const metric=ctx.metric||'party',metricValue=r=>metric==='share'?r.share:r.votes;
   const chosenRow=rows=>{if(ctx.party){const group=rows?.filter(r=>partyName(r.party)===ctx.party);if(!group?.length)return null;return {...group[0],votes:group.reduce((v,r)=>v+r.votes,0),share:group.every(r=>Number.isFinite(r.share))?group.reduce((v,r)=>v+r.share,0):null}}return ctx.candidate?rows?.find(r=>n(r.name)===ctx.candidate):rows?.[0]};
   const scaleRows=showTown.length?showTown.map(z=>chosenRow(candidateRows(selected,z.tr))):latest.map(c=>chosenRow(candidateRows(c)));const maxValue=metric==='share'?ElectionCore.shareCeiling(scaleRows.map(r=>r?.share)):Math.max(1,...scaleRows.map(r=>r?.votes||0));
   const bin=r=>ElectionCore.band(party(r.party).color,metricValue(r),0,maxValue,metric);
   const shade=r=>r&&Number.isFinite(metricValue(r))?bin(r).color:pending;
   const interval=r=>metric==='party'?'':' · '+bin(r).label;
   const legendCounts=new Map(),singleContest=latest.length===1&&latest[0].seats===1;
   const voteRows=(showTown.length?(focus?[focus.tr]:townRows(selected)).flatMap(tr=>candidateRows(selected,tr)||[]):latest.flatMap(c=>candidateRows(c)||[])).map(r=>({...r,party:partyName(r.party),name:n(r.name)}));
   const candidateLegend=singleContest&&!ctx.party;
   const legendKey=(p,r)=>candidateLegend&&r?.name?JSON.stringify([p.name,n(r.name),r.number]):JSON.stringify([p.name,'',null]);
   const addLegend=(p,r,count=1)=>{if(!p)return;const key=legendKey(p,r);legend.set(key,{party:p.name,name:candidateLegend&&r?.name?n(r.name):'',number:candidateLegend?r?.number:null,color:p.color});legendCounts.set(key,(legendCounts.get(key)||0)+count)};
   if(candidateLegend&&metric==='party')for(const r of voteRows)addLegend(party(r.party),r,0);
   let shown=0;
   for(const feature of frame)drawShape(locations,feature,neutral,n(feature.name),null,null,focus?'town':'county');
   // Background counties (including offshore insets) are geometry only, never map labels.
   if(!focus)for(const {c,f} of [...shapes].sort((a,b)=>Number(!!b.f?.coverageOnly)-Number(!!a.f?.coverageOnly))){
    const action=()=>openMapResult(c);
    if(!f){
     const loc=frame.find(g=>n(g.county||g.name)===n(c.county));
     if(loc){
      const [x,y]=geometryLabel(loc),marker=svg('circle',{cx:x*t.scale+t.tx,cy:y*t.scale+t.ty,r:5,fill:'#817561',stroke:'#fff','stroke-width':1.2,tabindex:0,role:'button','aria-label':contestText(c)+'，仅标位置，边界待核实'});
      marker.setAttribute('pointer-events','all');marker.onclick=action;marker.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();action()}};
      marker.append(svg('title',{},contestText(c)+' · 仅位置示意'));badges.append(marker);marker.dataset.byRegion=c.id;
      if(!showTown.length)named.push({f:loc,label:contestMapLabel(c),districtNumber:contestHasNumber(c)&&state.districtNumbers!==false,indexLabel:region(c)+'（边界待核）',useName:true,external:true,anchor:{x:x*t.scale+t.tx,y:y*t.scale+t.ty},action,path:marker});
     }
     continue;
    }
    shown++;
    const winners=(c.candidates||[]).filter(r=>r.elected),w=winners.length===1?party(winners[0].party):null;
    const singleSeat=local==='council'&&c.seats===1&&winners.length===1;
    const row=chosenRow(candidateRows(c)),fill=c.status==='catalog-only'?hatch:metric!=='party'?(row?shade(row):neutral):local==='council'&&!singleSeat?neutral:w?.color||pending;
    if(!showTown.length){if(metric==='party'){for(const winner of winners)addLegend(party(winner.party),winner);}else if(row&&Number.isFinite(metricValue(row)))addLegend(party(row.party),row);}
    // A town map represents local leading candidates, not a blanket county
    // winner fill behind missing or unmatched township data.
    const path=drawShape(locations,f,showTown.length?neutral:fill,contestText(c)+(w?' · '+w.name:c.status==='catalog-only'?' · 票表待补':'')+(row?' · '+(ctx.party||n(row.name))+' '+fmt(row.votes)+'票 '+rate(row.share)+interval(row):''),c.id,action,local==='mayor'?'county':local==='township'?'town':'district');
    path.dataset.byParties=JSON.stringify(metric==='party'?winners.map(r=>partyName(r.party)):row?[partyName(row.party)]:[]);
    // Preserve the actual geometry. A ring makes a small contest visible without enlarging its boundary.
    if(!selected&&!showTown.length&&!f.coverageOnly&&Math.min(f.box[2]-f.box[0],f.box[3]-f.box[1])*t.scale<19){
     const anchor=mapLabelAnchor(f,t);if(anchor){const ring=svg('circle',{cx:anchor.x,cy:anchor.y,r:8,fill:'none',stroke:'#fff','stroke-width':4,'data-by-contest-halo':'','pointer-events':'none'}),edge=svg('circle',{cx:anchor.x,cy:anchor.y,r:8,fill:'none',stroke:'#a65a17','stroke-width':1.8,'data-by-contest-marker':'','pointer-events':'stroke',tabindex:0,role:'button','aria-label':contestText(c)+'，补选位置'});edge.append(svg('title',{},contestText(c)));edge.onclick=action;edge.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();action()}};badges.append(ring,edge);}
    }
    if(f.coverageOnly){path.setAttribute('stroke-dasharray','4 3');}
    if(f.scopeNames?.length)path.querySelector('title').textContent+=' · '+f.scopeNames.map(n).join('、');
    const countyFeature=counties.find(g=>n(g.county||g.name)===n(c.county));
    if(!showTown.length){
     const countyWide=local==='mayor'||countyWideLabel(c,f,countyFeature);
     const island=insets.some(q=>n(q.county)===n(c.county));
     named.push({f,label:contestMapLabel(c),districtNumber:contestHasNumber(c)&&state.districtNumbers!==false,indexLabel:region(c),useName:true,external:!selected&&!countyWide&&!island,action,path});
    }
    if(local==='council'&&metric==='party'&&!singleSeat&&!showTown.length){
     const [gx,gy]=geometryLabel(f),x=gx*t.scale+t.tx,y=gy*t.scale+t.ty+13;
     winners.forEach((winner,i)=>{
      const p=party(winner.party),size=14,xx=x+(i-(winners.length-1)/2)*size,gy=y;
      badges.append(svg('circle',{cx:xx,cy:gy,r:6.7,fill:p.color,stroke:'#fff','stroke-width':1}));
      if(p.logo)badges.append(svg('image',{x:xx-5.7,y:gy-5.7,width:11.4,height:11.4,href:p.logo}));
      else badges.append(svg('text',{x:xx,y:gy,fill:'#fff','text-anchor':'middle','dominant-baseline':'central','font-size':8},p.name.slice(0,1)));
     });
    }
   }else shown=1;
   const voteTies=[];
   for(const {tr,feature,top,leaders} of showTown){
    const tied=!ctx.party&&!ctx.candidate&&leaders.length>1,tieColors=tied?leaders.map(r=>{const p=party(r.party);return {id:p.name,color:metric==='party'?p.color:shade(r)}}):[];
    if(tied)voteTies.push(tieColors);
    const action=()=>openMapResult(selected,tr),aria=n(tr.name)+(partialTown(tr)?' · 仅部分资料，暂不按得票填色':tied?' · 最高票并列：'+leaders.map(r=>n(r.name)+'（'+partyName(r.party)+'）').join('、')+' · 各 '+fmt(leaders[0].votes)+'票':top?' · '+top.name+'得票领先':' · 无唯一领先者');
    const r=partialTown(tr)?null:chosenRow(candidateRows(selected,tr));const path=drawShape(locations,feature,partialTown(tr)?hatch:tied?localTiePatternFill(defs,tieColors):metric==='party'?top?.color||pending:r?shade(r):neutral,aria+(r?' · '+n(r.name)+' '+fmt(r.votes)+'票 '+rate(r.share)+interval(r):''),tr.name,action,'town');
    path.dataset.byParties=JSON.stringify(tied?leaders.map(r=>partyName(r.party)):metric==='party'?(top?[top.name]:[]):r?[partyName(r.party)]:[]);
    named.push({f:feature,label:n(tr.name),action,path});
    if(tied){for(const leader of leaders)addLegend(party(leader.party),leader,0)}else addLegend(metric==='party'?top:r&&Number.isFinite(metricValue(r))?party(r.party):null,metric==='party'?(candidateRows(selected,tr)||[])[0]:r);
   }
   insetFrames(frames,insets,t);
   const area={left:10,right:scene.width-48,top:48,bottom:scene.height-42};
   const allowIndex=!!(selected||ctx.county)&&!focus&&(showTown.length>0||local==='township');
   const visibleNames=['council','legislative'].includes(local)?named.filter(q=>q.label&&(state.labels||q.districtNumber)):named;
   const overflow=placeNames(names,visibleNames,t,area,scene.width<580?13:15,frame,insets,allowIndex);
   cartography.append(frames,locations,badges,names);map.append(cartography,furniture);
   fitViewBox=createNavigation(map,toolbar,furniture,t,scene.width,scene.height);mapFit=scene;
   if(selected||ctx.county&&!panelType){const back=el('div','','map-return-navigation by-election-return');back.append(button('← 返回上一级地图',()=>{if(town)choose(selected.id);else if(selected&&ctx.level!=='district'&&townRows(selected).length){ctx.level='district';draw();notify()}else{ctx.county='';choose('')}}),button('↖ 返回所有县市地图',()=>{ctx.county='';choose('')}));toolbar.prepend(back)}
   const description=el('p',focus
    ? '乡镇市区地图显示当地得票领先，不代表当选。'
    : selected
     ? '只对已匹配的场次范围着色。乡镇市区按当地得票领先显示，不代表当选。'
     : '同一选区同年多次补选时，地图只显示最后一场；下方场次表保留全部。“无补选记录”仅指当前目录未收录，不代表实际未举行。','data-help');
   if(partialTown(town)&&focus)description.append(' 当前乡镇仅有部分资料，使用斜线标明，不作得票填色。');
   else if(showTown.some(z=>partialTown(z.tr)))description.append(' 斜线表示仅收录部分乡镇资料，不作得票填色。');
   else if(town&&!focus)description.append(' 所选乡镇市区历史边界待核实，地图保留选区范围。');
   if(local==='council'&&shapes.some(z=>z.f?.coverageOnly))description.append(' 虚线为少数民族选区涵盖的行政区，不代表排他的地域边界。');
   if(local==='council'&&metric==='party'&&latest.some(c=>c.seats>1))description.append(' 多席补选每枚党徽代表一席。');
   if(shown<latest.length)description.append(' '+(latest.length-shown)+' 场选区范围待核实，点位仅为位置示意，不表示票表缺失。');
   if(shapes.some(z=>z.f&&z.boundary==='approximate')||showTown.length)description.append(' 行政区轮廓为近似重建，并非当届精确测绘边界。');
   if(shapes.some(z=>z.f?.publishedScopeReference==='头城镇'))description.append(' 2004年宜兰县第2选区法定范围为头城镇；图形仅为行政区轮廓示意，并非当届确切界线。');
   if(badges.querySelector('[data-by-contest-marker]'))description.append(' 圆环仅用于标示较小的补选选区位置，不代表选区范围。');
   const mapCaption=el('p',insets.length?'金门、马祖及澎湖采用移位示意，非实际相对位置':shiftedInFocus?'离岛地图单独显示':'','by-election-map-caption');
   if(selected&&townShapes.length&&townShapes.length<townRows(selected).length)description.append(' 有些乡镇市区仅有票表，尚未匹配边界。');
   const areaUnit=HistoryCore.leadingAreaUnit(showTown.length||local==='township'?'town':local==='mayor'?'county':'district');
   const unit=metric!=='party'&&(ctx.party||ctx.candidate)?areaUnit+'有数据':showTown.length||metric!=='party'?areaUnit+'领先':'席';
   graphLegend=[...legend].map(([key,e])=>{const entry={...e,count:legendCounts.get(key)};const share=HistoryCore.resultLegendShare(voteRows,entry),singleResult=singleContest&&candidateLegend&&metric==='party'&&!showTown.length,electedMark=singleResult&&voteRows.some(r=>r.elected===true&&r.party===entry.party&&r.name===entry.name&&String(r.number)===String(entry.number));return {...entry,share,singleResult,electedMark,label:HistoryCore.resultLegendLabel(singleResult?{...entry,count:0}:entry,share,unit)}});
   graphLegend=HistoryCore.seatLegendOrder(graphLegend);
   if(voteTies.length)graphLegend.push({label:'最高票并列（政党色交错）',tieColors:voteTies[0]});
   const seatInfo=local==='council'&&metric==='party'&&!showTown.length&&latest.some(c=>c.seats>1)?{expected:latest.every(c=>Number.isSafeInteger(c.seats)&&c.seats>0)?latest.reduce((n,c)=>n+c.seats,0):null}:null;
   if(!selected||shown<latest.length||selected&&ctx.level==='town'&&!focus||selected&&!focus&&county&&f&&!countyWideLabel(selected,f,county))graphLegend.push({label:!selected?'无补选记录':ctx.level==='town'?'非本次补选范围／暂无乡镇得票':'非本次补选范围',color:neutral});
   if(shown<latest.length)graphLegend.push({label:'边界待核实',color:'#817561'});
   if(latest.some(c=>c.status==='catalog-only')||showTown.some(z=>partialTown(z.tr)))graphLegend.push({label:showTown.some(z=>partialTown(z.tr))?'票表待补／部分收录':'票表待补',color:'#f0f1f2',hatch:true});
   const key=el('div','','by-election-map-legend regular-history-legend');
   if(graphLegend.length&&state.legend.show!==false){
    const side=host.closest('.by-election-map-layout')?.querySelector('.map-data-rail'),docked=!!side&&!side.hidden,sideWidth=side?.getBoundingClientRect().width;
    graphLegendNode=buildByLegend(graphLegend,ctx.year+'年 '+labels[local]+'补选结果'+(panelType?' · '+electorateLabels[panelType]:''),metric,maxValue,docked&&sideWidth>100?Math.round(sideWidth):Math.max(260,Math.min(wideLegend?320:360,scene.width-24)),seatInfo,voteRows,docked);
    key.append(graphLegendNode);
    for(const row of graphLegendNode.querySelectorAll('[data-by-legend-party]')){
     const highlight=active=>{for(const p of locations.querySelectorAll('[data-by-parties]'))if(JSON.parse(p.dataset.byParties).includes(row.dataset.byLegendParty))p.classList.toggle('label-region-highlighted',active);};
     for(const [event,active] of [['pointerenter',true],['pointerleave',false],['focus',true],['blur',false]])row.addEventListener(event,()=>highlight(active));
     const selectParty=e=>{if(e.type==='keydown'&&!['Enter',' '].includes(e.key))return;e.preventDefault();const old=resultParty;if(resultView!=='candidates')pane.querySelector('[data-view="candidates"]')?.click();const filter=$('byElectionResultParty');if(!filter||![...filter.options].some(o=>o.value===row.dataset.byLegendParty))return;filter.value=old===row.dataset.byLegendParty?'':row.dataset.byLegendParty;filter.dispatchEvent(new Event('change',{bubbles:true}))};row.addEventListener('click',selectParty);row.addEventListener('keydown',selectParty);
    }
   }else key.hidden=true;
   graphNotes=[description.textContent,mapCaption.textContent,overflow.length?'行政区索引：'+overflow.map(q=>(q.number?q.number+' ':'')+q.label).join('；'):'','资料仅覆盖已核实的补选目录，不纳入定期选举趋势。'].filter(Boolean);
   const info=el('div','','canvas-info');info.append(el('span','','tiny-dot'),el('span','补选结果 · 点击区域查看候选人与得票'));const tip=el('div','','tooltip');tip.hidden=true;const footer=el('div','','canvas-bottom');const wheelHint=el('span');wheelHint.append(el('span','Ctrl/⌘＋滚轮缩放','map-wheel-desktop'),el('span','滚轮缩放','map-wheel-mobile'),document.createTextNode(' · 拖动平移'));footer.append(el('span',mapCaption.textContent),wheelHint);const topbar=el('div','','by-election-map-header');topbar.append(info,toolbar);body.append(topbar,map,tip,key,footer);
   host.replaceChildren(body,description);
   if(overflow.length){
    const index=el('aside','','map-number-key'),heading=el('div','','map-number-key-heading'),count=el('span',overflow.length+'项'+(overflow.some(q=>q.number==='—')?' · '+overflow.filter(q=>q.number==='—').length+'项未标注':'')),scroll=el('div','','map-number-key-scroll'),table=el('table'),tbody=el('tbody');heading.append(el('h3','行政区索引表'),count);table.append(tbody);scroll.append(table);index.append(heading,scroll);host.append(index);
    for(const q of overflow){const row=el('tr'),number=el('td',q.number||'—','number-key-number'),label=el('td',q.label);row.dataset.byIndexKey=q.path?.dataset.byRegion||'';row.tabIndex=0;row.setAttribute('role','button');row.setAttribute('aria-label',q.label);row.onclick=q.action;row.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();q.action?.()}};for(const [event,active] of [['pointerenter',true],['pointerleave',false],['focus',true],['blur',false]])row.addEventListener(event,()=>q.path?.classList.toggle('label-region-highlighted',active));row.append(number,label);tbody.append(row)}
    const cleanup=window.IslandWindows?.attachIndex?.(index);if(cleanup)panelCleanups.push(cleanup);
   }
   const hasShape=shapes.some(z=>z.f),tier=showTown.length||local==='township'&&hasShape?'town':hasShape&&local!=='mayor'?'district':'county';
   return {map,names,scene,fitViewBox,legend:graphLegendNode,wideLegend,notes:graphNotes,entries:graphLegend,appearance:{tier,countyOverlay:!focus&&tier!=='county'&&(!selected||!!county)},panelType};
  }catch(e){if(token===drawToken)host.replaceChildren(el('p','底图未能核对。实际场次与候选人结果仍可查询、下载。','data-help'));return null}
 }
 async function drawMap(host,batch,selected,town,token){
  const width=host.clientWidth,rail=host.parentElement.querySelector('.map-data-rail'),legendSlot=rail?.querySelector('.map-rail-legend'),indexSlot=rail?.querySelector('.map-rail-index');
  legendSlot?.replaceChildren();indexSlot?.replaceChildren();
  panelCleanups.splice(0).forEach(fn=>fn());renderedPanels=[];graph=null;
  const kinds=ctx.office==='council'&&ctx.electorate==='all'&&!selected?['regional','plains','mountain','indigenous','unknown'].filter(k=>batch.some(c=>(c.electorate||'unknown')===k)):[];
  const split=kinds.length>1;
  const work=split?kinds.map(type=>({type,batch:batch.filter(c=>(c.electorate||'unknown')===type)})):[{type:'',batch}];
  host.replaceChildren();const grid=el('div','','by-election-panels'+(split?' split':''));
  host.append(grid);
  for(const group of work){
   const section=el('section','','by-election-panel');
   if(split)section.append(el('h3',electorateLabels[group.type]));
   const slot=el('div','','by-election-panel-map');section.append(slot);grid.append(section);group.slot=slot;
  }
  // Sequential rendering keeps existing shared controls and index setup safe.
  const panels=[];
  for(const group of work){if(token!==drawToken)return;const p=await drawMapPanel(group.slot,group.batch,selected,town,token,group.type);if(p)panels.push(p);}
  if(token!==drawToken)return;
  if(rail&&!rail.hidden){for(const group of work){const slot=group.slot,key=slot.querySelector('.regular-history-legend'),index=slot.querySelector('.map-number-key');if(key&&!key.hidden&&legendSlot){legendSlot.append(key);slot.querySelector('.by-election-map-stage')?.classList.remove('by-legend-side')}if(!split&&index&&!index.hidden&&indexSlot)indexSlot.append(index)}}
  syncPartyFocus();renderedPanels=panels;graph=panels.length===work.length?panels[0]?.map||null:null;
  byAppearance=panels[0]?.appearance||null;syncBorderControls();mapAppearance();
  if(typeof ResizeObserver!=='undefined'){
   mapResize?.disconnect();
   const resize=()=>{if(token!==drawToken||!host.isConnected)return;
    const layout=host.parentElement;
    if(layout.classList.contains('map-rail-resizing')){layout.addEventListener('island-map-split-settled',resize,{once:true});return}
    if(Math.abs(host.clientWidth-width)>10){mapResize.disconnect();drawMap(host,batch,selected,town,token);}
   };
   let resizeFrame=0;mapResize=new ResizeObserver(()=>{if(!resizeFrame)resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;resize()})});mapResize.observe(host);
  }
 }
 function syncPartyFocus(){for(const row of pane.querySelectorAll('[data-by-legend-party]')){row.setAttribute('role','button');row.setAttribute('aria-pressed',String(!!resultParty&&row.dataset.byLegendParty===resultParty))}for(const p of pane.querySelectorAll('[data-by-parties]')){const keys=JSON.parse(p.dataset.byParties);p.classList.toggle('party-filter-muted',!!resultParty&&keys.length>0&&!keys.includes(resultParty));p.classList.toggle('party-filter-selected',!!resultParty&&keys.includes(resultParty))}const notice=pane.querySelector('.map-filter-notice');if(notice){notice.hidden=!resultParty;notice.querySelector('span').textContent=resultParty?'候选人筛选：'+resultParty:''}}
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&ctx&&resultParty&&!document.querySelector('dialog[open]')){const filter=$('byElectionResultParty');if(filter){filter.value='';filter.dispatchEvent(new Event('change',{bubbles:true}))}}});
 function visibleBatch(){return core.contestsFor(ctx.data,ctx.office,ctx.year,ctx.electorate).filter(c=>!ctx.county||n(c.county)===ctx.county)}
 function byOverviewData(batch,town){return core.overviewData(batch,town);}
 function voteShareCell(value,color){const cell=el('div','','map-share-cell');cell.append(el('span',rate(value)));const bar=window.IslandMapLayout?.rateBar(value,color);if(bar)cell.append(bar);return cell}
 function buildOverview(batch,town){
  const {stats,complete,all,overview,summary}=byOverviewData(batch,town);
  const panel=el('section','','history-view-panel'),mount=el('div','','by-overview-cards-home'),charts=el('div','','history-overview-charts');panel.append(el('h3','当前范围选举概况'));if(batch.length>1)panel.append(el('p','跨补选场次的选举人数、投票人数、候选人数和席次均按场次累计，可能包含重复参选或投票人员，不代表去重人数。','data-help'));if(town)panel.append(el('p','乡镇仅统计当地投票；正式当选标记属于原法定选区。','data-help'));
  if(summary)panel.append(el('p','此处为增额补选全市统计，不代表单一选区。候选人票表待补。','data-help'));
  panel.append(mount,charts);HistoryWorkspace.renderSharedOverviewCharts(charts,overview,{office:ctx.office,year:ctx.year});
  const parties=new Map();for(const r of all){const p=partyName(r.party),v=parties.get(p)||{votes:0,seats:0};v.votes+=r.votes;if(r.elected)v.seats++;parties.set(p,v)}const total=all.reduce((v,r)=>v+r.votes,0);panel.append(el('h3','政党得票与席次统计'),el('p',complete?'仅统计当前补选场次；乡镇得票与原选区当选结果分开计算。':'部分场次票表待补，以下仅为已收录结果，不代表全部补选。','data-help'),table(['政党',complete?'得票数':'已收录得票数',complete?'得票率':'已收录票数占比',complete?'当选席次':'已收录当选席次'],[...parties].sort((a,b)=>b[1].votes-a[1].votes).map(([p,v])=>[partyCell(p),fmt(v.votes),voteShareCell(total>0?v.votes/total*100:null,party(p).color),town?'—':fmt(v.seats)])));if(stats.some((x,i)=>!batch[i].turnout&&!town&&(!summary||summary.ballots===null)||partialTown(town)))panel.append(el('p','部分统计来自待核资料或尚有缺项，请查看候选人结果中的来源说明。','data-help'));return panel;
 }
 function draw(){
  if(!ctx?.data)return;
  railCleanup?.();railCleanup=null;indexCleanup?.();indexCleanup=null;panelCleanups.splice(0).forEach(fn=>fn());renderedPanels=[];const token=++drawToken;graph=null;byAppearance=null;mapResize?.disconnect();picker.replaceChildren();pane.replaceChildren();
  const year=ctx.year,yearBatch=core.contestsFor(ctx.data,ctx.office,year);if(ctx.electorate!=='all'&&!yearBatch.some(c=>(c.electorate||'unknown')===ctx.electorate))ctx.electorate='all';const all=core.contestsFor(ctx.data,ctx.office,year,ctx.electorate),batch=visibleBatch(),selected=batch.find(c=>c.id===ctx.id);
  reconcileMapFilters(ctx,selected,batch);
  const town=townRows(selected).find(t=>t.name===ctx.town);
  const years=core.years(ctx.data,ctx.office),yearValues=years.map(y=>[String(y),y+'年']);
  if(year&&!years.includes(year))yearValues.push([String(year),year+'年（目录未收录）']);
  yearValues.sort((a,b)=>Number(b[0])-Number(a[0]));
  select('byElectionYear','选举年份',yearValues,year,v=>{ctx.year=Number(v);ctx.county='';choose('')});
  if(ctx.office==='council'){const types=new Set(yearBatch.map(c=>c.electorate||'unknown'));if(types.size>1)select('byElectionElectorate','票种',[['all',electorateLabels.all],...Object.entries(electorateLabels).filter(([k])=>types.has(k))],ctx.electorate,v=>{ctx.electorate=v;ctx.county='';ctx.level=null;choose('')})}
  const counties=[...new Set(all.map(c=>n(c.county)))],countyOptions=[['','所有县市'],...window.HistoryCore.orderedCountyNames([...counties,...(ctx.county?[ctx.county]:[])]).map(c=>[c,counties.includes(c)?c:c+'（当前目录未收录）'])];
  ctx.level=ctx.level||'district';if(!townRows(selected).length&&ctx.level==='town')ctx.level='district';select('byElectionLevel','地图层级',[['district',ctx.office==='mayor'?'县市':ctx.office==='township'?'乡镇市区':'选举区'],...(townRows(selected).length?[['town','乡镇市区']]:[])],ctx.level,v=>{ctx.level=v;ctx.town='';draw();notify()});picker.append(el('div','地图范围','scope-heading'));select('byElectionCounty','县市',countyOptions,ctx.county,v=>{ctx.county=v;const matching=all.filter(c=>n(c.county)===v);choose(matching.length===1?matching[0].id:'')});select('byElectionContest','补选场次',batch.length?[['',ctx.county?ctx.county+'全年汇总':'全年汇总'],...batch.map(c=>[c.id,contestText(c)])]:[],ctx.id,v=>choose(v));
  if(townRows(selected).length){if(ctx.level==='town')select('byElectionTown','乡镇市区',[['','所有乡镇市区'],...townRows(selected).map(t=>[t.name,townLabel(t)+(partialTown(t)?'（部分资料）':'')])],ctx.town,v=>choose(ctx.id,v));}
  select('byElectionMetric','地图显示内容',[['party',ctx.level==='town'?'各乡镇市区最高票候选人':'当选政党／席次'],['share','得票率'],['votes','得票数']],ctx.metric,v=>{ctx.metric=v;ctx.candidate='';ctx.party='';draw();notify()});
  if(ctx.metric!=='party'){const parties=[...new Set((selected?[selected]:batch).flatMap(c=>(candidateRows(c)||[]).map(r=>partyName(r.party))))].filter(Boolean);select('byElectionParty','指定政党',[['','不指定政党'],...parties.map(p=>[p,p])],ctx.party||'',v=>{ctx.party=v;ctx.candidate='';draw();notify()});if(selected&&!ctx.party)select('byElectionCandidate','候选人',[['','最高票候选人'],...(candidateRows(selected)||[]).map(r=>[n(r.name),n(r.name)])],ctx.candidate,v=>{ctx.candidate=v;draw();notify()})}
  picker.append(button('重置地区与指标',()=>{ctx.county='';ctx.electorate='all';ctx.metric='party';ctx.candidate='';ctx.party='';ctx.level=null;choose('')}));
  const scoped=selected?[selected]:batch,totals={knownContests:scoped.length,districtResults:scoped.filter(c=>c.status==='district-results').length},title=[year?year+'年':'',labels[ctx.office]+'补选',ctx.office==='council'&&ctx.electorate!=='all'?electorateLabels[ctx.electorate]:'',selected?region(selected)+'（'+selected.date+'）':ctx.county?ctx.county+' · 全年汇总':'全年汇总',town?townLabel(town):''].filter(Boolean).join(' · ');
  currentTitle=title+(ctx.metric==='party'?(ctx.level==='town'?' · 各乡镇市区最高票候选人':''):' · '+(ctx.party||ctx.candidate||'最高票候选人')+(ctx.metric==='share'?'得票率':'得票数'));const heading=el('h2',currentTitle);heading.id='byElectionTitle';
  const coverage=el('p','','data-help');
  coverage.append('当前范围：已收录 '+totals.knownContests+' 场，其中 '+totals.districtResults+' 场已收录完整选区票表（部分仍待官方原件核验）。未收录不等于未举行。',document.createTextNode(' '),link('查看中选会补选目录',indexURL));
  const openCoverage=button('数据完整度',()=>window.HistoryCoverage.openDialog({nature:'by-election',office:ctx.office,year:ctx.year}));
  openCoverage.setAttribute('aria-haspopup','dialog');openCoverage.id='byElectionCoverageOpen';
  pane.append(heading);
  if(ctx.scopeNotice)pane.append(el('p',ctx.scopeNotice,'data-help'));
  if(!batch.length){pane.append(coverage,openCoverage,el('p',ctx.year&&ctx.year<1987?'该年份早于本站历史选举收录范围。':(ctx.county?'当前县市及年份':'当前年份')+'未收录可确认的补选场次，不能据此认定未举行。','data-help'));return}
  const host=el('div','','by-election-map map-view-with-keys');host.id='byElectionMapWithKey';host.append(el('p','正在核对历史底图…','data-help'));
  const layout=el('div','','by-election-map-layout'),side=el('aside','','map-data-rail'),railToggle=el('button','','button quiet map-rail-toggle');side.id='byElectionDataRail';side.setAttribute('aria-label','补选数据栏');railToggle.type='button';railToggle.setAttribute('aria-controls',side.id);
  const quick=el('section','','map-rail-summary'),quickCards=el('div','','history-overview-cards'),overview=byOverviewData(scoped,town).overview;
  quick.append(el('h3','选举概况'));for(const c of HistoryWorkspace.overviewCards(overview)){const item=el('article','','history-overview-card');item.dataset.group=c.group;item.append(el('span',c.label),el('strong',c.value),el('small',c.detail));quickCards.append(item)}const peopleNote=[scoped.length>1?'按场次累计，不代表去重人数':'',town?'乡镇不单独分配席次':''].filter(Boolean).join('；');const hasExtra=window.IslandMapLayout?.decorateMetrics(quickCards,{peopleNote,separateBallots:HistoryWorkspace.separateOverviewBallots(overview)});quick.append(quickCards);const more=button('展开全部指标',()=>{const open=quick.classList.toggle('map-rail-all-metrics');more.setAttribute('aria-expanded',String(open));more.textContent=open?'收起次要指标':'展开全部指标'});more.classList.add('map-rail-more');more.setAttribute('aria-expanded','false');more.hidden=hasExtra===false;quick.append(more);
  const list=el('section','','map-rail-contests');list.hidden=batch.length<2;list.append(el('h3','补选场次（'+batch.length+'）'));for(const c of batch){const b=button(contestText(c),()=>choose(c.id));b.classList.add('map-rail-contest');b.dataset.byResultKey=c.id;if(c.id===ctx.id)b.setAttribute('aria-current','true');const winners=(c.candidates||[]).filter(r=>r.elected);if(winners.length)b.append(el('small',winners.map(r=>n(r.name)+' · '+partyName(r.party)).join('；')));const highlight=active=>{for(const path of host.querySelectorAll('[data-by-region]'))if(path.dataset.byRegion===c.id)path.classList.toggle('label-region-highlighted',active)};for(const [event,active] of [['pointerenter',true],['pointerleave',false],['focus',true],['blur',false]])b.addEventListener(event,()=>highlight(active));list.append(b)}
  const jump=button('查看选举概况 ↓',()=>{if(resultView!=='overview')pane.querySelector('[data-view="overview"]')?.click();pane.querySelector('.by-election-results')?.scrollIntoView({block:'start',behavior:'instant'})});quick.append(jump);
  const notice=el('div','','map-filter-notice');notice.hidden=true;notice.setAttribute('role','status');notice.append(el('span'),button('取消筛选',()=>{if(resultView!=='candidates')pane.querySelector('[data-view="candidates"]')?.click();const f=$('byElectionResultParty');if(f){f.value='';f.dispatchEvent(new Event('change',{bubbles:true}))}}));side.append(quick,notice,el('div','','map-rail-legend'),list,el('div','','map-rail-index'));layout.append(railToggle,host,side);pane.append(layout);
  const dockCards=()=>{const mount=pane.querySelector('.by-overview-cards-home'),parent=side.hidden&&mount?mount:quick;if(quickCards.parentElement!==parent){if(parent===quick)quick.insertBefore(quickCards,more);else parent.append(quickCards)}};
  const syncRail=window.IslandMapLayout?.attachBy(layout,side,railToggle);if(!syncRail){side.hidden=true;railToggle.hidden=true}else{const sync=()=>{if(!layout.isConnected){window.removeEventListener('island-map-rail-change',sync);return}syncRail();dockCards()};window.addEventListener('island-map-rail-change',sync);railCleanup=()=>window.removeEventListener('island-map-rail-change',sync)}
  // A failed map must never clear the independently loaded election tables.
  const renderMap=async(retry=false)=>{
   try{
    if(!data)await (retry?startMapLoad():mapPromise);
    if(token!==drawToken||!host.isConnected)return;
    await drawMap(host,batch,selected,town,token);
   }catch(error){
    if(token!==drawToken||!host.isConnected)return;
    console.error('补选底图载入失败',error);
    host.replaceChildren(el('p','底图暂时未能载入，候选人结果及选举统计仍可查看。','data-help'),button('重试底图',()=>renderMap(true)));
   }
  };
  void renderMap();
  const results=el('section','','history-result-section by-election-results'),head=el('div','','history-result-heading'),switcher=el('div','','history-view-switch');head.append(el('h2','结果与统计'),switcher,button('↑ 返回地图',()=>window.IslandMapLayout?.backToMap()));results.append(head,coverage);pane.append(results);
  const panel=el('div','','history-view-panel');results.append(panel);const villageTable=printedVillageTable(selected,town);if(villageTable)results.append(villageTable);const scope=selected?[selected]:batch;
  const renderPanel=()=>{panel.replaceChildren();for(const b of switcher.querySelectorAll('[data-view]')){const active=b.dataset.view===resultView;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))}if(resultView==='overview'){panel.append(buildOverview(scope,town));dockCards();return}dockCards();
   const tools=el('div','','history-search-tools'),search=el('input');search.type='search';search.placeholder='搜索候选人、地区或政党';search.value=searchText;search.setAttribute('aria-label',search.placeholder);search.id='byElectionSearch';
   const partyFilter=el('select');partyFilter.id='byElectionResultParty';partyFilter.setAttribute('aria-label','筛选政党');const parties=[...new Set(scope.flatMap(c=>(candidateRows(c,town)||[]).map(r=>partyName(r.party))))];partyFilter.replaceChildren(new Option('全部政党',''),...parties.map(p=>new Option(p,p)));if(!parties.includes(resultParty))resultParty='';partyFilter.value=resultParty;tools.append(search,partyFilter);
   const listing=el('div'),pager=el('div','','history-pager'),prev=button('上一页',()=>{resultPage--;renderListing()}),next=button('下一页',()=>{resultPage++;renderListing()}),pageText=el('span');pager.append(prev,pageText,next);
   const renderListing=()=>{listing.replaceChildren();const filtered=scope.map(c=>{const rows=candidateRows(c,town);return {c,rows:rows?rows.filter(r=>(!resultParty||partyName(r.party)===resultParty)&&(!searchText||[n(r.name),partyName(r.party),region(c)].some(v=>v.includes(searchText)))):null}});const total=filtered.reduce((n,x)=>n+(x.rows?.length||0),0),groupedPages=window.HistoryCore.groupedResultPages(filtered.filter(x=>x.rows?.length||(!x.rows&&!searchText&&!resultParty)),x=>x,100,x=>x.rows?.length||1),pages=Math.max(1,groupedPages.length);resultPage=Math.max(0,Math.min(resultPage,pages-1));for(const {c,rows} of groupedPages[resultPage]||[]){if(!rows){listing.append(renderResult(c,town,!!selected));continue}listing.append(renderResult(c,town,!!selected,rows))}if(!listing.children.length)listing.append(el('p','没有符合筛选条件的候选人。','data-help'));prev.disabled=resultPage===0;next.disabled=resultPage>=pages-1;pageText.textContent=(resultPage+1)+' / '+pages+' 页 · '+total+' 条候选人记录';pager.hidden=pages===1};
   search.oninput=()=>{searchText=n(search.value.trim());resultPage=0;renderListing()};partyFilter.onchange=()=>{resultParty=partyFilter.value;resultPage=0;renderListing();syncPartyFocus()};panel.append(tools,listing,pager);renderListing();syncPartyFocus()};
  for(const [view,label] of [['candidates','候选人结果'],['overview','选举概况']]){const b=button(label,()=>{resultView=view;renderPanel();notify()});b.dataset.view=view;switcher.append(b)}switcher.append(openCoverage);const csv=button('导出结果 CSV',()=>save(new Blob([rowsAsCsv(scope,town)],{type:'text/csv;charset=utf-8'}),HistoryExport.filename(title)+'.csv'));csv.title='导出当前选举范围的完整结果，不受候选人搜索、政党筛选或分页影响';head.append(csv);renderPanel();
  // All contests remain in the contest selector and candidate result listing; no duplicate annual table.
 }
 window.HistoryByElection={applyAppearance:mapAppearance,open,close,route,active:()=>!!ctx,appearance:()=>byAppearance,exportSource,exportReady:()=>!!graph,exportTitle:()=>currentTitle,exportKey:()=>JSON.stringify([route(),ctx?.level,ctx?.metric,ctx?.candidate,ctx?.party,ctx?.county])};
})();
