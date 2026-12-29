/* Independent read-only analysis. Unknown is not zero. */
(function(root){
'use strict';
const Core=typeof module!=='undefined'&&module.exports?require('./history-core.js'):root.HistoryCore;
const valid=v=>Number.isSafeInteger(v)&&v>=0;
const norm=v=>String(v??'').trim().replaceAll('臺','台').replaceAll('縣','县').replaceAll('黨','党').replaceAll('無','无').replaceAll('連','连');
const party=v=>Core.partyIdentity(Core.historicalParty(v,norm));
const offices={president:'台湾地区领导人',legislative:'立法机构民代',mayor:'县市长',council:'县市议员',township:'乡镇市区长'};
function group(items,key){const m=new Map();for(const x of items){const k=key(x);if(!m.has(k))m.set(k,[]);m.get(k).push(x)}return m}
function select(s,o,ballot='all',county='',n=norm){
 const ids=new Set(s.elections.filter(e=>e.office===o).map(e=>e.election_id)),members=group(s.candidacies,r=>r.contest_id);
 return s.contests.filter(c=>ids.has(c.election_id)&&(!county||n(c.county_name)===n(county))&&(ballot==='all'||(c.electorate||'regional')===ballot)).map(c=>({contest:c,rows:members.get(c.contest_id)||[]}));
}
const completeParty=r=>party(r.party_name)!=='政党资料缺失';
function model(s,o,ballot='all',county='',n=norm,includeCounts=false){
 const blocks=select(s,o,ballot,county,n),p=new Map(),partial=s.elections.some(e=>e.office===o&&e.coverage==='partial')||o==='council'&&s.year===1994&&(!county||n(county)==='金门县');
 const vOK=!partial&&blocks.length>0&&blocks.every(({contest:c,rows})=>rows.length&&rows.every(r=>valid(r.votes)&&completeParty(r))&&(valid(c.valid_votes)&&rows.reduce((a,r)=>a+r.votes,0)===c.valid_votes));
 const sOK=!partial&&o!=='president'&&blocks.length>0&&blocks.every(({contest:c,rows})=>valid(c.seats)&&rows.length&&rows.every(r=>typeof r.elected_official==='boolean'&&completeParty(r))&&rows.filter(r=>r.elected_official).length===c.seats);
 const votes=vOK?blocks.reduce((a,b)=>a+b.rows.reduce((n,r)=>n+r.votes,0),0):null,seats=sOK?blocks.reduce((a,b)=>a+b.contest.seats,0):null;
 for(const {rows} of blocks)for(const r of rows){const name=party(n(r.party_name));if(!p.has(name))p.set(name,{party:name,votes:vOK?0:null,seats:sOK?0:null,...(includeCounts?{candidates:vOK&&o!=='president'?0:null}:{})});const x=p.get(name);if(vOK)x.votes+=r.votes;if(Number.isInteger(x.candidates))x.candidates++;if(sOK&&r.elected_official)x.seats++}
 return {votes,seats,parties:[...p.values()].map(x=>({...x,voteShare:votes>0?x.votes/votes*100:null,seatShare:seats>0?x.seats/seats*100:null})).sort((a,b)=>(b.seats??0)-(a.seats??0)||(b.votes??0)-(a.votes??0)),reason:partial?'当届档案存在已知缺口，不能计算完整总体比例。':!blocks.length?'当前范围无可核实选区。':!vOK||!sOK?'部分指标不适用或未核实，保留空值。':''};
}
function listModel(m,expectedNominationCount=null){
 if(!m?.matchesOfficial||!valid(m.total)||!m.total||!valid(m.totalAssigned)||!m.totalAssigned)return {votes:null,seats:null,parties:[],reason:'不分区席次未通过官方核对。'};
 const rosterComplete=Number.isInteger(expectedNominationCount)&&m.parties.reduce((n,p)=>n+(p.winners||[]).length+(m.old?(p.overseasNominees||[]).length:0),0)===expectedNominationCount;
 const grouped=new Map();for(const p of m.parties){const key=party(p.party),r=grouped.get(key)||{party:key,votes:0,seats:0,...(Number.isInteger(expectedNominationCount)?{candidates:rosterComplete?0:null}:{})};r.votes+=p.votes;r.seats+=p.seats;if(rosterComplete)r.candidates+=(p.winners||[]).filter(x=>!x.disqualified).length+(m.old?(p.overseasNominees||[]).length:0);grouped.set(key,r)}
 return {votes:m.total,seats:m.totalAssigned,parties:[...grouped.values()].map(p=>({...p,voteShare:p.votes/m.total*100,seatShare:p.seats/m.totalAssigned*100})),reason:m.old?'旧制席次计算票，并非独立政党票。':''}
}
function combine(ms){if(!ms.length||ms.some(m=>!valid(m.seats)))return {votes:null,seats:null,parties:[],reason:'至少一个票种的正式席次不完整。'};const seats=ms.reduce((a,m)=>a+m.seats,0),p=new Map();for(const m of ms)for(const x of m.parties)p.set(x.party,(p.get(x.party)||0)+x.seats);return{votes:null,seats,parties:[...p].map(([party,s])=>({party,votes:null,seats:s,voteShare:null,seatShare:seats?s/seats*100:null})).sort((a,b)=>b.seats-a.seats),reason:'全部票种只汇总正式席次；不同票种得票率不能合并。'}}
function margin(rows,official=null,expected=null){if(rows.length<2||rows.some(r=>!valid(r.votes))||expected!==null&&expected!==rows.length)return null;const total=rows.reduce((a,r)=>a+r.votes,0);if(!total||valid(official)&&total!==official)return null;const [a,b]=[...rows].sort((x,y)=>y.votes-x.votes);return {name:a.candidate_name||a.name,runner:b.candidate_name||b.name,party:party(a.party_name||a.party),runnerParty:party(b.party_name||b.party),margin:(a.votes-b.votes)/total*100,firstVotes:a.votes,secondVotes:b.votes,firstShare:a.votes/total*100,secondShare:b.votes/total*100,tied:a.votes===b.votes}}
function margins(s,o,n=norm){const out=new Map();
 if(o==='president'){const expected=new Set(select(s,o).flatMap(x=>x.rows).map(r=>String(r.ballot_number??r.candidate_name))).size;if(expected<2)return out;for(const [county,rs] of group((s.rows||[]).filter(r=>r.type===o&&r.level==='county'&&r.county),r=>n(r.county))){if(new Set(rs.map(r=>String(r.number??r.name))).size!==expected)continue;const m=margin(rs,null,expected);if(m)out.set(county,{...m,county,label:county})}}
 else if(['mayor','township','legislative'].includes(o))for(const {contest:c,rows} of select(s,o,o==='legislative'?'regional':'all')){if(c.seats!==1||!valid(c.valid_votes))continue;const m=margin(rows,c.valid_votes);if(!m)continue;const county=n(c.county_name),district=n(c.district_name),key=o==='mayor'?county:county+'|'+district;if(out.has(key))out.set(key,null);else out.set(key,{...m,county,district,label:o==='mayor'?county:county+' '+district})}
 return out}
// Geographic certainty is independent of the verified candidate table.
function marginMapStatus({snapshot,office,feature,record,uncontested=false,visible=true,normalize=norm}={}){
 if(Core.historicalBoundaryStatus(feature||{})==='unresolved')return 'unresolved';
 if(record)return !visible?'filtered':record.tied?'tie':'result';
 if(uncontested)return 'uncontested';
 if(office==='township'&&feature&&Core.townshipScopeStatus({snapshot,county:feature.county||feature.name,town:feature.name,normalize})==='not-held')return 'no-election';
 return 'missing';
}
function marginDistrictKeys(snapshot,normalize=norm){const keys=new Map();for(const {contest:c} of select(snapshot,'legislative','regional','',normalize)){const number=Core.districtNumber(c.district_name),county=normalize(c.county_name);if(!number)continue;const k=county+'|'+number;keys.set(k,keys.has(k)?null:county+'|'+normalize(c.district_name));}return keys;}
function selectVillageDatasets(manifest,office,year,nature='regular'){
 const datasets=Array.isArray(manifest?.datasets)?manifest.datasets:[];
 return datasets.filter(d=>d.office===office&&Number(d.year)===Number(year)&&(d.nature||'regular')===nature);
}
function candidateRecords(s,o){return select(s,o).flatMap(({contest:c,rows})=>rows.map(r=>({year:Number(String(c.election_date||'').slice(0,4))||s.year,date:c.election_date||null,office:o,routeYear:s.year,contestId:c.contest_id,ballot:c.electorate||'regional',county:c.county_name,district:c.district_name,name:r.candidate_name,party:r.party_name,number:r.ballot_number,votes:valid(r.votes)?r.votes:null,share:valid(r.votes)&&valid(c.valid_votes)&&c.valid_votes>0?r.votes/c.valid_votes*100:null,elected:typeof r.elected_official==='boolean'?r.elected_official:null,incumbent:typeof r.incumbent_at_election==='boolean'?r.incumbent_at_election:null,evidence:r.incumbent_evidence||r.incumbent_source||null,evidenceMethod:r.incumbent_source_method||null})))}
function matching(s,o,name,n=norm,partial=false){const q=n(name);if(!q)return [];return candidateRecords(s,o).filter(r=>partial?n(r.name).includes(q):n(r.name)===q)}
// List nominees are persons, not party-vote rows. Personal votes are not applicable.
function listCandidateRecords(m,expectedNominationCount=null){
 if(!m||!Array.isArray(m.parties))return [];
 const out=[],rosterComplete=Number.isInteger(expectedNominationCount)&&m.parties.reduce((n,p)=>n+(p.winners||[]).length+(m.old?(p.overseasNominees||[]).length:0),0)===expectedNominationCount;
 for(const p of m.parties){
  const partyStats={national:true,partyVotes:valid(p.votes)?p.votes:null,partyShare:valid(p.votes)&&valid(m.total)&&m.total>0?p.votes/m.total*100:null,partySeats:m.matchesOfficial&&valid(p.seats)?p.seats:null,partyNominations:rosterComplete?(p.winners||[]).filter(x=>!x.disqualified).length+(m.old?(p.overseasNominees||[]).length:0):null,partyVoteBasis:m.old?'allocation':'party'};
  const add=(name,rank,elected,incumbent,district)=>{if(!name)return;out.push({year:m.year,routeYear:m.year,office:'legislative',ballot:'party',listCandidate:true,...partyStats,county:'',district,name,party:p.party,number:Number.isInteger(rank)?rank:null,votes:null,share:null,elected:m.matchesOfficial&&typeof elected==='boolean'?elected:null,incumbent:typeof incumbent==='boolean'?incumbent:null,evidence:null,evidenceMethod:null})};
  for(const r of p.winners||[])if(!r.disqualified)add(r.name,r.rank,r.elected,r.incumbent,'不分区民代');
  if(m.old){const nominees=p.overseasNominees||[],winners=new Set(p.overseasWinners||[]);for(const name of new Set([...nominees,...winners]))add(name,null,winners.has(name),p.overseasIncumbent?.[name],'侨选民代')}
 }
 return out;
}
// A timeline groups written names only; no inferred personal identity.
function timelineRecords(rows,n=norm){const groups=new Map();for(const r of rows){if(r.ballot==='party'&&!r.listCandidate||!n(r.name))continue;const k=n(r.name);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)}return [...groups].map(([name,records])=>({name,records:[...records].sort((a,b)=>a.year-b.year||String(a.date||'').localeCompare(String(b.date||''))||Object.keys(offices).indexOf(a.office)-Object.keys(offices).indexOf(b.office)||String(a.county).localeCompare(String(b.county))||String(a.district).localeCompare(String(b.district)))}))}
function evolutionLeader(entry,metric){
 if(!entry?.complete||!['seats','votes'].includes(metric)||metric==='seats'&&!valid(entry.seats))return [];
 const ps=Object.entries(entry.parties||{});if(!ps.length||ps.some(([p,v])=>!p||/缺失|待核|未知/.test(p)||!valid(v[metric])))return [];
 const max=Math.max(...ps.map(([,v])=>v[metric]));return max>0?ps.filter(([,v])=>v[metric]===max).map(([p])=>party(p)).filter((p,i,a)=>a.indexOf(p)===i).sort((a,b)=>a.localeCompare(b,'zh-CN')):[];
}
function evolutionMapStatus({snapshot,office,feature,entry,metric,normalize=norm}={}){
 const scope=Core.historicalMapScopeStatus({snapshot,office,feature,recorded:!!entry?.complete,normalize});
 const leaders=evolutionLeader(entry,metric);
 if(scope)return {status:scope,leaders:[],verifiedLeaders:leaders};
 if(leaders.length)return {status:leaders.length>1?'tie':'result',leaders,verifiedLeaders:leaders};
 return {status:entry?.complete&&metric==='seats'&&entry.seats===null?'seats-pending':'missing',leaders:[],verifiedLeaders:[]};
}
function marginBand(v){return !Number.isFinite(v)?-1:v<2?0:v<5?1:v<10?2:v<20?3:4}
function dots(seats){if(!valid(seats)||seats<1)return [];const rings=Math.min(10,Math.max(1,Math.ceil(Math.sqrt(seats/6)))),weights=Array.from({length:rings},(_,i)=>i+2),sum=weights.reduce((a,b)=>a+b,0),counts=weights.map(w=>Math.floor(seats*w/sum));let left=seats-counts.reduce((a,b)=>a+b,0);for(let i=rings-1;left>0;i=(i+rings-1)%rings){counts[i]++;left--}const points=[];counts.forEach((n,i)=>{const r=62+i*112/Math.max(1,rings-1);for(let j=0;j<n;j++){const a=Math.PI-(j+.5)/n*Math.PI;points.push({a,x:200+Math.cos(a)*r,y:191-Math.sin(a)*r,r:Math.min(8,Math.max(1.6,Math.min(51/rings,r*Math.PI/n*.39)))})}});return points.sort((a,b)=>b.a-a.a||a.x-b.x)}

// Cross-cycle comparison uses the selected modern county footprint only when
// the historical county correspondence is known. No village/ward inference.
const overviewCounties=Object.freeze(['台北市','新北市','桃园市','台中市','台南市','高雄市','新竹县','苗栗县','彰化县','南投县','云林县','嘉义县','屏东县','宜兰县','花莲县','台东县','澎湖县','基隆市','新竹市','嘉义市','金门','马祖']);
function overviewCountyKey(value){const name=norm(value).replaceAll('門','门').replaceAll('馬','马');return name==='金门县'?'金门':name==='连江县'||name==='连江'?'马祖':name}
function overviewHistoricalCounties(county,year,eventDate=''){
 county=overviewCountyKey(county);
 const old={'新北市':['台北县'],'桃园市':['桃园县'],'台中市':['台中市','台中县'],'台南市':['台南市','台南县'],'高雄市':['高雄市','高雄县']};
 if(county==='桃园市'&&(Number(year)<2014||eventDate&&eventDate<'2014-12-25'))return old[county];
 return (Number(year)<2010||eventDate&&eventDate<'2010-12-25')&&old[county]?[...old[county]]:[county];
}
// Compact only a known legal county universe; retain detailed names in exports.
function overviewScopeLabel(included,universe){
 const chosen=[...new Set(included||[])],all=[...new Set(universe||[])];
 if(!chosen.length||!all.length||chosen.some(x=>!all.includes(x)))return chosen.join('、');
 const omitted=all.filter(x=>!chosen.includes(x));
 return omitted.length===0?'所有县市':chosen.length>omitted.length?'除'+omitted.join('、')+'外所有县市':chosen.join('、');
}
function overviewStrictSum(values){return values.length&&values.every(valid)?values.reduce((a,b)=>a+b,0):null}
function overviewRate(a,b){return valid(a)&&valid(b)&&b>0&&a<=b?a/b*100:null}
const overviewRepresentativeOffice=office=>['legislative','council','provincial-council','national-assembly'].includes(office);
function overviewBallotLabel(office,ballot,year){
 if(office==='township')return ballot==='mountain'?'山地原住民区长':ballot==='plains'?'乡镇市长（平地类别）':'乡镇市长';
 if(!overviewRepresentativeOffice(office))return '';
 if(office==='national-assembly')return ballot==='party'?'名单票':ballot==='regional'?'区域代表':({'plains':'平地少数民族代表','mountain':'山地少数民族代表'}[ballot]||'');
 if(office==='legislative'&&ballot==='party'&&Number(year)<2008)return '旧制席次计算票';
 return ({regional:'区域',party:'不分区政党票',plains:'平地少数民族',mountain:'山地少数民族',indigenous:'少数民族（合设）',minority:'少数民族',all:'全部票种',unknown:'票种待核'})[ballot]||ballot||'';
}
function overviewBallotColor(office,ballot){
 if(!overviewRepresentativeOffice(office)&&office!=='township')return '#497e76';
 return ({regional:'#3569a8',party:'#8656ab',plains:'#18816f',mountain:'#b46c29',indigenous:'#65758e',minority:'#65758e'})[ballot]||'#497e76';
}
function overviewElectionRate(m){
 return m?.hidePeopleMetrics||m?.peopleComparison===false||m?.partial?.candidateCount||m?.partial?.electedCount||m?.seatCoverage?.complete===false?null:overviewRate(m?.electedCount,m?.candidateCount);
}
// Never turn missing values or an absent party into zero; keep incompatible ballot regimes separate.
function overviewPartyTrendGroups(rows,parties,office){
 const key=r=>JSON.stringify(r.slice(0,8)),byMeta=new Map();
 const percent=v=>v!==null&&v!==undefined&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=100?Number(v):null;
 for(const p of parties){const k=key(p);if(!byMeta.has(k))byMeta.set(k,[]);byMeta.get(k).push(p)}
 const groups=new Map();
 for(const r of rows){
  const year=Number(String(r[0]).match(/\d{4}/g)?.at(-1)),dates=String(r[6]||'').split('；').filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d));
  const actualYears=[...new Set(dates.map(d=>d.slice(0,4)))];
  if(!Number.isFinite(year))continue;
  const ballot=r[3]||'',regime=office==='legislative'&&ballot==='party'&&year<2008?'old-list':'';
  const groupKey=ballot+'|'+regime,group=groups.get(groupKey)||{key:groupKey,ballot,label:overviewBallotLabel(office,ballot,year),rows:[]};
  const vote=Object.create(null),seat=Object.create(null);
  for(const p of byMeta.get(key(r))||[]){if(!p[8])continue;vote[p[8]]=percent(p[10]);seat[p[8]]=percent(p[13])}
  group.rows.push({year,label:actualYears.length===1?actualYears[0]:String(r[0]),dates,vote,seat,complete:Object.values(vote).some(Number.isFinite)||Object.values(seat).some(Number.isFinite)});
  groups.set(groupKey,group);
 }
 return [...groups.values()].filter(g=>g.rows.some(r=>r.complete)).map(g=>({...g,rows:g.rows.sort((a,b)=>a.year-b.year)}));
}
function overviewCombineMetrics(parts){
 const sum=k=>overviewStrictSum(parts.map(p=>p[k]));
 const registeredVoters=sum('registeredVoters'),ballotsCast=sum('ballotsCast'),validVotes=sum('validVotes'),invalidVotes=sum('invalidVotes');
 return {registeredVoters,ballotsCast,validVotes,invalidVotes,
 turnout:parts.every(p=>Number.isFinite(p.turnout))&&parts.length?overviewRate(ballotsCast,registeredVoters):null,
 validRate:parts.every(p=>Number.isFinite(p.validRate))&&valid(invalidVotes)&&valid(validVotes)&&valid(ballotsCast)&&validVotes+invalidVotes===ballotsCast?overviewRate(validVotes,ballotsCast):null,
 candidateCount:sum('candidateCount'),electedCount:sum('electedCount')};
}


