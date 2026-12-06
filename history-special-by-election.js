/* Specialized by-election archives reuse the coverage validators, not the regular BEL manifest. */
(function(root){
'use strict';
const offices=['provincial-council','national-assembly'];
const safe=v=>Number.isSafeInteger(v)&&v>=0;
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
const norm=v=>String(v??'').replaceAll('臺','台').replaceAll('縣','县').replaceAll('蘭','兰').replaceAll('鄉','乡').replaceAll('鎮','镇').replaceAll('黨','党').replaceAll('選','选').replaceAll('區','区').replaceAll('門','门').replaceAll('無','无');
function model(records,office){
 if(!offices.includes(office)||!Array.isArray(records))throw Error('专项补选档案类别错误');
 const ids=new Set();
 return records.map(r=>{
  if(r.office!==office||r.date<'1987-07-15'||!r.id||ids.has(r.id)||!safe(r.seats)||r.seats<1||!Array.isArray(r.candidates))throw Error('专项补选场次范围错误');
  ids.add(r.id);
  const official=r.verification==='official-minutes-poll-winner-and-roster'||r.verification==='official-candidate-and-town-vote-text; exact-reconciliation'||String(r.verification).startsWith('official-votes-and-winners');
  const originalParty=office==='provincial-council'&&r.tickets==='verified',p=r.statistics||{};
  const closed=safe(p.valid_votes)&&p.valid_votes>0&&r.candidates.length>0&&r.candidates.every(c=>safe(c.votes))&&sum(r.candidates,c=>c.votes)===p.valid_votes;
  const candidates=r.candidates.map(c=>({...c,number:safe(c.number)?c.number:null,votes:safe(c.votes)?c.votes:null,share:closed?100*c.votes/p.valid_votes:null,reportedElected:typeof c.elected==='boolean'?c.elected:null,elected:official&&typeof c.elected==='boolean'?c.elected:null,partyVerified:originalParty&&c.party!=null}));
  return {...r,official,closed,candidates,statistics:p,townVotes:Array.isArray(r.townVotes)?r.townVotes:[],sourceLabel:r.verification==='official-minutes-poll-winner-and-roster'?'官方会议确认场次、当选与名录；票表待补':originalParty?'官方原表文字，候选票及乡镇票闭合；原页图像待核':official?'官方审定文本核对得票与当选；其余字段及原页待核':r.candidates.length?'候选人登记原件；得票与当选为二手资料':'二手场次目录；原始资料待补'};
 });
}
async function load(office,coverage,fetcher=root.fetch,normalize=norm){
 const read=async p=>{const res=await fetcher('sources/history-expansion/'+p+'.json',{cache:'no-cache'});if(!res.ok)throw Error('补选档案读取失败：'+p);return res.json()};
 if(office==='provincial-council'){const [a,b]=await Promise.all([read('provincial-council-yilan-1989-1998-official'),read('research/1994-1996-provincial-direct-and-by-election/by-election-staging')]);return model(coverage.provincialCouncilByElectionCoverage(a,normalize,b).records,office)}
 if(office==='national-assembly')return model(coverage.assemblyByElectionCoverage(await read('national-assembly-by-elections-staging'),normalize).records,office);
 throw Error('专项补选类别错误');
}
function csv(rows){
 const cell=v=>'"'+String(v??'').replace(/"/g,'""').replace(/^[=+@-]/,"'$&")+'"';
 const header=['日期','县市','选区','应选席次','选举人数','实投','有效票','无效票','号次','姓名','政党原档','推荐核验','党籍原档','性别','现任','得票数','得票率','当选','表列当选','资料状态'];
 const out=[header];
 for(const r of rows){const p=r.statistics;for(const c of r.candidates.length?r.candidates:[{}])out.push([r.date,r.county,r.district,r.seats,p.registered_voters,p.ballots_cast,p.valid_votes,p.invalid_votes,c.number,c.name,c.party,c.party==null?'待核':c.partyVerified?'原表文字':'表列待核',c.affiliation,c.gender,c.incumbent===true?'是':c.incumbent===false?'否':'',c.votes,c.share==null?'':c.share.toFixed(2)+'%',c.elected===true?'是':c.elected===false?'否':'',c.reportedElected===true?'是':c.reportedElected===false?'否':'',r.sourceLabel])}
 return '\uFEFF'+out.map(r=>r.map(cell).join(',')).join('\r\n');
}
const api={offices,model,load,csv};if(typeof module!=='undefined'&&module.exports){module.exports=api;return}
root.HistorySpecialByElection=api;
const e=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x};
const svg=(tag,a={})=>{const x=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(a))x.setAttribute(k,String(v));return x};
const fmt=v=>safe(v)?v.toLocaleString('zh-CN'):'—';
const pct=v=>Number.isFinite(v)?v.toFixed(2)+'%':'—';
const n=v=>typeof simplify==='function'?simplify(String(v??'')):norm(v);
const name=r=>[n(r.county)||'台湾省',n(r.district)].filter(Boolean).join(' · ');
function table(headers,rows){const box=e('div',undefined,'history-table-wrap'),t=e('table',undefined,'history-candidate-table'),h=e('thead'),b=e('tbody'),tr=e('tr');box.tabIndex=0;box.setAttribute('role','region');box.setAttribute('aria-label',headers.join('、'));for(const v of headers){const th=e('th',v);th.scope='col';tr.append(th)}h.append(tr);for(const row of rows){const rr=e('tr');for(const v of row){const td=e('td');if(v instanceof Node)td.append(v);else td.textContent=String(v??'—');rr.append(td)}b.append(rr)}t.append(h,b);box.append(t);return box}
function button(t,fn){const b=e('button',t,'button quiet');b.type='button';b.onclick=fn;return b}
function saveCsv(rows,title){const blob=new Blob([csv(rows)],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=e('a');a.href=url;a.download=title+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function partyColor(p){if(!p)return '#a6afaa';if(typeof isIndependentParty==='function'&&isIndependentParty(p))return '#000000';return (typeof partyMatch==='function'?partyMatch(p)?.color:null)||'#87988e'}
function mark(c){if(c.elected===true){const img=e('img');img.src='assets/elected-mark.png';img.alt='当选';img.width=18;img.height=18;return img}return c.elected===false?'':c.reportedElected===true?'表列当选，待核':'待核'}
function draw(host,picker,ctx,notify){
 ctx.archiveExport=null;
 const all=ctx.specialRecords,years=[...new Set(all.map(r=>r.year))].sort((a,b)=>b-a);
 if(!years.includes(ctx.year))ctx.year=years[0]??null;
 const batch=all.filter(r=>r.year===ctx.year),selected=batch.find(r=>r.id===ctx.id);
 if(!selected)ctx.id='';
 const scope=selected?[selected]:batch;
 function select(id,label,options,value,fn){const l=e('label',label,'label'),s=e('select');l.htmlFor=id;s.id=id;for(const [v,t] of options)s.add(new Option(t,v));s.value=String(value??'');s.onchange=()=>fn(s.value);picker.append(l,s)}
 function change(fn){fn();ctx.town='';draw(host,picker,ctx,notify);notify();root.dispatchEvent(new Event('site-route-commit'))}
 picker.replaceChildren();host.replaceChildren();
 select('byElectionYear','选举年份',years.map(y=>[y,y+'年']),ctx.year,v=>change(()=>{ctx.year=Number(v);ctx.id='';ctx.county=''}));
 select('byElectionContest','补选场次',[['','全年汇总'],...batch.map(r=>[r.id,r.date+' · '+name(r)])],ctx.id,v=>change(()=>{ctx.id=v;ctx.county=''}));
 const title=ctx.year+'年'+(ctx.office==='provincial-council'?'台湾省议员':'“国大代表”')+'补选'+(selected?' · '+name(selected):' · 全年汇总'),h=e('h2',title);h.id='byElectionTitle';host.append(h,e('p','已发现'+all.length+'场；当前范围'+scope.length+'场。目录总量尚未确认，不将未发现场次或未知票数当零。','data-help'));
 const actions=e('div',undefined,'history-view-switch');actions.append(button('数据完整度',()=>root.HistoryCoverage.openDialog({nature:'by-election',office:ctx.office,year:ctx.year})),button('导出结果 CSV',()=>saveCsv(scope,title)));host.append(actions);
 const mapHost=e('section',undefined,'by-election-map'),msg=e('p','正在核对历史地图…','data-help');mapHost.append(e('h3','场次位置与已存乡镇得票'),msg);host.append(mapHost);
 const results=e('section',undefined,'history-result-section by-election-results');results.append(e('h2','结果与统计'));
 for(const r of scope){
  const section=e('section',undefined,'coverage-v2-panel'),p=r.statistics,turnout=p.registered_voters>0&&safe(p.ballots_cast)?100*p.ballots_cast/p.registered_voters:null,valid=p.ballots_cast>0&&safe(p.valid_votes)?100*p.valid_votes/p.ballots_cast:null;
  section.append(e('h3',r.date+' · '+name(r)),e('p',r.sourceLabel,'data-help'));
  const stats=[['应选席次',fmt(r.seats)],['选举人数',fmt(p.registered_voters)],['投票人数',fmt(p.ballots_cast)],['有效票',fmt(p.valid_votes)],['无效票',fmt(p.invalid_votes)],['投票率',pct(turnout)],['有效率',pct(valid)]],cards=e('div',undefined,'history-overview-cards');
  for(const [label,value] of stats){const c=e('article',undefined,'history-overview-card');c.append(e('span',label),e('strong',value));cards.append(c)}section.append(cards);
  if(r.candidates.length)section.append(table(['号次','候选人','政党','性别','现任','得票数','得票率','当选'],[...r.candidates].sort((a,b)=>(b.votes??-1)-(a.votes??-1)).map(c=>[c.number??'—',n(c.name),c.party==null?'待核':n(c.party)+(c.partyVerified?'':'（表列待核）')+(c.affiliation?'；党籍：'+n(c.affiliation):''),c.gender||'—',c.incumbent===true?'现任':'—',fmt(c.votes),pct(c.share),mark(c)])));
  else section.append(e('p','完整候选人票表待补。','data-help'));
  if(r.townVotes.length){const d=e('details');d.append(e('summary','分乡镇市候选人得票（'+r.townVotes.length+'地）'),table(['乡镇市',...r.candidates.map(c=>n(c.name)),'有效候选票合计'],r.townVotes.map(t=>[n(t.town),...r.candidates.map(c=>fmt(t.votes.find(v=>v.number===c.number)?.votes)),fmt(t.valid_votes)])),e('p','分乡镇得票率的分母为完整候选票合计；独立投票统计待核。','data-help'));section.append(d)}
  const links=e('p');for(const [i,url] of (r.sources||[]).entries()){if(typeof url!=='string'||!url.startsWith('https://'))continue;const a=e('a','来源 '+(i+1));a.href=url;a.target='_blank';a.rel='noopener noreferrer';links.append(a,'　')}section.append(links);results.append(section);
 }host.append(results);
 (async()=>{
  if(!scope.length)return;
  if(!scope.some(r=>r.county)){msg.textContent='跨县少数民族法定选区边界未核，不绘制县市分布或将席次分摊到各县。';return}
  if(typeof data==='undefined'||!data){if(typeof mapPromise!=='undefined')await mapPromise}
  if(typeof data==='undefined'||!data?.counties)throw Error('底图尚未载入');
  const ref=await root.HistoryPresidential.load(2008);
  if(!mapHost.isConnected)return;
  const geo=root.HistoryLocal.geometry({year:ctx.year,rows:[],contests:[]},data,ref,n,root.HistoryCore.mergePaths,root.HistoryPresidential.modernCounty,root.HistoryPresidential.baseTown),townMode=!!selected?.townVotes.length;
  const townKey=x=>root.HistoryPresidential.baseTown(n(x)),counties=new Map(scope.filter(r=>r.county).map(r=>[n(r.county),r])),fs=townMode?geo.towns.filter(f=>f.county===n(selected.county)):geo.counties;
  if(!fs.length)throw Error('地图范围尚未对应');
  if(townMode){const names=new Set(fs.map(f=>townKey(f.name)));if(selected.townVotes.some(t=>!names.has(townKey(t.town))))throw Error('当届乡镇范围未完全对应')}
  else if([...counties.keys()].some(c=>!fs.some(f=>n(f.name)===c)))throw Error('历史县市范围未完全对应');
  const x=Math.min(...fs.map(f=>f.box[0])),y=Math.min(...fs.map(f=>f.box[1])),x2=Math.max(...fs.map(f=>f.box[2])),y2=Math.max(...fs.map(f=>f.box[3])),pad=Math.max(x2-x,y2-y)*.06,g=svg('svg',{role:'group','aria-label':townMode?'已存乡镇最高票候选人':'补选场次所在县市（非选区边界）',viewBox:[x-pad,y-pad,x2-x+2*pad,y2-y+2*pad].join(' ')});g.style.cssText='width:100%;height:clamp(300px,55vh,540px);display:block';
  const colors=new Map();
  for(const f of fs){
   const r=townMode?selected:counties.get(n(f.name)),t=townMode?selected.townVotes.find(t=>townKey(t.town)===townKey(f.name)):null;
   const v=t?[...t.votes].sort((a,b)=>b.votes-a.votes):[],top=v.length&&(v.length===1||v[0].votes>v[1].votes)?selected.candidates.find(c=>c.number===v[0].number):null;
   const fill=townMode?(top?partyColor(top.party):'#e4e8e4'):r?'#bdd6c8':'#edf1ed',label=n(f.name)+(townMode?(t?' · '+(top?n(top.name)+' '+fmt(v[0].votes)+'票':'最高票并列'):' · 未对应票表'):r?' · '+name(r)+'（场次所在县市，非全县结果）':' · 当前范围无收录场次');
   const path=svg('path',{d:f.d,fill,stroke:'#546f62','stroke-width':'.8','vector-effect':'non-scaling-stroke','fill-rule':f.fillRule||'evenodd','aria-label':label,...(r&&!townMode?{role:'button',tabindex:0}:{})}),tip=svg('title');tip.textContent=label;path.append(tip);g.append(path);
   if(top)colors.set(n(top.name),fill);
   if(r&&!townMode){path.style.cursor='pointer';path.onclick=()=>change(()=>{ctx.id=r.id});path.onkeydown=ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();change(()=>{ctx.id=r.id})}}}
  }
  mapHost.append(g);msg.textContent=townMode?'分乡镇最高票候选人（不是乡镇当选人）；沿用合并前行政区归属重建。':'绿色仅标示场次所在县市，不代表整县选区或当选政党；点击县市查看场次。';
  ctx.archiveExport=root.HistoryArchiveMapExport.attach(g,{title,notes:[msg.textContent,'档案来源及核验状态按场次分别保留；空值不是零。'],legend:colors.size?[...colors].map(([label,color])=>({label,color})):[{label:'已收录场次所在县市',color:'#bdd6c8'}],rows:scope.flatMap(r=>r.candidates.map(c=>({...c,county:n(r.county)||'台湾省',district:n(r.district),name:n(c.name),party:n(c.party),listedParty:!!c.party&&!c.partyVerified})))});
  root.dispatchEvent(new Event('site-route-change'));
  if(colors.size){const legend=e('p');for(const [key,color] of colors){const l=e('span',key);l.style.cssText='display:inline-block;margin-right:1rem;border-left:5px solid '+color+';padding-left:.4rem';legend.append(l)}mapHost.append(legend)}
 })().catch(error=>{if(mapHost.isConnected)msg.textContent='地图暂不可用：'+error.message+'；结果表仍可查询。'});
}
api.draw=draw;
})(typeof globalThis!=='undefined'?globalThis:this);
