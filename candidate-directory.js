'use strict';
let candidateDatabase=window.ELECTION_2026_DATA||null,candidateDataPending=null;
let directoryInitialized=false;
let directoryPage=0;
const DIRECTORY_PAGE_SIZE=6;
const directoryOfficeName={mayor:'县市长',council:'议员',township:'乡镇市区长'};
const candidateById=new Map(),directoryDistrictById=new Map();
// The official roster is loaded once per page; index its fixed geography.
const directoryRegionIndex=new Map();
function indexCandidateDatabase(){
 candidateById.clear();directoryDistrictById.clear();directoryRegionIndex.clear();directoryOrderedCache=null;
 for(const c of candidateDatabase.candidates)candidateById.set(c.id,c);
 for(const d of candidateDatabase.districts){
  if(d.type==='council'&&!d.mapRegionId){const parts=d.id.split(':');d.mapRegionId=parts[1]+'-'+parts[2];d.mapLayer='council'}
  directoryDistrictById.set(d.id,d);
 }
 for(const d of candidateDatabase.districts){
 if(!directoryRegionIndex.has(d.type))directoryRegionIndex.set(d.type,new Map());
 const counties=directoryRegionIndex.get(d.type);
 if(!counties.has(d.county))counties.set(d.county,new Map());
 const regions=counties.get(d.county);
 if(!regions.has(d.mapRegionId))regions.set(d.mapRegionId,d);
 }
}
function directoryDistrictForRegion(type,f){return directoryRegionIndex.get(type)?.get(f.county)?.get(f.id)}
const directorySearchIndex=new WeakMap();
let directoryOrderedCache=null;
const dirText=(tag,text,className)=>{const n=document.createElement(tag);n.textContent=mainlandTerms(text);if(className)n.className=className;return n};
function candidateDirectoryStatus(database){const pending=database.ballotNumberAudit?.pendingAfter;return`${database.districts.length} 个选区 · ${database.candidates.length.toLocaleString('zh-CN')} 名候选人`+(pending?' · 号次待核 '+pending+' 人':'')}
function shortDirectoryName(d){return d.name!==d.county&&d.name.startsWith(d.county)?d.name.slice(d.county.length):d.name}
function candidateBallotNumber(c){const value=String(c.number??'').trim().replace(/[０-９]/g,ch=>String(ch.charCodeAt(0)-0xff10));const n=Number(value);return /^\d+$/.test(value)&&Number.isSafeInteger(n)&&n>0?n:Infinity}
function compareCandidateBallots(a,b){const x=candidateBallotNumber(a),y=candidateBallotNumber(b);return x===y?0:x-y}
function directoryCandidates(d){return d.candidateIds.map(id=>candidateById.get(id)).filter(Boolean).sort(compareCandidateBallots)}
function candidateDisplayName(c){
 const name=c.nameSimplified||c.name;
 if(c.id!=='council:10018:07:001'||c.nameOriginal!=='林夏陞'||c.county!=='新竹市'||c.districtId!=='council:10018:07'||c.type!=='council')return name;
 const district=candidateDatabase?.districts?.find(d=>d.id===c.districtId);
 if(district?.electorate!=='mountainIndigenous'||district.county!=='新竹市'||!district.candidateIds?.includes(c.id))return name;
 return window.CandidateNameNormalization?.scopedHsinchu2026Name({year:2026,office:'council',ballot:'mountain',countyCode:'10018'},c)??name;
}
function directoryIncumbencyLabel(c){return c.incumbent===true?'现任':c.incumbentStatus==='acting'?'代理':''}
function orderedDistricts(){
 if(!candidateDatabase)return [];
 if(!directoryOrderedCache){const rank=new Map(COUNTY_ORDER.map((name,i)=>[name,i]));directoryOrderedCache=[...candidateDatabase.districts].sort((a,b)=>(rank.get(a.county)??-1)-(rank.get(b.county)??-1))}
 return directoryOrderedCache.slice();
}
function directorySearchText(d){
 if(!directorySearchIndex.has(d))directorySearchIndex.set(d,normalizePlace(d.county+d.name+d.scope+directoryCandidates(d).map(c=>candidateDisplayName(c)+c.nameOriginal+c.party).join(' ')));
 return directorySearchIndex.get(d);
}
function candidateNumberPending(c){return !Number.isFinite(candidateBallotNumber(c))}
function directoryVisibleCandidates(d){return directoryCandidates(d)}
function directoryFilteredDistricts(){const office=$('directoryOffice').value,county=$('directoryCounty').value,id=$('directoryDistrict').value,q=normalizePlace($('directorySearch').value.trim());return orderedDistricts().filter(d=>d.type===office&&(!county||d.county===county)&&(!id||d.id===id)&&(!q||directorySearchText(d).includes(q)))}
function populateDirectoryDistricts(){const select=$('directoryDistrict'),old=select.value;select.replaceChildren(new Option('全部选区',''));for(const d of orderedDistricts().filter(d=>d.type===$('directoryOffice').value&&(!$('directoryCounty').value||d.county===$('directoryCounty').value)))select.add(new Option(d.name===d.county?d.county:(!$('directoryCounty').value?d.county+' · ':'')+shortDirectoryName(d),d.id));if([...select.options].some(o=>o.value===old))select.value=old;directoryPage=0;renderCandidateDirectory()}
function directoryStat(list,label,value){const n=dirText('span',label);n.append(dirText('b',String(value)));list.append(n)}
function candidatePartyCell(c){const td=document.createElement('td'),p=typeof predictionParty==='function'?predictionParty(c.party):partyMatch(c.party),row=dirText('span','','candidate-party'),logo=p?logoFor(p):'',logoSlot=dirText('span','','candidate-party-logo');logoSlot.setAttribute('aria-hidden','true');logoSlot.style.cssText='display:grid;width:20px;height:20px;flex:0 0 20px;place-items:center';if(logo){const img=document.createElement('img');img.src=logo;img.alt='';logoSlot.append(img)}const color=document.createElement('i');color.style.background=p?.color||'#94a18e';row.append(logoSlot,color,dirText('span',c.party,'candidate-party-name'));td.append(row);return td}
function renderDirectoryElectorate(){
 const data=window.ELECTORATE_2026,county=$('directoryCounty').value,office=$('directoryOffice').value;
 const profile=data?.areas[county],panel=$('directoryElectorate');
 panel.hidden=!profile?.[office];
 if(panel.hidden)return;
 const area=county||'全部地区',format=value=>value.toLocaleString('zh-CN');
 const [total]=profile[office];
 $('directoryElectorateSummary').textContent=mainlandTerms(`${area} · ${directoryOfficeName[office]}选举人数 ${format(total)}`);
 const body=$('directoryElectorateBody');
 const source=dirText('a','中选会确定统计表');
 source.href=data.notice;source.target='_blank';source.rel='noopener noreferrer';
 body.replaceChildren(source);
 if(office!=='mayor')return;
 const table=document.createElement('table'),caption=dirText('caption','县市长选举人数（按年龄）');
 const head=table.createTHead().insertRow();
 for(const label of ['年龄','合计'])head.append(dirText('th',label));
 const rows=table.createTBody();
 for(const [index,band] of data.ageBands.entries()){
  const row=rows.insertRow();
  row.append(dirText('th',band));
  row.append(dirText('td',format(profile.mayorAge[index][0])));
 }
 table.prepend(caption);
 body.append(table);
}
function renderCandidateDirectory(){if(!candidateDatabase)return;renderDirectoryElectorate();const ds=directoryFilteredDistricts(),total=Math.ceil(ds.length/DIRECTORY_PAGE_SIZE);directoryPage=Math.min(directoryPage,Math.max(0,total-1));const root=$('directoryResults');root.replaceChildren();$('directoryCount').textContent=`${ds.length} 个选区 · ${ds.reduce((n,d)=>n+directoryVisibleCandidates(d).length,0).toLocaleString('zh-CN')} 名候选人`;$('directoryPage').textContent=total?`${directoryPage+1} / ${total}`:'0 / 0';$('directoryPrev').disabled=directoryPage===0;$('directoryNext').disabled=directoryPage+1>=total;if(!ds.length){root.append(dirText('p','没有匹配的选区或候选人，请调整筛选条件。','directory-empty'));return}for(const d of ds.slice(directoryPage*DIRECTORY_PAGE_SIZE,(directoryPage+1)*DIRECTORY_PAGE_SIZE)){const card=document.createElement('article');card.className='district-card';card.dataset.district=d.id;const header=dirText('div','','district-card-header'),h=dirText('h3',d.county+(d.name===d.county?'':' · '+shortDirectoryName(d)));h.append(dirText('span',directoryOfficeName[d.type]+(d.electorate==='regional'?'':' · 少数民族'),'district-kind'));header.append(h);const stats=dirText('div','','district-stats');directoryStat(stats,'应选席次',d.seats??'待补');directoryStat(stats,'妇保席次',d.womenReservedLabel??d.womenReserved??'待补');directoryStat(stats,'候选人数',directoryVisibleCandidates(d).length);header.append(stats,dirText('p','范围：'+d.scope,'district-scope'));if(d.womenReservedNote)header.append(dirText('p',d.womenReservedNote,'district-source'));card.append(header);const wrap=dirText('div','','district-table-wrap'),table=dirText('table','','candidate-table'),thead=document.createElement('thead'),tr=document.createElement('tr');for(const title of ['号次','姓名','性别','政党','是否现任'])tr.append(dirText('th',title));thead.append(tr);table.append(thead);const tbody=document.createElement('tbody');for(const c of directoryVisibleCandidates(d)){const row=document.createElement('tr');row.dataset.candidate=c.id;const pending=candidateNumberPending(c);const num=dirText('td',pending?'待补':String(c.number),pending?'pending-number':'');if(c.numberSource)num.title=(c.numberVerification==='single-candidate-rule'?'单人选区，按规则确定1号。':c.numberVerification==='unique-remaining-number-inference'?'同选区唯一余号推算（非直接核实）。':'')+(c.numberEvidence||'')+'\n号次依据：'+c.numberSource;if(pending)num.title=candidateDatabase.ballotNumberAudit?.unresolved.find(x=>x.candidateId===c.id)?.reason||'尚未核实2026年号次';row.append(num);const name=dirText('td',candidateDisplayName(c));name.title='原文姓名：'+(c.officialName||c.nameOriginal||c.name);row.append(name,dirText('td',c.gender||'待补'),candidatePartyCell(c));const inc=document.createElement('td'),role=directoryIncumbencyLabel(c);if(role)inc.append(dirText('span',role,'incumbent-tag'));if(c.incumbencySource)inc.title='任职来源：'+c.incumbencySource;row.append(inc);tbody.append(row)}table.append(tbody);wrap.append(table);card.append(wrap);const footer=dirText('div','','district-card-footer');footer.append(dirText('span',d.mapRegionId?'选区资料与地图对应':'按选民身份划分'));const forecast=dirText('button','预测本区 →','predict-district-button');forecast.type='button';forecast.onclick=()=>openPredictionDistrict(d);footer.append(forecast);if(d.mapRegionId){const locate=dirText('button','定位到地图 ↗');locate.type='button';locate.onclick=()=>locateDirectoryDistrict(d);footer.append(locate)}card.append(footer);root.append(card)}}
function locateDirectoryDistrict(d){state.level={mayor:'counties',council:'council',township:'towns'}[d.type];if(d.type==='council')state.electorate.council=d.electorate==='plainsIndigenous'?'plains':d.electorate==='mountainIndigenous'?'mountain':'regional';state.county=d.county;state.villageTown='';if(state.fillMode==='prediction')state.predictionOffice=d.type;syncInputs();render();persist();$('canvas').scrollIntoView({behavior:'smooth',block:'center'});const region=$('regions').querySelector(`[data-region="${d.mapRegionId}"]`);region?.focus({preventScroll:true})}
function rosterForRegion(f){const type=state.level==='counties'?'mayor':state.level==='council'?'council':state.level==='towns'?'township':null;return type?directoryDistrictForRegion(type,f):null}
function syncCandidateRosterButton(f){const d=rosterForRegion(f);$('loadCandidateRoster').hidden=!d;$('loadCandidateRoster').dataset.district=d?.id||''}
function loadCandidateRoster(){const d=directoryDistrictById.get($('loadCandidateRoster').dataset.district);if(!d)return;const additions=[];for(const c of directoryCandidates(d)){const name=candidateDisplayName(c);if(voteDraft.some(r=>normalizePlace(r.name)===normalizePlace(name)))continue;let p=state.palette.find(p=>partyMatch(p.name)?.id===partyMatch(c.party)?.id&&partyMatch(c.party)||p.name===c.party);if(!p){const preset=partyMatch(c.party);if(state.palette.length>=64){toast('颜色类别已达上限，请先合并不使用的类别');return}p={id:preset?.id||'roster-'+state.palette.length+'-'+Date.now().toString(36),name:c.party,color:preset?.color||'#738772'};if(state.palette.some(x=>x.id===p.id))p.id+='-roster';additions.push(p)}if(additions.length){pushHistory();state.palette.push(...additions.splice(0));persist()}if(voteDraft.length===1&&!voteDraft[0].name&&!voteDraft[0].votes&&!voteDraft[0].share)voteDraft=[];voteDraft.push({name,partyId:p.id,votes:'',share:''})}renderPalette();renderLegend();renderVoteRows();previewVoteDraft();toast('已载入名单，票数与得票率留空供填写')}
function downloadDirectoryCSV(){const rows=[['选举类别','县市','选区','范围','应选席次','妇保席次','妇保说明','候选人数','号次','姓名','原文姓名','性别','政党','是否现任','号次来源','资料日期']];for(const d of directoryFilteredDistricts())for(const c of directoryVisibleCandidates(d))rows.push([directoryOfficeName[d.type],d.county,d.name,d.scope,d.seats,d.womenReservedLabel,d.womenReservedNote,directoryCandidates(d).length,c.number,candidateDisplayName(c),c.officialName||c.nameOriginal,c.gender,c.party,directoryIncumbencyLabel(c),c.numberSource||'',candidateDatabase.asOf]);download(new Blob(['\uFEFF'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),'2026选区与候选人_'+($('directoryCounty').value||'全台')+'.csv')}
function renderDirectorySources(){const root=$('directorySources');root.replaceChildren();const audit=candidateDatabase.finalRosterAudit;if(audit?.counts){const counts=Object.values(audit.counts),total=counts.reduce((n,c)=>n+c.total,0),final=counts.reduce((n,c)=>n+c.finalRoster,0),numbered=counts.reduce((n,c)=>n+c.officialNumber,0);root.append(dirText('p',`官方核验层级：${total}名候选人中，${final}名已核对正式名单或公报，${numbered}名号次有直接官方证据。`));if(audit.secondaryCrosscheck)root.append(dirText('p',`曾对照第三方名单${audit.secondaryCrosscheck.total}条登记记录。正式候选人按选委会公告核对。`));}else root.append(dirText('p','号次已填写不等于全部取得官方凭据。'));root.append(dirText('p',`资料核对日期：${candidateDatabase.asOf}。以“2026登記參選人.xlsx”和六份选委会登记汇总表为底表，统一列示候选人数，未列正式名单者已从参选名单剔除，资格更新依据保留于下方来源记录。号次逐人匹配 2026 年页面，部分来自参考站；悬停号次可查看来源，未确认者统一为“待补”。`));const incumbency=candidateDatabase.incumbencyAudit;if(incumbency){const verified=Object.values(incumbency.counts).reduce((sum,n)=>sum+n,0);const para=dirText('p',`截至 ${incumbency.checkedAt}，在同一地区、同类职务的公开任职名录中确认 ${verified} 名现任候选人，代理职务另有标记。`);const link=dirText('a','内政部地方公职人员资料 ↗');link.href=incumbency.directorySource;link.target='_blank';link.rel='noopener';para.append(link);root.append(para)}root.append(dirText('p','姓名保留原文可在悬停时查看，简体显示保护人名中的“乾”等字形。少数民族议员及立法机构民代可按平地、山地身份切换地图；同一身份的全台立法机构民代选区在不同县市视图共用同一选区数据。'));if(candidateDatabase.qualificationCoverage?.length){const coverage=document.createElement('details');coverage.append(dirText('summary','各县市资格核查进度'));const list=document.createElement('ul');for(const row of candidateDatabase.qualificationCoverage)list.append(dirText('li',row.county+'：'+row.mayorCouncilStatus+'；乡镇市区长：'+row.townshipStatus));coverage.append(list);root.append(coverage)}const pending=candidateDatabase.qualificationCoverage?.filter(x=>x.unidentifiedIneligibleCount);for(const q of pending||[])root.append(dirText('p',q.county+'资格核查记录：另有'+q.unidentifiedIneligibleCount+'名乡镇市长登记者不符资格，但公开资料尚不足以可靠确认姓名，未猜测删除。'));const ul=document.createElement('ul');for(const source of candidateDatabase.publicSources||[]){const li=document.createElement('li'),a=dirText('a',source.title);a.href=source.url;a.target='_blank';a.rel='noopener';li.append(a);ul.append(li)}root.append(ul);if(candidateDatabase.excluded?.length){const details=document.createElement('details');details.append(dirText('summary',`已排除记录（${candidateDatabase.excluded.length} 名）`));const list=document.createElement('ul');for(const e of candidateDatabase.excluded){const li=dirText('li',`${e.county} · ${e.name}：${e.status||'资格不符'}`);if(e.url){const a=dirText('a',' 查看依据');a.href=e.url;a.target='_blank';a.rel='noopener';li.append(a)}list.append(li)}details.append(list);root.append(details)}root.append(dirText('p','尚未投票，不预填得票数或得票率。目录为资料查询，填色方案与自行录入的投票数据继续独立保存在当前浏览器。'))}
$('openElectionDirectory').onclick=()=>{if(state.county){$('directoryCounty').value=state.county;populateDirectoryDistricts()}$('electionDirectory').scrollIntoView({behavior:'smooth',block:'start'})};
function initializeCandidateDirectory(){
 if(!candidateDatabase||directoryInitialized)return;
 indexCandidateDatabase();directoryInitialized=true;
 for(const county of COUNTY_ORDER)$('directoryCounty').add(new Option(county,county));$('directoryStatus').textContent=candidateDirectoryStatus(candidateDatabase);for(const id of ['directoryOffice','directoryCounty'])$(id).onchange=populateDirectoryDistricts;for(const id of ['directoryDistrict','directorySearch'])$(id)[id==='directorySearch'?'oninput':'onchange']=()=>{directoryPage=0;renderCandidateDirectory()};$('directoryPrev').onclick=()=>{directoryPage--;renderCandidateDirectory();$('electionDirectory').scrollIntoView({behavior:'smooth'})};$('directoryNext').onclick=()=>{directoryPage++;renderCandidateDirectory();$('electionDirectory').scrollIntoView({behavior:'smooth'})};$('downloadCandidateData').onclick=downloadDirectoryCSV;$('loadCandidateRoster').onclick=loadCandidateRoster;populateDirectoryDistricts();renderDirectorySources();

// Keep source evidence in the collapsed directory notes; no obsolete filter or download controls.
if(candidateDatabase?.ballotNumberAudit){
 const audit=candidateDatabase.ballotNumberAudit;
 const details=document.createElement('details');
 details.append(dirText('summary','本轮号次补齐与资料来源'));
 details.append(dirText('p',`原待补 ${audit.pendingBefore} 名；本轮补充 ${audit.added} 名；目前待补 ${audit.pendingAfter} 名。本轮部分号次依据第三方候选人清单而非官方抽签表，相关来源已逐人标注，候选人号次可悬停核对。此前官方号次及推算标记均保留。`));
 for(const group of audit.groups)details.append(dirText('p',group.county+' · '+directoryOfficeName[group.type]+'：'+group.count+' 名本轮补录'));
 $('directorySources').prepend(details);
}

if(candidateDatabase?.ballotNumberAudit?.nameDiscrepancies){const details=document.createElement('details');details.append(dirText('summary','两处姓名用字差异及号次处理'));for(const row of candidateDatabase.ballotNumberAudit.nameDiscrepancies)details.append(dirText('p',row.county+' · '+row.district+'：登记“'+row.registrationName+'”，抽签表“'+row.drawName+'”（'+row.drawNumber+'号）。'+row.status));$('directorySources').prepend(details)}

if(candidateDatabase?.ballotNumberAudit?.sourceConflicts?.length){const details=document.createElement('details');details.append(dirText('summary','维基与官方号次不一致的6名候选人'));for(const row of candidateDatabase.ballotNumberAudit.sourceConflicts)details.append(dirText('p',row.county+' · '+row.district+' · '+row.name+'：维基'+row.wiki+'号，官方'+row.officialNumber+'号；采用官方号次。'));$('directorySources').prepend(details)}

}
function ensureCandidateDatabase(){
 if(candidateDatabase&&directoryInitialized)return Promise.resolve(candidateDatabase);
 if(!candidateDataPending){
  candidateDataPending=(async()=>{
   if(!window.ELECTION_2026_DATA)await new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src=document.getElementById('candidateDataAsset')?.dataset.src||'assets/election-2026.js';
    script.async=true;script.onload=resolve;script.onerror=()=>{script.remove();reject(Error('2026候选人资料未能载入，请重试'))};document.head.append(script);
   });
   const value=window.ELECTION_2026_DATA;
   if(!value||!Array.isArray(value.districts)||!Array.isArray(value.candidates)||!value.districts.length||!value.candidates.length)throw Error('2026候选人资料不完整');
   candidateDatabase=value;initializeCandidateDirectory();
   if(typeof ensurePredictionParties==='function')ensurePredictionParties();
   return candidateDatabase;
  })().catch(error=>{candidateDataPending=null;throw error});
 }
 return candidateDataPending;
}
if(candidateDatabase)initializeCandidateDirectory();
else $('directoryStatus').textContent='打开候选人查询时载入资料。';