// Minimal standards-based XLSX writer, offline and without third-party CDN.
// Inline strings are never formulas; nulls remain empty, and rates are numeric.
const overviewSheetNames=Object.freeze(['选举概况','地区明细','候选人结果','政党统计']);
// Reuse the exact CSV scope, including quoting, line breaks and leading zeros.
function resultWorkbook(csv){
 const rows=[];let row=[],cell='',quoted=false;
 const source=csv.replace(/^\uFEFF/,'');
 for(let i=0;i<source.length;i++){
  const ch=source[i];
  if(ch==='"'){
   if(quoted&&source[i+1]==='"'){cell+='"';i++}else quoted=!quoted;
  }else if(!quoted&&(ch===','||ch==='\n'||ch==='\r')){
   row.push(cell);cell='';
   if(ch!==','){rows.push(row);row=[];if(ch==='\r'&&source[i+1]==='\n')i++}
  }else cell+=ch;
 }
 if(quoted)throw Error('导出内容引号不完整');
 if(cell||row.length)rows.push([...row,cell]);
 const head=rows.shift();
 if(!head||rows.some(r=>r.length>head.length))throw Error('表格列数不一致');
 for(const r of rows)r.forEach((v,i)=>{if(/^(得票数|有效票|无效票|选举人数|投票人数|数值)$/.test(head[i])&&/^(0|[1-9]\d*)(\.\d+)?$/.test(v))r[i]=Number(v)});
 return overviewWorkbook({'选举数据':{head,rows}},['选举数据']);
}
function overviewWorkbook(sheets,names=overviewSheetNames){
 const encoder=new TextEncoder(),xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const main='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships';
 const escape=v=>String(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 const col=i=>{let s='';for(i++;i>0;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s};
 const fileList=[],add=(path,body)=>fileList.push([encoder.encode(path),encoder.encode(xml+body)]);
 const data=names.map(name=>{const d=sheets[name];return {name,head:d?.head?.length?d.head:['资料状态'],rows:d?.rows||[]}});
 const worksheet=({head,rows})=>{
  if(rows.length>=1048576||head.length>16384)throw Error('数据超出 Excel 工作表容量，请缩小统计范围。');
  const rate=i=>/率[（(]%[）)]/.test(head[i]),range='A1:'+col(head.length-1)+(rows.length+1);
  const line=(row,ri)=>'<row r="'+ri+'">'+head.map((_,i)=>{
   let v=row[i];if(v===null||v===undefined||v==='')return '';
   const addr=col(i)+ri,percent=ri>1&&rate(i);
   if(percent&&typeof v==='string'&&/^-?\d+(?:\.\d+)?$/.test(v))v=Number(v);
   if(ri>1&&typeof v==='number'&&Number.isFinite(v))return '<c r="'+addr+'"'+(percent?' s="2"':'')+'><v>'+(percent?v/100:v)+'</v></c>';
   return '<c r="'+addr+'" t="inlineStr"'+(ri===1?' s="1"':'')+'><is><t xml:space="preserve">'+escape(v)+'</t></is></c>';
  }).join('')+'</row>';
  const cols=head.map((h,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+(/说明|状态|历史辖区|统计范围|实际选举日期/.test(h)?38:Math.max(14,Math.min(28,String(h).length*2+4)))+'" customWidth="1"/>').join('');
  return '<worksheet xmlns="'+main+'"><dimension ref="'+range+'"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+cols+'</cols><sheetData>'+line(head,1)+rows.map((r,i)=>line(r,i+2)).join('')+'</sheetData><autoFilter ref="'+range+'"/></worksheet>';
 };
 add('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+data.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>');
 add('_rels/.rels','<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>');
 add('xl/workbook.xml','<workbook xmlns="'+main+'" xmlns:r="'+rel+'"><bookViews><workbookView/></bookViews><sheets>'+data.map((d,i)=>'<sheet name="'+escape(d.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>');
 add('xl/_rels/workbook.xml.rels','<Relationships xmlns="'+pkg+'">'+data.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId5" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>');
 add('xl/styles.xml','<styleSheet xmlns="'+main+'"><fonts count="2"><font><sz val="11"/><name val="Microsoft YaHei"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Microsoft YaHei"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF315F58"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
 data.forEach((d,i)=>add('xl/worksheets/sheet'+(i+1)+'.xml',worksheet(d)));
 const crcTable=Uint32Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=(i>>>1)^((i&1)?0xedb88320:0);return i>>>0});
 const crc=bytes=>{let n=0xffffffff;for(const b of bytes)n=(n>>>8)^crcTable[(n^b)&255];return (n^0xffffffff)>>>0};
 const chunks=[],central=[];let offset=0,size=0;
 const header=(len,fields)=>{const b=new Uint8Array(len),v=new DataView(b.buffer);for(const [at,value,wide] of fields)wide?v.setUint32(at,value,true):v.setUint16(at,value,true);return b};
 for(const [name,body] of fileList){
  const checksum=crc(body),n=body.length;
  const local=header(30,[[0,0x04034b50,true],[4,20],[6,0x800],[12,33],[14,checksum,true],[18,n,true],[22,n,true],[26,name.length]]);
  const record=header(46,[[0,0x02014b50,true],[4,20],[6,20],[8,0x800],[14,33],[16,checksum,true],[20,n,true],[24,n,true],[28,name.length],[42,offset,true]]);
  chunks.push(local,name,body);central.push(record,name);offset+=local.length+name.length+n;size+=record.length+name.length;
 }
 if(offset+size+22>0xffffffff)throw Error('文件过大，请缩小统计范围。');
 const end=header(22,[[0,0x06054b50,true],[8,fileList.length],[10,fileList.length],[12,size,true],[16,offset,true]]);
 const out=new Uint8Array(offset+size+22);let at=0;for(const part of [...chunks,...central,end]){out.set(part,at);at+=part.length}return out;
}

const api={overviewRepresentativeOffice,overviewBallotLabel,overviewBallotColor,overviewElectionRate,overviewPartyTrendGroups,overviewScopeLabel,overviewWorkbook,resultWorkbook,overviewSheetNames,overviewCounties,overviewCountyKey,overviewHistoricalCounties,overviewStrictSum,overviewRate,overviewCombineMetrics,valid,party,offices,select,selectVillageDatasets,model,listModel,combine,margin,margins,marginMapStatus,marginDistrictKeys,matching,candidateRecords,listCandidateRecords,timelineRecords,evolutionLeader,evolutionMapStatus,marginBand,dots};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HistoryObservationCore=api;
})(typeof window==='undefined'?globalThis:window);
