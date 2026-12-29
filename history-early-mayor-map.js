/* Early archive map: confirmed outcomes, never inferred from vote rank.
 * The county geometry uses the same pre-merger reconstruction as the local workbench.
 * Party fields retain their individual provenance. */
(function(root){
'use strict';
const valid=v=>Number.isSafeInteger(v)&&v>=0;
const norm=v=>String(v??'').trim().replaceAll('臺','台').replaceAll('縣','县').replaceAll('黨','党').replaceAll('無','无');
const countyNorm=v=>norm(v).replaceAll('蘭','兰').replaceAll('東','东').replaceAll('義','义').replaceAll('園','园').replaceAll('蓮','莲').replaceAll('雲','云');
const officialPartyCounties=new Set(['台北县','宜兰县','高雄县','屏东县','新竹市']);
function nominationVerified(county,p){
 const ev=p?.nominationEvidence;
 if(Array.isArray(ev?.table1Key)){
  const party={'':'無黨籍','國提':'中國國民黨','民提':'民主進步黨','工提':'工黨'}[ev.code];
  const page={'桃园县':118,'新竹县':118,'台中县':119,'彰化县':119,'南投县':119,'云林县':119,'基隆市':121,'台中市':121,'嘉义市':122,'台南市':122}[county];
  return !!page&&ev.page===page&&ev.definitionPage===123&&party===p.party&&
   ev.source==='reports/research-handoffs/20261223-mayor1989-nccu-candidate-fields.json'&&
   ev.studySha256==='26bc6d222bbae1dd24dfc02af53affc63d4e116c353ef895d171df2b73048b4f'&&
   (!p.elected||(ev.pressPage===7&&ev.pressSha256==='fff4c427ead0c8ad10917b7d7db5dc9a6c98d8310eda9e6f0a17d3f9188b1011'))&&
   countyNorm(ev.table1Key[0])===county&&JSON.stringify(ev.table1Key.slice(1))===JSON.stringify([p.number,p.name,p.votes,p.party,p.elected]);
 }

 if(ev?.source==='reports/research-handoffs/20261223-mayor1989-nccu-candidate-fields.json'&&ev.page===120&&ev.definitionPage===123&&
    ev.studySha256==='26bc6d222bbae1dd24dfc02af53affc63d4e116c353ef895d171df2b73048b4f'){
  const rows=county==='嘉义县'?[['何嘉榮',95721,''],['侯海熊',57421,'民提']]:
   county==='台东县'?[['宋彥雄',22426,''],['屠耀生',2956,''],['鄭烈',55193,'國提'],['楊傳廣',8130,'民提'],['許添枝',1158,'']]:[];
  const r=rows[p.number-1];
  return !!r&&Number.isInteger(p.number)&&r[0]===p.name&&r[1]===p.votes&&r[2]===ev.code&&p.elected===(p.number===3)&&
   p.party===({'':'無黨籍','民提':'民主進步黨','國提':'中國國民黨'})[r[2]];
 }

 if(ev?.source==="sources/history-expansion/mayor-1989-three-winner-nominations-20261229.json"&&ev.definitionPage===123&&ev.pressPage===7){
  const row=[["云林县",119,4,"廖泉裕",207327,"男","國提","中國國民黨"],["嘉义县",120,3,"陳適庸",107880,"男","國提","中國國民黨"],["基隆市",121,3,"林水木",88338,"男","國提","中國國民黨"]].find(r=>r[0]===county.replaceAll('雲','云').replaceAll('義','义'));
  return !!row&&ev.officialWinnerLocator===(row[0]==='基隆市'?'017_085_0000835774':'411')&&ev.page===row[1]&&p.number===row[2]&&p.name===row[3]&&p.votes===row[4]&&p.gender===row[5]&&ev.code===row[6]&&p.party===row[7]&&p.elected===true;
 }
 if(ev?.source==="sources/history-expansion/mayor-1989-five-winner-nominations-20261229.json"&&ev.definitionPage===123&&ev.pressPage===7&&ev.officialWinnerPage===411){
  const row=[["桃园县",118,4,"劉邦友",307003,"男","國提","中國國民黨"],["新竹县",118,1,"范振宗",98569,"男","民提","民主進步黨"],["台中县",119,2,"廖了以",351163,"男","國提","中國國民黨"],["彰化县",119,2,"周清玉",296531,"女","民提","民主進步黨"],["南投县",119,2,"林源朗",135743,"男","國提","中國國民黨"]].find(r=>r[0]===county.replaceAll('園','园'));
  return !!row&&ev.page===row[1]&&p.number===row[2]&&p.name===row[3]&&p.votes===row[4]&&p.gender===row[5]&&ev.code===row[6]&&p.party===row[7]&&p.elected===true;
 }
 if(ev?.source==='sources/history-expansion/mayor-1989-miaoli-tainan-nominations.json'&&ev.definitionPage===123){
  const ml=county==='苗栗县',i=p.number-1;
  const row=(ml?[['張榮顯',14253,'','無黨籍'],['張秋華',147760,'國提','中國國民黨'],['陳秀龍',87633,'','無黨籍']]:
   county==='台南县'?[['蔡四結',16954,'自提','中國自強黨'],['李宗藩',234237,'民提','民主進步黨'],['李雅樵',243766,'國提','中國國民黨']]:[])[i];
  return !!row&&Number.isInteger(p.number)&&ev.page===(ml?119:120)&&p.name===row[0]&&p.votes===row[1]&&ev.code===row[2]&&p.party===row[3]&&p.elected===(i===(ml?1:2));
 }
 return officialPartyCounties.has(county)||(county==='澎湖县'&&p?.name==='王乾同'&&p.votes===34788&&p.elected===true&&
   ['中國國民黨','中国国民党'].includes(p.party)&&p.nominationEvidence?.source==='sources/history-expansion/mayor-penghu-1989-nomination.json'&&p.nominationEvidence.page===142);
}
function model(contests,normalize=norm){
 if(!Array.isArray(contests))throw Error('1989县市长档案缺失');
 const out=[],seen=new Set();
 for(const c of contests){
  const county=countyNorm(normalize(c.county)),people=c.candidates;
  if(!county||seen.has(county)||!Array.isArray(people)||!people.length)throw Error('1989县市长档案地区重复或名录缺失');
  seen.add(county);
  const winners=people.filter(p=>p.elected===true),winner=winners.length===1?winners[0]:null;
  const party=winner?.party?normalize(winner.party):null;
  const partyVerified=!!party&&nominationVerified(county,winner);
  const totals=Object.fromEntries(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>[k,valid(c[k])?c[k]:null]));
  const closed=totals.valid_votes>0&&people.every(p=>valid(p.votes))&&people.reduce((n,p)=>n+p.votes,0)===totals.valid_votes;
  out.push({county,winner:winner?normalize(winner.name):null,party,partyVerified,status:winner?(partyVerified?'confirmed-party':party?'listed-party':'unknown-party'):'unknown-winner',people,totals,closed});
 }
 return out;
}
function records(contests,normalize=norm){
 return model(contests,normalize).flatMap(c=>c.people.map(p=>({office:'mayor',year:1989,routeYear:1989,ballot:'regional',county:c.county,district:c.county,name:p.name,party:p.party||'',listedParty:!!p.party&&!nominationVerified(c.county,p),number:valid(p.number)?p.number:null,votes:valid(p.votes)?p.votes:null,share:c.closed&&valid(p.votes)?p.votes/c.totals.valid_votes*100:null,elected:typeof p.elected==='boolean'?p.elected:null,incumbent:typeof p.incumbent==='boolean'?p.incumbent:null,gender:p.gender||null,archiveOnly:true,statistics:c.totals,sourceStatus:'当选、推荐及得票按字段分别核验'+(p.publishedStudyFields?'；号次、性别或落选有同期研究表1佐证（非签章原件）':'')+(c.closed?'':'；有效票或完整对账待核')})));
}
const api={model,records};if(typeof module!=='undefined'&&module.exports){module.exports=api;return}
root.HistoryEarlyMayorMap=api;
const el=(tag,t,cls)=>{const x=document.createElement(tag);if(t!==undefined)x.textContent=t;if(cls)x.className=cls;return x};
const svg=(tag,attrs={})=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n};
function color(p){if(!p)return '#d9dfdc';if(typeof isIndependentParty==='function'&&isIndependentParty(p))return '#000000';return (typeof partyMatch==='function'?partyMatch(p)?.color:null)||'#87988e'}
function render(host,contests,normalize=norm){
 const rows=model(contests,normalize),lookup=new Map(rows.map(x=>[x.county,x])),allRecords=records(contests,normalize);
 const section=el('section',undefined,'coverage-v2-panel');section.append(el('h5','1989年县市长当选档案地图'),el('p','当选身份有来源佐证才着色；实色为已核推荐，斜纹为档案表列政党，灰色为推荐待核或不适用。县市边界由网站既有合并前县市归属和现有几何重建，并非1989年历史测绘图。点击地图或县市查看逐人档案。','data-help'));
 const status=el('p',rows.filter(x=>x.winner).length+' / '+rows.length+' 个已收录县市有唯一当选标记；正在读取地图…','data-help'),graph=svg('svg',{role:'group','aria-label':'1989年县市长档案地图',preserveAspectRatio:'xMidYMid meet'});graph.style.cssText='width:100%;height:clamp(300px,55vh,540px);display:block';
 const detail=el('div'),wrap=el('div',undefined,'coverage-scroll'),table=el('table',undefined,'history-candidate-table'),head=el('thead'),hr=el('tr'),body=el('tbody');
 for(const v of ['县市','当选人','档案政党','推荐核验'])hr.append(el('th',v));head.append(hr);table.append(head,body);wrap.append(table);
 let selected='';const controls=new Map(),shapes=new Map();
 function highlight(county){for(const [k,p] of shapes){p.setAttribute('stroke-width',k===county?'2.5':'.8');p.setAttribute('stroke',k===county?'#182d26':'#546f62');}}
 function choose(county){
  selected=county;highlight(county);
  for(const [k,b] of controls)b.setAttribute('aria-pressed',String(k===county));
  const c=lookup.get(county);detail.replaceChildren();if(!c)return;
  detail.append(el('h5',county+' · 候选人档案'),el('p','票数为现有档案记录，独立原件核验见下方完整度；未确认字段留空。','data-help'));
  const w=el('div',undefined,'coverage-scroll'),t=el('table',undefined,'history-candidate-table'),h=el('thead'),r=el('tr'),b=el('tbody');
  const selectedRecords=allRecords.filter(r=>r.county===county);
  const turnout=c.totals,fmt=v=>valid(v)?v.toLocaleString('zh-CN'):'待核',rate=(a,b)=>valid(a)&&valid(b)&&b>0?(100*a/b).toFixed(2)+'%':'待核';
  detail.append(el('p','选举人数 '+fmt(turnout.registered_voters)+' · 投票人数 '+fmt(turnout.ballots_cast)+' · 有效票 '+fmt(turnout.valid_votes)+' · 无效票 '+fmt(turnout.invalid_votes)+' · 投票率 '+rate(turnout.ballots_cast,turnout.registered_voters)+' · 有效率 '+rate(turnout.valid_votes,turnout.ballots_cast),'data-help'));
  detail.append(root.HistoryExport.archiveControls({title:'1989年县市长-'+county,records:selectedRecords,normalize}));
  for(const v of ['号次','姓名','档案政党','性别','现任','得票数','得票率','当选'])r.append(el('th',v));h.append(r);t.append(h,b);
  for(const p of [...c.people].sort((a,b)=>(b.votes??-1)-(a.votes??-1))){const row=el('tr'),mark=el('td');if(p.elected===true){const img=el('img');img.src='assets/elected-mark.png';img.alt='当选';img.width=18;img.height=18;mark.append(img)}else if(p.elected==null)mark.textContent='待核';
   for(const v of [p.number??'—',normalize(p.name),p.party?normalize(p.party):'待核',p.gender||'—',p.incumbent===true?'是':p.incumbent===false?'':'—',valid(p.votes)?p.votes.toLocaleString('zh-CN'):'待核',c.closed&&valid(p.votes)?(100*p.votes/c.totals.valid_votes).toFixed(2)+'%':'—'])row.append(el('td',String(v)));row.append(mark);b.append(row)}
  w.append(t);detail.append(w);
 }
 for(const c of rows){const tr=el('tr'),td=el('td'),b=el('button',c.county,'button quiet');b.type='button';b.setAttribute('aria-pressed','false');b.onclick=()=>choose(c.county);b.onmouseenter=()=>highlight(c.county);b.onmouseleave=()=>highlight(selected);b.onfocus=()=>highlight(c.county);b.onblur=()=>highlight(selected);controls.set(c.county,b);td.append(b);tr.append(td,el('td',c.winner||'待核'),el('td',c.party||'待核'),el('td',c.partyVerified?'已核':c.party?'表列，待核':'待核'));body.append(tr)}
 const legend=[...new Set(rows.map(r=>r.party).filter(Boolean))].map(p=>({label:p,color:color(p)}));legend.push({label:'灰色：未知／不适用',color:'#d9dfdc'});
 section.append(status,root.HistoryExport.archiveControls({title:'1989年县市长档案地图',records:allRecords,graph,legend,normalize,notes:['实色：已核推荐；斜纹：表列政党，待核。县市几何按历史行政归属重建。']}),graph,wrap,detail);host.append(section);
 (async()=>{
  if(typeof data==='undefined'||!data?.counties)throw Error('基础地图尚未载入，可先查阅表格。');
  const reference=await root.HistoryPresidential.load(2008);
  const geo=root.HistoryLocal.geometry({year:1989,rows:[],contests:[]},data,reference,normalize,root.HistoryCore.mergePaths,root.HistoryPresidential.modernCounty,root.HistoryPresidential.baseTown);
  if(!section.isConnected)return;
  const fs=geo.counties.filter(f=>Array.isArray(f.box)&&f.box.length===4&&f.d);
  const matches=fs.filter(f=>lookup.has(countyNorm(normalize(f.name))));if(matches.length!==rows.length)throw Error('县市几何对应未通过：'+matches.length+'/'+rows.length+'；不绘制不完整地图。');
  const x=Math.min(...fs.map(f=>f.box[0])),y=Math.min(...fs.map(f=>f.box[1])),x2=Math.max(...fs.map(f=>f.box[2])),y2=Math.max(...fs.map(f=>f.box[3])),pad=Math.max(x2-x,y2-y)*.04;
  graph.setAttribute('viewBox',[x-pad,y-pad,x2-x+2*pad,y2-y+2*pad].join(' '));
  const defs=svg('defs');graph.append(defs);
  for(const f of fs){
   const key=countyNorm(normalize(f.name)),c=lookup.get(key);let fill=c?.partyVerified?color(c.party):'#d9dfdc';
   if(c?.status==='listed-party'){const id='early-mayor-hatch-'+defs.childElementCount,pattern=svg('pattern',{id,width:8,height:8,patternUnits:'userSpaceOnUse',patternTransform:'rotate(45)'});pattern.append(svg('rect',{width:8,height:8,fill:'#f3f3ef'}),svg('rect',{width:3,height:8,fill:color(c.party)}));defs.append(pattern);fill='url(#'+id+')'}
   const label=key+' · '+(c?[(c.winner||'当选待核'),c.party||'推荐待核',c.partyVerified?'推荐已核':c.party?'表列政党，待核':''].filter(Boolean).join(' · '):'当届未举行此类选举');
   const p=svg('path',{d:f.d,fill,stroke:'#546f62','stroke-width':'.8','vector-effect':'non-scaling-stroke','fill-rule':f.fillRule||'evenodd','aria-label':label,...(c?{tabindex:0,role:'button'}:{})});const title=svg('title');title.textContent=label;p.append(title);
   if(c){shapes.set(key,p);p.style.cursor='pointer';p.onclick=()=>choose(key);p.onmouseenter=()=>highlight(key);p.onmouseleave=()=>highlight(selected);p.onfocus=()=>highlight(key);p.onblur=()=>highlight(selected);p.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(key)}}}
   graph.append(p);
  }
  root.HistoryExport.archiveMapFurniture(graph);
  if(selected)choose(selected);
  status.textContent=rows.filter(x=>x.winner).length+' / '+rows.length+' 个已收录县市有唯一当选标记；'+rows.filter(x=>x.partyVerified).length+' 个已核推荐政党。其余按资料状态标记。';
 })().catch(e=>{if(section.isConnected){graph.remove();status.textContent='地图暂不可用：'+e.message}});
}
api.render=render;
})(typeof globalThis!=='undefined'?globalThis:this);
