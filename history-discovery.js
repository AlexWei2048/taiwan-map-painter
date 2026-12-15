/* Read-only history search and regional archive; no prediction writes. */
(function(root){
'use strict';
const offices={president:'台湾地区领导人',legislative:'立法机构民代',mayor:'县市长',council:'县市议员',township:'乡镇市区长'};
const searchOffices={...offices,governor:'台湾省长','provincial-council':'台湾省议员','national-assembly':'“国大代表”'};
const counties=['台北市','台北县','新北市','桃园县','桃园市','台中县','台中市','台南县','台南市','高雄县','高雄市','新竹县','新竹市','苗栗县','彰化县','南投县','云林县','嘉义县','嘉义市','屏东县','宜兰县','花莲县','台东县','澎湖县','基隆市','金门县','连江县'];
const normalized=(v,n=String)=>n(String(v??'').trim().split('乾').join('\uE000')).replaceAll('\uE000','乾').replaceAll('臺','台').replaceAll('縣','县').replaceAll('黨','党').replaceAll('馬祖','连江县').replaceAll('马祖','连江县').replaceAll('連江縣','连江县').replaceAll('金門','金门').replace(/\s+/g,'').toLowerCase();
const family=new Set(['台中市','台南市','高雄市']);
function countyMatches(county,year){if(['新北市','桃园市'].includes(county)&&year<(county==='新北市'?2010:2014))return false;if(['台北县','桃园县'].includes(county)&&year>=(county==='台北县'?2010:2014))return false;if(['台中县','台南县','高雄县'].includes(county)&&year>=2010)return false;return true}
function partition(county,year){return family.has(county)&&year<2010?'合并前市':family.has(county)?'合并后市':['台中县','台南县','高雄县'].includes(county)?'合并前县':''}
// Extract overlapping place and office names (台北市长 = 台北市 + 市长).
function parseQuery(raw,n=String){
 let q=normalized(raw,n).replace(/^[“”"「」]+|[“”"「」]+$/g,'');
 const m=q.match(/((?:19|20)\d{2})(?:年)?(?:[\/／]((?:19|20)\d{2})(?:年)?)?/),year=m?Number(m[1]):null,cycleYears=m?.[2]?[year,Number(m[2])]:null;
 if(m)q=q.slice(0,m.index)+q.slice(m.index+m[0].length);
 const nature=q.includes('补选')||q.includes('補選')?'by-election':'';
 if(nature)q=q.replace(/补选|補選/g,'');
 const original=q,spans=[];let office='';
 const hits=counties.map(c=>[c,normalized(c,n)]).filter(([,v])=>original.includes(v)).sort((a,b)=>b[1].length-a[1].length);
 let county=hits[0]?.[0]||'';
 if(county){const v=hits[0][1],i=original.indexOf(v);spans.push([i,i+v.length])}
 else if(original==='金门'){county='金门县';spans.push([0,original.length])}
 const options={governor:['台湾省长','省长'],'provincial-council':['台湾省议员','省议员'],'national-assembly':['国大代表','国民大会代表','国大'],mayor:['县市长','市长','县长'],council:['县市议员','市议员','县议员','议员'],township:['乡镇市区长','乡镇市长','乡长','镇长','区长'],president:['台湾地区领导人','领导人'],legislative:['立法机构民代','区域民代','民代']};
 const choices=Object.entries(options).flatMap(([o,aliases])=>aliases.map(a=>[o,a])).sort((a,b)=>b[1].length-a[1].length);
 for(const [o,a] of choices){const i=original.indexOf(a);if(i>=0){office=o;spans.push([i,i+a.length]);break}}
 q=original.split('').map((ch,i)=>spans.some(([a,b])=>i>=a&&i<b)?'':ch).join('').replace(/[“”"「」、，,]/g,'');
 return {year,office,county,keyword:q,...(cycleYears?{cycleYears}:{}),...(nature?{nature}:{})};
}
// Normalize each party alias group once per query, rather than once per candidate.
function searchAliasIndex(groups,n){
 const index=new Map();
 for(const group of groups){
  const vals=(group||[]).map(a=>normalized(a,n)).filter(Boolean);
  for(const v of vals){let set=index.get(v);if(!set){set=new Set();index.set(v,set)}for(const a of vals)set.add(a)}
 }
 return index;
}
function matchRecord(r,key,kind,n,index){
 if(!key)return false;
 const name=normalized(r.name,n),party=normalized(r.party,n),names=new Set([party,...(index.get(party)||[])]);
 if(kind!=='party'&&name.includes(key)||kind!=='candidate'&&[...names].some(p=>p&&p.includes(key)))return true;
 if(kind==='party')return false;
 return [...names].some(p=>p&&(key.startsWith(p)&&key.length>p.length&&name.includes(key.slice(p.length))||key.endsWith(p)&&key.length>p.length&&name.includes(key.slice(0,-p.length))));
}
function searchRows(records,q,kind,n=String,aliases=[],presets=[]){
 const key=normalized(q,n),index=searchAliasIndex([aliases,...presets],n);
 return records.filter(r=>matchRecord(r,key,kind,n,index)).sort((a,b)=>Number(normalized(b.name,n)===key)-Number(normalized(a.name,n)===key)||b.year-a.year||String(a.name).localeCompare(String(b.name),'zh-CN'));
}
function scopedSearchRows(records,query,kind,n=String,presets=[]){
 const years=query.cycleYears||(query.year?[query.year]:[]);
 const scoped=records.filter(r=>(!query.county||normalized(r.county,n)===normalized(query.county,n))&&(!years.length||years.includes(Number(r.year)))&&(kind!=='candidate'||r.ballot!=='party'||r.listCandidate));
 return query.keyword?searchRows(scoped,query.keyword,kind,n,[],presets):scoped;
}
// A township-head candidacy belongs to its legal township, unlike a
// council or mayor candidate's county-wide votes. Match its name separately.
function localSearchRows(records,query,kind,n=String,presets=[]){
 const exact=scopedSearchRows(records,query,kind,n,presets);
 if(!query.keyword)return exact;
 const key=normalized(query.keyword,n),years=query.cycleYears||(query.year?[query.year]:[]),index=searchAliasIndex(presets,n),found=new Set(exact);
 for(const r of records){
  if(r.office!=='township'||found.has(r)||query.county&&normalized(r.county,n)!==normalized(query.county,n)||years.length&&!years.includes(Number(r.year)))continue;
  const town=normalized(r.district,n);if(!town||!key.includes(town))continue;
  const rest=key.replace(town,'');if(!rest||matchRecord(r,rest,kind,n,index))found.add(r);
 }
 return [...found];
}
function byElectionSearch(manifest,query,kind,offices,n=String,presets=[],candidateRows=()=>null){
 const years=query.cycleYears||(query.year?[query.year]:[]),key=normalized(query.keyword,n),index=searchAliasIndex(presets,n);
 const contests=[],rows=[];
 for(const c of manifest?.contests||[]){
  const y=Number(String(c.date).slice(0,4));
  if(!offices.includes(c.office)||years.length&&!years.includes(y)||query.county&&normalized(c.county,n)!==normalized(query.county,n))continue;
  const district=normalized(c.district,n),base={nature:'by-election',office:c.office,year:y,routeYear:y,county:c.county,district:c.district,ballot:c.electorate||'regional',byContest:c.id,date:c.date};
  const locationMatch=!key||district.includes(key);
  if((kind==='all'||kind==='region')&&locationMatch)contests.push({...base,status:c.status});
  if(kind==='region')continue;
  for(const r of candidateRows(c)||[]){
   const rec={...base,name:r.name,party:r.party,number:r.number,votes:r.votes,share:r.share,elected:typeof r.elected==='boolean'?r.elected:null,sourceStatus:c.result_source_status==='secondary-primary-pending'||r.party_source_status?'部分来源待核':'补选票表'};
   const rest=district&&key.includes(district)?key.replace(district,''):key;
   if(!key||matchRecord(rec,key,kind,n,index)||district&&key.includes(district)&&(!rest||matchRecord(rec,rest,kind,n,index)))rows.push(rec);
  }
 }
 return {contests:contests.sort((a,b)=>b.date.localeCompare(a.date)),rows};
}
function searchCycleMatches(query,year,office,cycleYear,archive=false){
 const years=query.cycleYears||(query.year?[query.year]:[]);
 return !years.length||years.some(y=>y===year||!(archive&&office==='council'&&[1989,1990].includes(y))&&cycleYear(y,office)===year);
}
const ballotText=b=>({regional:'区域',party:'不分区政党票',plains:'平地少数民族',mountain:'山地少数民族',indigenous:'少数民族（合设）',all:'全部类型'}[b]||b||'全部类型');
const chartMetrics={share:'政党得票率',votes:'政党得票数',seats:'政党当选席次',turnout:'投票率',registered:'选举人数'};
const finite=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const publicParty=p=>/^(?:无党籍|無黨籍|连署|連署)(?:[（(]\s*(?:连署|連署)\s*[）)])?$/.test(p)?'无党籍':p;
// Keep the cycle key for loading/routes, but display the actual year for a concrete jurisdiction.
function archiveActualYearLabel(snapshot,office,county,town='',ballot='all',fallback='',n=normalized){
 const elections=new Map((snapshot?.elections||[]).filter(e=>e.office===office).map(e=>[e.election_id,e]));
 const same=(a,b)=>n(a)===n(b);
 const yearOf=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'')?d.slice(0,4):null;
 const contests=(snapshot?.contests||[]).filter(c=>elections.has(c.election_id)&&(!county||same(c.county_name,county))&&(ballot==='all'||(c.electorate||'regional')===ballot)&&(!town||office!=='township'||same(c.district_name,town)));
 const dates=contests.map(c=>yearOf(c.election_date)||yearOf(elections.get(c.election_id)?.election_date));
 if(office==='president'||!county)for(const e of elections.values())dates.push(yearOf(e.election_date));
 const ys=[...new Set(dates.filter(Boolean))].sort();
 if(ys.length===1)return ys[0];
 // An unresolved cycle or multiple dates is not evidence for either member year.
 return ys.length>1?'年份待核':/^\d{4}$/.test(String(fallback))?String(fallback):'年份待核';
}
function archiveTrendRows(records,county,metric){
 const result=[];
 for(const rec of records){const x=rec.entry,parties=Object.create(null),officialSeats=Object.create(null);
  if(x?.complete){
   if(['share','votes','seats'].includes(metric)){for(const [p,v] of Object.entries(x.parties||{})){
    if(!p||/政党资料缺失|待核|未知/.test(p)||!finite(v[metric])||metric==='seats'&&!finite(x.seats))continue;
    const key=metric==='share'?archiveIdentity(publicParty(p)):publicParty(p);parties[key]=(parties[key]||0)+v[metric];
    if(metric==='share'&&Number.isSafeInteger(x.seats)&&x.seats>0&&Number.isSafeInteger(v.seats)&&v.seats>0)officialSeats[key]=(officialSeats[key]||0)+v.seats
   }}else if(finite(x.profile?.[metric]))parties[chartMetrics[metric]]=x.profile[metric];
  }
  result.push({year:rec.y,label:rec.actualYearLabel||(/^\d{4}$/.test(String(rec.label||rec.y))?String(rec.label||rec.y):'年份待核'),county,scopeLabel:partition(rec.scopeCounty||county,rec.y),scopeSeries:family.has(county)?archiveScopeLabel(rec,county):metric==='share'?'':partition(rec.scopeCounty||county,rec.y),complete:Object.keys(parties).length>0,parties,officialSeats,source:rec})
 }
 return result.sort((a,b)=>a.year-b.year)
}
// Use the same vote-share qualification as the main historical trend view, across all loaded years.
function archiveVoteShareGroups(selected,history){
 const T=typeof module!=='undefined'&&module.exports?require('./history-trends.js'):root.HistoryTrends;
 return T.voteShareTrendGroups(selected,history);
}
function archiveSections(rows){const m=new Map();for(const row of rows){const k=row.scopeSeries||'';if(!m.has(k))m.set(k,[]);m.get(k).push(row)}return [...m].map(([label,rows])=>({label,rows}))}
function archiveCSV(records,county,town=''){
 const rows=[['选举类别','票种','届次','县市','乡镇市区','行政区口径','政党','得票数','得票率(%)','正式当选席次','有效票','选举人数','投票人数','无效票','投票率(%)','资料状态']];
 for(const r of [...records].sort((a,b)=>Object.keys(offices).indexOf(a.office)-Object.keys(offices).indexOf(b.office)||a.y-b.y)){
  const e=r.entry,ps=e?.complete?Object.entries(e.parties||{}):[];for(const [p,v] of ps.length?ps:[['',null]])rows.push([offices[r.office],ballotText(r.ballot),r.label||r.y,r.scopeCounty===null?'':r.scopeCounty||county,r.scopeTown??town,archiveScopeLabel(r,county,town),publicParty(p),v?.votes??'',v?.share??'',v?.seats??'',e?.complete?e.valid??'':'',e?.profile?.registered??'',e?.profile?.cast??'',e?.profile?.invalid??'',e?.profile?.turnout??'',e?.complete?'已核实':e?.reason||'缺档或未核实'])
 }
 return rows
}
// Recognize documented name changes, not inferred affiliations or successor parties.
const archiveIdentity=v=>(typeof module!=='undefined'&&module.exports?require('./history-core.js'):root.HistoryCore)?.partyIdentity(v)||v;
function archivePartyIdentity(value,core,presets=[],normalize=String){
 const p=core.partyIdentity(core.historicalParty(value,normalize));
 const preset=presets.find(q=>[q.name,...(q.aliases||[])].some(v=>normalized(v,normalize)===normalized(p,normalize)));
 return core.partyIdentity(preset?.name||p);
}
function partyArchiveRecord(model,name,n=String,presets=[]){
 const core=typeof module!=='undefined'&&module.exports?require('./history-core.js'):root.HistoryCore;
 const identity=v=>core?archivePartyIdentity(publicParty(v),core,presets,n):archiveIdentity(publicParty(v));
 const key=normalized(identity(name),n),matches=(model?.parties||[]).filter(p=>normalized(identity(p.party),n)===key);
 const known=finite(model?.votes)&&model.votes>0,seatKnown=finite(model?.seats);
 const incomplete=!known&&!seatKnown||model?.parties?.some(p=>!p.party||/政党资料缺失|待核|未知/.test(p.party));
 if(incomplete)return {status:'未核实',votes:null,share:null,seats:null,seatShare:null};
 if(!matches.length)return {status:incomplete?'未核实':'未见参选记录',votes:null,share:null,seats:null,seatShare:null};
 const votes=known&&matches.every(p=>finite(p.votes))?matches.reduce((a,p)=>a+p.votes,0):null;
 const seats=seatKnown&&matches.every(p=>finite(p.seats))?matches.reduce((a,p)=>a+p.seats,0):null;
 const candidates=matches.every(p=>finite(p.candidates))?matches.reduce((a,p)=>a+p.candidates,0):null;
 return {status:votes===null&&seats===null?'待核实':'已收录',votes,share:finite(votes)&&known?votes/model.votes*100:null,seats,seatShare:finite(seats)&&model.seats>0?seats/model.seats*100:null,...(candidates===null?{}:{candidates})}
}
function partyArchiveCSV(rows,name,county){
 return [['政党','选举类别','票种','届次','统计范围','当届行政区口径','得票数','得票率(%)','候选人数','当选席次','席次率(%)','资料状态'],...rows.map(r=>[name,offices[r.office],ballotText(r.ballot),r.label||r.y,county||'已收录地区汇总',partition(county,r.y)||'当届范围',r.votes??'',r.share??'',r.candidates??'',r.seats??'',r.seatShare??'',r.status])];
}
function recentEntries(entries,n=String){
 const seen=new Set(),out=[];
 for(const r of entries||[]){if(!r||typeof r.raw!=='string'||r.raw.length>80||!['all','candidate','party','region'].includes(r.kind)||!['all',...Object.keys(searchOffices)].includes(r.office))continue;
  const key=normalized(r.raw,n);if(!key||seen.has(key))continue;seen.add(key);out.push(r);if(out.length===6)break;
 }
 return out;
}
function presidentSearchRecords(shard){
 const national=shard?.national,year=Number(shard?.year),rows=national?.candidate_totals;
 if(!Array.isArray(rows)||!Number.isInteger(year)||!finite(national.valid_votes)||national.valid_votes<=0)return [];
 if(!rows.length||rows.some(r=>!r.name||!finite(r.votes))||rows.reduce((s,r)=>s+r.votes,0)!==national.valid_votes)return [];
 return rows.map(r=>({year,routeYear:year,office:'president',ballot:'regional',county:'',district:'',name:r.name,party:r.party,number:r.number,votes:r.votes,share:r.votes/national.valid_votes*100,elected:typeof r.elected==='boolean'?r.elected:null,national:true}));
}
// All-area results never open a local contest dialog. Keep list votes separate from personal votes.
function nationalSearchResult(r){return r.nature!=='by-election'&&(r.office==='president'||r.office==='legislative'&&['party','plains','mountain'].includes(r.ballot)||r.office==='national-assembly'&&Number(r.year)===2005);}
function searchPartyName(value){return String(value??'').replace(/^\s*表列(?:政党|政黨)\s*[:：]\s*/,'');}
function listSearchInfo(r){
 const fmt=v=>Number.isFinite(v)?v.toLocaleString('zh-CN'):'—',pct=v=>Number.isFinite(v)?v.toFixed(2)+'%':'—';
 return {main:(r.partyVoteBasis==='allocation'?'席次计算票 ':'政党得票 ')+fmt(r.partyVotes)+(Number.isFinite(r.partyVotes)?'票':''),
 secondary:pct(r.partyShare),context:'名单排名 '+fmt(r.number)+' · 政党当选/提名席次 '+fmt(r.partySeats)+' / '+fmt(r.partyNominations)};
}
function searchResultRoutes(r){
 if(r.nature==='by-election'){const base={mode:'history',nature:'by-election',office:r.office,year:r.year,byContest:r.byContest,county:r.county,...(r.office==='council'?{electorate:r.ballot}:{})};return {detail:{...base,view:'candidates'},map:{...base,view:'map'}};}
 const national=nationalSearchResult(r),county=national||/全部地区|所有县市|台闽地区|全国|全台/.test(r.county||'')?'':r.county||'';
 const ballot=r.office==='national-assembly'&&Number(r.year)===2005?{electorate:'party'}:['legislative','council'].includes(r.office)&&r.ballot?{electorate:r.ballot}:{};
 const base={mode:'history',office:r.office,year:r.routeYear||r.year,county,...ballot};
 const detail={...base,view:'candidates',...(!national&&r.contest&&r.ballot!=='party'?{contest:r.contest}:{})};
 const map={...base,view:'map',...(r.office==='president'?{level:'district',metric:'share',candidateScope:'candidate',candidate:['president',r.routeYear||r.year,r.number,r.name].join('|')}:national?{level:'county',metric:'share'}:{})};
 return {detail,map};
}
function regionDetailGroups(s,office,ballot,county,town,entry,records,n=normalized,number=v=>String(v??'').match(/\d+/)?.[0]||''){
 const eq=(a,b)=>n(a)===n(b),accept=b=>ballot==='all'||(b||'regional')===ballot;
 const groups=new Map(),add=(key,title,r)=>{if(!groups.has(key))groups.set(key,{title,rows:[]});groups.get(key).rows.push(r)};
 if(ballot==='party')return entry?.complete?[{title:'不分区政党票',partyVote:true,rows:Object.entries(entry.parties||{}).map(([name,v])=>({name,party:name,votes:v.votes,share:v.share,elected:null})).sort((a,b)=>b.votes-a.votes)}]:[];
 const local=office==='president'||office==='legislative'&&['plains','mountain'].includes(ballot)||!!town&&office!=='township';
 if(local){
  if(!entry?.complete)return [];
  const source=(s.rows||[]).filter(r=>r.type===office&&r.level===(town?'town':'county')&&eq(r.county,county)&&(!town||eq(r.town,town))&&accept(r.electorate));
  if(!source.length||source.some(r=>!finite(r.votes))||source.reduce((a,r)=>a+r.votes,0)!==entry.valid)return [];
  const official=office==='president'?presidentSearchRecords(s):records;
  for(const r of source){
   const split=office==='legislative'&&ballot==='regional',district=r.district||'';
   const matches=official.filter(p=>accept(p.ballot)&&eq(p.name,r.name)&&String(p.number??'')===String(r.number??'')&&(!['mayor','legislative'].includes(office)||office==='legislative'&&ballot!=='regional'||eq(p.county,county))&&(!split||eq(p.district,district)||!!number(district)&&number(p.district)===number(district)));
   const outcomes=new Set(matches.map(p=>p.elected)),elected=outcomes.size===1&&typeof [...outcomes][0]==='boolean'?[...outcomes][0]:null;
   add(split?district:'local',split?district:'当地得票',{name:r.name,party:r.party,votes:r.votes,elected});
  }
 }else{
  const ids=new Set((s.elections||[]).filter(e=>e.office===office).map(e=>e.election_id));
  const contests=new Map((s.contests||[]).filter(t=>ids.has(t.election_id)&&accept(t.electorate)&&eq(t.county_name,county)&&(!town||eq(t.district_name,town))).map(t=>[t.contest_id,t]));
  for(const r of records){const t=contests.get(r.contestId);if(!t)continue;add(r.contestId,t.district_name||county,{...r});groups.get(r.contestId).valid=t.valid_votes}
 }
 for(const g of groups.values()){
  const sum=g.rows.reduce((a,r)=>a+(finite(r.votes)?r.votes:0),0),valid=local?sum:g.valid;
  const ok=finite(valid)&&valid>0&&g.rows.every(r=>finite(r.votes))&&sum===valid;
  g.rows=g.rows.map(r=>({...r,share:ok?r.votes/valid*100:null})).sort((a,b)=>(b.votes??-1)-(a.votes??-1));
 }
 return [...groups.values()].sort((a,b)=>String(a.title).localeCompare(String(b.title),'zh-CN',{numeric:true}));
}
// Follow one township through documented county upgrades and one-to-one name changes.
const archivePredecessors={'新北市':['台北县',2010],'桃园市':['桃园县',2014],'台中市':['台中县',2010],'台南市':['台南县',2010],'高雄市':['高雄县',2010]};
// The regional archive selector represents modern county families only;
// search and party archives keep their original historical county identifiers.
function regionArchiveCountyKey(county,n=normalized){
 const match=counties.find(c=>n(c)===n(county));
 return Object.keys(archivePredecessors).find(c=>archivePredecessors[c][0]===match)||match||'';
}
function regionArchiveCountyOptions(){
 return counties.filter(c=>regionArchiveCountyKey(c)===c).map(c=>{
  const legacy=archivePredecessors[c],name=c==='金门县'?'金门':c==='连江县'?'马祖':c;
  return {value:c,label:legacy?name+'（'+(family.has(c)?'原'+c+'+原'+legacy[0]:'原'+legacy[0])+'）':name};
 });
}
function archiveCountyCandidates(county,town,year){
 const legacy=archivePredecessors[county];
 if(legacy&&year<legacy[1])return family.has(county)?[county,legacy[0]]:[legacy[0]];
 return countyMatches(county,year)?[county]:[];
}
function regionArchiveScopes(s,summary,county,town,year,office,n=normalized){
 if(town){const scope=archiveTownScope(s,summary,county,town,year,n);return scope?[scope]:[]}
 let allowed=archiveCountyCandidates(county,town,year);
 // Before the upgrades, ordinary city districts did not elect township chiefs.
 // The cancelled 2009 elections in the four upgrading counties also did not occur.
 if(office==='township'){
  if(year<2014)allowed=allowed.filter(c=>c.endsWith('县')&&!(year>=2009&&['台北县','台中县','台南县','高雄县'].includes(c)));
  else allowed=allowed.filter(c=>c.endsWith('县')||['新北市','桃园市','台中市','高雄市'].includes(c));
 }
 return allowed.map(c=>({county:c,town:''}));
}
function archiveTownKey(county,town,n=normalized){
 let name=n(town).replace(/[乡鄉镇鎮市区區]$/u,'');
 if(n(county)===n('高雄县')&&name===n('三民'))name=n('那玛夏');
 if(n(county)===n('金门县')&&name===n('乌丘'))name=n('乌坵');
 return name;
}
function archiveTownScope(s,summary,county,town,year,n=normalized){
 const allowed=archiveCountyCandidates(county,town,year);
 if(!town)return allowed.length?{county:allowed[0],town:''}:null;
 const key=archiveTownKey(county,town,n),matches=new Map();
 const add=(c,t)=>{
  const canonical=allowed.find(a=>n(a)===n(c));
  if(!canonical||!t||archiveTownKey(canonical,t,n)!==key)return;
  const id=n(canonical)+'|'+n(t);matches.set(id,{county:canonical,town:t});
 };
 for(const [k] of summary.counties||[]){const [c,t]=k.split('|');add(c,t)}
 for(const r of s.rows||[])if(r.level==='town')add(r.county,r.town);
 // A name-only match must be unique within the legal historical county scope.
 // Do not combine formerly independent towns or guess an ambiguous predecessor.
 return matches.size===1?[...matches.values()][0]:null;
}
function archiveMapSelection(r,county,town){
 if(r.scopeCounty===null)return null;
 const actualCounty=r.scopeCounty||county,actualTown=r.scopeTown??town;
 return {mode:'history',office:r.office,year:r.y,county:actualCounty,view:'map',...(actualTown?{level:'town',...(r.office==='legislative'&&r.ballot!=='regional'?{focus:actualTown}:{townFocus:actualTown})}:{}),...(['legislative','council'].includes(r.office)?{electorate:r.ballot||'regional'}:{})};
}
function archiveScopeLabel(r,county,town=''){
 if(r.scopeCounty===null)return '当届行政区待定位';
 if(town&&r.scopeCounty&&r.scopeTown)return r.scopeCounty+' · '+r.scopeTown;
 const actual=r.scopeCounty||county,part=partition(actual,r.y);
 if(family.has(county))return part==='合并后市'?'合并后'+actual:part?'原'+actual:actual;
 return archivePredecessors[county]?actual:part||actual||'当届县市';
}
function archiveDistrictContests(snapshot,office,ballot,county,n=normalized){
 const ids=new Set((snapshot.elections||[]).filter(e=>e.office===office).map(e=>e.election_id)),allowed=archiveCountyCandidates(county,'',snapshot.year);
 return (snapshot.contests||[]).filter(c=>ids.has(c.election_id)&&allowed.some(a=>n(c.county_name)===n(a))&&(c.electorate||'regional')===ballot&&c.contest_id);
}
const api={archiveActualYearLabel,regionArchiveCountyKey,regionArchiveCountyOptions,regionArchiveScopes,archivePartyIdentity,archiveDistrictContests,archiveCountyCandidates,archiveTownKey,archiveTownScope,archiveMapSelection,archiveScopeLabel,regionDetailGroups,offices,counties,normalized,parseQuery,countyMatches,partition,searchRows,scopedSearchRows,localSearchRows,byElectionSearch,searchCycleMatches,recentEntries,presidentSearchRecords,searchResultRoutes,nationalSearchResult,searchPartyName,listSearchInfo,archiveTrendRows,archiveVoteShareGroups,archiveSections,archiveCSV,partyArchiveRecord,partyArchiveCSV};
if(typeof module!=='undefined'&&module.exports){module.exports=api;return}
root.HistoryDiscovery=api;
const $=id=>document.getElementById(id),sd=$('siteSearchDialog'),rd=$('regionArchiveDialog'),pd=$('partyArchiveDialog');if(!sd||!rd)return;
const norm=v=>typeof simplify==='function'?simplify(String(v)):String(v),nk=v=>normalized(v,norm);
const el=(tag,t,cls)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;if(cls)e.className=cls;return e};
function archiveHighlights(parent,items){
 const grid=el('div',undefined,'spectrum-archive-highlights');
 for(const item of items){const card=el('article',undefined,'spectrum-archive-highlight');card.append(el('span',item.label,'spectrum-highlight-label'),el('strong',item.value,'spectrum-highlight-value'));if(item.context)card.append(el('small',item.context,'data-help'));grid.append(card)}
 if(items.length)parent.append(grid);
}
function saveCSV(rows,name){const blob=new Blob([root.HistoryCore.csv(rows)],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=name+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000)}
function archiveRoute(r,county,town){const route=archiveMapSelection(r,county,town);return route?root.SiteRouting.format(route):''}
function archiveLink(r,county,town,text='查看详情'){const route=archiveRoute(r,county,town);if(!route){const unavailable=el('span','当届行政区尚未定位，暂不可跳转地图','data-help');return unavailable}const a=el('a',text,'button quiet');a.href=route;a.onclick=e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;if(root.location.hash===a.hash){e.preventDefault();root.SiteWorkspaceCategories.openHistory(root.SiteRouting.parse(a.hash)).then(()=>root.dispatchEvent(new Event('site-route-change')))}};return a}
function renderRegionDetails(host,r,county,town){
 host.style.cssText='padding:12px;text-align:left;white-space:normal;background:#f7faf8';
 const groups=r.detailGroups||[];
 if(!groups.length)host.append(el('p','当前范围没有可展示的明细，缺失或待核资料不填零。','data-help'));
 else{
  const local=!!town&&r.office!=='township'||r.office==='president'||r.office==='legislative'&&['plains','mountain'].includes(r.ballot);
  host.append(el('p',r.ballot==='party'?'政党票没有个人得票或当地当选席次。':local?'显示当地得票；当选标记依据完整法定选区的正式结果，不代表当地领先。':'按选区分组，得票率以选区有效票为分母；当选以正式结果为准。','data-help'));
  if(!r.entry?.complete)host.append(el('p','当届汇总尚不完整，以下仅展示已收录明细。','data-help'));
  for(const g of groups){
   const section=el('section',undefined,'search-result-card');section.style.cssText='margin:8px 0;padding:10px 12px;gap:5px';
   section.append(el('strong',norm(g.title)));
   for(const p of g.rows){
    const row=el('div');row.style.cssText='display:grid;grid-template-columns:minmax(0,1fr) minmax(64px,1fr) auto;align-items:center;gap:7px;padding:5px 0;border-top:1px solid #e8efe9';
    const who=el('div'),name=el('strong',norm(p.name||'姓名待核'));who.append(name);
    if(p.elected===true&&!g.partyVote){const img=el('img');img.src='assets/elected-mark.png';img.alt='当选';img.title='当选';img.style.cssText='width:16px;height:16px;object-fit:contain;vertical-align:middle;margin-left:5px';who.append(img)}
    if(!g.partyVote){who.append(el('div',norm(p.party||'政党待核'),'search-result-party'));if(p.elected==null)who.append(el('small','当选待核','search-result-outcome'))}
    const track=el('div',undefined,'search-result-track');track.style.height='10px';
    if(finite(p.share)&&p.share<=100){const fill=el('span');fill.style.width=p.share+'%';let color;try{const key=nk(p.party);color=PARTY_PRESETS.find(q=>[q.name,...(q.aliases||[])].some(v=>nk(v)===key))?.color}catch{}fill.style.backgroundColor=/^#[0-9a-f]{6}$/i.test(color||'')?color:'#81918a';track.append(fill)}
    else track.style.visibility='hidden';track.setAttribute('aria-hidden','true');
    const stat=el('div',undefined,'search-result-stat');stat.style.cssText='display:flex;flex-direction:column;align-items:flex-end;gap:2px;white-space:nowrap';stat.append(el('strong',fmt(p.votes)+(finite(p.votes)?'票':'')),el('span',pct(p.share)));stat.firstChild.style.fontSize='13px';
    row.append(who,track,stat);section.append(row);
   }host.append(section)
  }
 }
 host.append(archiveLink(r,county,town,'查看当届地图'));
}
function archiveCharts(parent,rows,county,town,active){
 const disclosure=el('details',undefined,'region-trend-disclosure');disclosure.append(el('summary','查看历届趋势图'));const tools=el('div',undefined,'observation-toolbar'),out=el('div',undefined,'region-trend-output'),readout=el('div',undefined,'observation-detail'),status=el('p','','data-help');status.setAttribute('role','status');
 const metric=el('select'),range=el('select'),makeLabel=(caption,control)=>{const l=el('label',undefined,'observation-filter');l.append(el('span',caption),control);return l};const available=Object.entries(chartMetrics).filter(([k])=>archiveTrendRows(rows,county,k).some(r=>r.complete));
 if(!available.length)return;metric.replaceChildren(...available.map(([v,t])=>new Option(t,v)));range.replaceChildren(new Option('全部届次','all'),new Option('最近五届','5'),new Option('最近三届','3'));tools.append(makeLabel('指标',metric),makeLabel('届次',range));disclosure.append(tools,status,out,readout);parent.append(disclosure);out.dataset.trendSeriesScope='region';const hiddenSeries=new Set();let version=0;
 async function render(){const token=++version;if(!active()||!disclosure.open)return;out.replaceChildren();readout.replaceChildren();status.textContent='正在载入图表…';try{
  await root.HistoryLoader.loadTrends();if(token!==version||!active()||!disclosure.open)return;const engine=root.HistoryTrendCharts;if(!engine)throw Error('图表组件尚未载入');
  const kind=metric.value,sorted=archiveTrendRows(rows,county,kind),selectedYears=new Set([...new Set(sorted.map(r=>r.year))].slice(range.value==='all'?0:-Number(range.value))),selected=sorted.filter(r=>selectedYears.has(r.year));const sections=archiveSections(selected),names=[...new Set(selected.flatMap(r=>Object.keys(r.parties)))];
  const stack=kind==='seats',pct=kind==='share'||kind==='turnout',single=kind==='turnout'||kind==='registered';
  const groups=kind==='share'?archiveVoteShareGroups(selected,sorted):null;
  const series=(groups?groups.individual:names).map(name=>({name,color:single?'#147d68':stack?engine.seatColor(name):engine.color(name),get:r=>r.parties[name]??null}));
  if(groups?.other.length)series.push({name:'其他政党',color:engine.color('其他政党'),get:r=>root.HistoryTrends.partyTrendValue(r,'',groups.other)});
  const max=Math.max(1,...selected.flatMap(r=>stack?[series.reduce((sum,s)=>sum+(s.get(r)||0),0)]:series.map(s=>s.get(r))).filter(finite));
  const title=[displayCounty(county),town,offices[rows[0].office]+(['legislative','council'].includes(rows[0].office)?'（'+ballotText(rows[0].ballot)+'）':''),chartMetrics[kind]].filter(Boolean).join(' · ');
  status.textContent=kind==='share'?'按当前选举类别、票种及地区，单列历届曾获正式席次或得票率达到5%的政党；其他政党合并，无党籍单列。资格按全部届次判断，未参选、缺档不填零。'+(sections.length>1?' 原县、原市及合并后辖区分别绘制。':''):sections.length>1?'合并前后分别绘制，共用纵轴尺度；未参选、缺档不填零。':'未参选、缺档不填零；同一类别、同一票种按当届口径统计。';
  for(const section of sections){const sr=series.filter(s=>section.rows.some(r=>finite(s.get(r))));if(!sr.length){out.append(el('p',(section.label||'当前届次')+'：没有可绘制的核实数据。','data-help'));continue}
   const name=title+(section.label?' · '+section.label:''),graph=engine.chart(section.rows,sr,name,{pct,stack,integer:!pct,axisMax:max,hiddenSeries,onPoint:(row,summary)=>{readout.replaceChildren(el('strong',summary),archiveLink(row.source,county,town));}});
   out.append(engine.card(name,'',graph,name,{prefix:'地区档案',office:offices[rows[0].office],status}))
  }
 }catch(e){if(token===version&&active())status.textContent='图表载入失败：'+e.message}}
 disclosure.addEventListener('toggle',()=>{if(disclosure.open)render();else version++});metric.onchange=()=>{hiddenSeries.clear();render()};range.onchange=render;
}
let searchRun=0,regionRun=0,partyRun=0,regionOpened=false,partyOpened=false,partySubmitted=false;
const regionSummaries=new WeakMap();
function regionSummary(s,o,b,town){let entries=regionSummaries.get(s);if(!entries){entries=new Map();regionSummaries.set(s,entries)}const key=[o,b,!!town].join('|');if(!entries.has(key)){const C=root.HistoryCompare;entries.set(key,town?C.summarizeTowns(s,o,b,norm):C.summarize(s,o,b,norm))}return entries.get(key)}
const years=o=>o==='president'?root.HistoryPresidential.YEARS:o==='legislative'?root.HistoryLegislative.YEARS:root.HistoryLocal.years(o,root.HISTORY_2026_RESULTS_AVAILABLE===true);
const label=(y,o)=>root.HistoryLocal.yearLabel(y,o),fmt=v=>Number.isFinite(v)?v.toLocaleString('zh-CN'):'—',pct=v=>Number.isFinite(v)?v.toFixed(2)+'%':'—';
function load(o,y){return root.HistoryQuery.snapshot(o,y)}
async function pool(tasks,active,work,progress){let next=0,done=0;const out=[],fail=[];async function worker(){while(active()&&next<tasks.length){const task=tasks[next++];try{out.push(await work(task))}catch(e){fail.push(task)}if(active())progress(++done,tasks.length)}}await Promise.all(Array.from({length:Math.min(4,tasks.length)},worker));return {out,fail}}
const hash=(o,y,county='',extra={})=>root.SiteRouting.format({mode:'history',office:o,year:y,county,view:'map',...extra});
function link(title,sub,route){const a=el('a',undefined,'discovery-link');a.href=route;a.append(el('strong',title),el('small',sub));a.onclick=e=>{if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;if(sd.open)sd.close();if(root.location.hash===route){e.preventDefault();root.SiteWorkspaceCategories.openHistory(root.SiteRouting.parse(route)).then(()=>root.dispatchEvent(new Event('site-route-change')))}};return a}
function heading(parent,t){parent.append(el('h3',t,'discovery-section'))}
function statusText(fail){return fail.length?'；未能读取 '+fail.map(([o,y])=>searchOffices[o]+' '+label(y,o)).join('、'):''}
// Recent searches are session-only and deliberately separate from saved forecasts.
let recentSearches=[];
const recentKey='island-palette-recent-search-v1';
try{const stored=JSON.parse(sessionStorage.getItem(recentKey)||'[]');if(Array.isArray(stored))recentSearches=recentEntries(stored,norm)}catch{}
function persistRecent(){try{sessionStorage.setItem(recentKey,JSON.stringify(recentSearches))}catch{}}
function renderRecent(){const box=$('searchRecent'),list=$('searchRecentList');if(!box||!list)return;box.hidden=!recentSearches.length;list.replaceChildren();for(const r of recentSearches){
 const chip=el('span',undefined,'search-recent-chip'),b=el('button',r.raw,'search-recent-query'),remove=el('button','×','search-recent-remove');b.type=remove.type='button';
 b.title=(r.office==='all'?'全部类别':searchOffices[r.office])+' · '+({'all':'全部','candidate':'候选人','party':'政党','region':'地区／年份'}[r.kind]);
 b.onclick=()=>{$('siteSearchQuery').value=r.raw;$('siteSearchType').value=r.kind;$('siteSearchOffice').value=r.office;$('siteSearchForm').requestSubmit()};
 remove.setAttribute('aria-label','删除最近查询：'+r.raw);remove.title='删除这条记录';remove.onclick=()=>{recentSearches=recentSearches.filter(x=>nk(x.raw)!==nk(r.raw));persistRecent();renderRecent();$('siteSearchQuery').focus()};
 chip.append(b,remove);list.append(chip);
}}
function rememberSearch(raw,kind,office){recentSearches=recentEntries([{raw,kind,office},...recentSearches],norm);persistRecent();renderRecent()}
$('searchRecentClear')?.addEventListener('click',()=>{recentSearches=[];persistRecent();renderRecent();$('siteSearchQuery').focus()});
for(const b of sd.querySelectorAll('[data-search-workspace]'))b.addEventListener('click',()=>{sd.close();$(b.dataset.searchWorkspace)?.click()});
$('searchLatestElection')?.addEventListener('click',()=>sd.close());
function openSearch(){if(!sd.open)sd.show();root.IslandWindows?.restore(sd);renderRecent();$('siteSearchQuery').focus()}
async function openCandidate(name,context={}){if(!String(name||'').trim())return;if(sd.open)sd.close();await root.HistoryLoader.load();return root.HistoryObservation.openPerson(name,context)}
root.HistoryDiscovery.openCandidate=openCandidate;
$('siteSearchOpen').onclick=openSearch;document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){e.preventDefault();openSearch()}});sd.addEventListener('close',()=>{if(!sd.open)searchRun++});
const displayCounty=c=>c==='金门县'?'金门':c==='连江县'?'马祖':c;
function fillRegions(selected){const s=$('regionArchiveCounty');s.replaceChildren(new Option('请选择县市',''),...regionArchiveCountyOptions().map(c=>new Option(c.label,c.value)));s.value=regionArchiveCountyKey(selected,nk);fillTowns()}
function fillTowns(){const c=$('regionArchiveCounty').value,t=$('regionArchiveTown'),old=t.value;let list=[];try{list=[...new Set((data?.towns||[]).filter(f=>nk(f.county)===nk(c)).map(f=>f.name||f.town).filter(Boolean))];
 const shard=root.History2022View?.snapshot?.();if(shard){const ids=new Set((shard.elections||[]).filter(e=>e.office==='township').map(e=>e.election_id));list=[...new Set([...list,...(shard.rows||[]).filter(r=>r.level==='town'&&nk(r.county)===nk(c)).map(r=>r.town),...(shard.contests||[]).filter(r=>ids.has(r.election_id)&&nk(r.county_name)===nk(c)).map(r=>r.district_name)].filter(Boolean))]}
 list.sort((a,b)=>a.localeCompare(b,'zh-CN'))}catch(e){}t.replaceChildren(new Option('县市整体',''),...list.map(v=>new Option(v,v)));if(list.includes(old))t.value=old;t.disabled=!list.length||$('regionArchiveOffice').value==='council';if(t.disabled)t.value=''}
// The global archive buttons seed filters on first use only. Explicit links
// from a map, search result or chart still pass their own query context.
function openArchiveFromNavigation(opened,open,route={}){
 if(opened)return open();
 return open(route);
}
function syncDistrictControls(){
 const office=$('regionArchiveOffice').value,ballot=$('regionArchiveBallot').value,year=$('regionArchiveDistrictYear'),district=$('regionArchiveDistrict'),enabled=office==='council'||office==='legislative'&&ballot==='regional';
 $('regionArchiveDistrictYearBox').hidden=!enabled;
 if(!enabled){year.value='';district.value='';$('regionArchiveDistrictBox').hidden=true;return}
 if(!root.HistoryLocal||!root.HistoryLegislative)return;
 const prior=year.value,available=[...years(office)].sort((a,b)=>b-a);
 year.replaceChildren(new Option('历届行政区统计',''),...available.map(y=>new Option(label(y,office),String(y))));
 if(available.map(String).includes(prior))year.value=prior;
 $('regionArchiveDistrictBox').hidden=!year.value;
 if(year.value){$('regionArchiveTown').value='';$('regionArchiveTown').disabled=true}else fillTowns();
}
async function renderDistrictArchive(host,status,county,office,ballot,year,active){
 const select=$('regionArchiveDistrict'),prior=select.value,s=await load(office,year);if(!active())return;
 const contests=archiveDistrictContests(s,office,ballot,county,nk).sort((a,b)=>root.HistoryCore.compareResultRows(a,b,office));
 const legalScope=c=>c.scope_label?norm(c.scope_label):Array.isArray(c.scope_names)&&c.scope_names.length?c.scope_names.map(norm).join('、'):'';
 const labelFor=c=>(family.has(county)&&year<2010?norm(c.county_name)+' · ':'')+norm(c.district_name||'选区名称待核')+(legalScope(c)?'（'+legalScope(c)+'）':'')+(c.election_date?' · '+c.election_date:'');
 select.replaceChildren(new Option('请选择选区',''),...contests.map(c=>new Option(labelFor(c),c.contest_id)));
 if(contests.some(c=>c.contest_id===prior))select.value=prior;
 if(!contests.length){status.textContent='该县市、届次及票种没有已收录选区；不代表未举行。';return}
 const contest=contests.find(c=>c.contest_id===select.value);if(!contest){status.textContent='请选择当届选区。选区编号与范围按届次独立处理，不自动串联重划前后选区。';return}
 const actualCounty=norm(contest.county_name);
 status.textContent=displayCounty(actualCounty)+' · '+label(year,office)+' · '+ballotText(ballot)+' · '+norm(contest.district_name);
 const section=el('section',undefined,'observation-card');
 section.append(el('h3',norm(contest.district_name)),el('p','选举范围：'+(legalScope(contest)||'当届范围待核实'),'data-help'));
 if(!legalScope(contest)&&office==='legislative'){const index=root.HistoryCore.legislativeScopeIndex(s.rows||[],norm),scope=root.HistoryCore.legislativeScope(index,norm(contest.county_name),root.HistoryCore.districtNumber(contest.district_name));if(scope)section.append(el('p','已收录票表涉及地区（非完整法定范围证明）：'+scope,'data-help'))}
 if(contest.scope_geometry_note)section.append(el('p',norm(contest.scope_geometry_note),'data-help'));
 section.append(el('p','仅显示所选当届法定选区结果。选区重划、更名或历史边界未核实时，不按相同编号合并历届票数。','data-help'));
 const valid=contest.valid_votes,registered=contest.registered_voters,cast=contest.ballots_cast,ratio=finite(registered)&&registered>0&&finite(cast)&&cast<=registered?cast/registered*100:null;
 archiveHighlights(section,[{label:'选举人数',value:fmt(registered)},{label:'有效票',value:fmt(valid)},{label:'投票率',value:pct(ratio)},{label:'应选席次',value:fmt(contest.seats)}]);
 const records=root.HistoryQuery.candidates(s,office),groups=regionDetailGroups({...s,contests:[contest]},office,ballot,actualCounty,'',null,records,nk,v=>root.HistoryCore.districtNumber(v));
 const own=groups.flatMap(g=>g.rows),complete=finite(valid)&&valid>0&&own.length>0&&own.every(x=>finite(x.votes))&&own.reduce((a,x)=>a+x.votes,0)===valid;
 const detail=el('div');renderRegionDetails(detail,{office,y:year,ballot,entry:{complete},detailGroups:groups,scopeCounty:actualCounty,scopeTown:''},actualCounty,'');detail.lastElementChild?.remove();
 section.append(detail);const route=root.SiteRouting.format({mode:'history',office,year,county:actualCounty,electorate:ballot,contest:contest.contest_id,view:'candidates'});section.append(link('查看当届选区结果','',route));
 const download=el('button','导出当届选区 CSV','button quiet');download.type='button';download.onclick=()=>saveCSV([['届次','县市','票种','选区ID','选区名称','选举范围','候选人','政党','票数','得票率(%)','当选'],...own.map(x=>[year,actualCounty,ballotText(ballot),contest.contest_id,contest.district_name,contest.scope_label||contest.scope_names?.join('、')||'',x.name,x.party,x.votes??'',x.share??'',x.elected===true?'是':x.elected===false?'否':'待核'])],actualCounty+'-'+year+'-'+contest.district_name);section.append(download);host.append(section);
}
function seedRegion(county='',context={}){regionRun++;if(county||context.office||context.town){$('regionArchiveDistrictYear').value='';$('regionArchiveDistrict').replaceChildren(new Option('请选择选区',''))}const prior=$('regionArchiveCounty').value;fillRegions(county||(regionOpened?prior:root.History2022View?.routeSelection?.().county)||'');regionOpened=true;if(context.office&&Object.hasOwn(offices,context.office))$('regionArchiveOffice').value=context.office;syncRegionBallot();if(context.ballot&&[...regionBallot.options].some(o=>o.value===context.ballot))regionBallot.value=context.ballot;else if(context.office==='legislative'||context.office==='council')regionBallot.value='regional';syncDistrictControls();const town=$('regionArchiveTown'),match=[...town.options].find(o=>context.town&&nk(o.value)===nk(context.town))||[...town.options].find(o=>context.town&&o.value&&archiveTownKey(county||$('regionArchiveCounty').value,o.value,nk)===archiveTownKey(county||$('regionArchiveCounty').value,context.town,nk));if(context.town)town.value=match?.value||'';else if(county)town.value='';if(town.value&&$('regionArchiveOffice').value==='council')town.value='';$('regionArchiveResults').replaceChildren();$('regionArchiveStatus').textContent=context.town&&!match?'当届乡镇名称无法匹配现行查询范围，已选择县市。':'请选择县市，自动显示历届资料。';if($('regionArchiveCounty').value)$('regionArchiveForm').requestSubmit()}
async function openRegion(county='',context={}){if(sd.open)sd.close();await root.HistoryLoader.load();if(await root.HistoryObservation.openSection('archive'))seedRegion(county,context)}
root.HistoryDiscovery.openRegion=openRegion;
root.HistoryDiscovery.activateRegion=()=>{if(!regionOpened){const route=root.History2022View?.routeSelection?.()||{};seedRegion(route.county||'',{office:route.office,ballot:route.electorate})}};
$('regionArchiveOpen').onclick=()=>openArchiveFromNavigation(regionOpened,(route)=>route?openRegion(route.county||'',{office:route.office,ballot:route.electorate}):openRegion(),root.History2022View?.routeSelection?.()||{});$('regionArchiveCounty').onchange=()=>{fillTowns();syncDistrictControls()};const regionBallot=$('regionArchiveBallot');function syncRegionBallot(){const office=$('regionArchiveOffice').value,prior=regionBallot.value,choices=office==='council'?[['regional','区域'],['plains','平地少数民族'],['mountain','山地少数民族'],['indigenous','少数民族（合设）']]:[['regional','区域民代'],['plains','平地少数民族民代'],['mountain','山地少数民族民代'],['party','不分区政党票（2008年起）']];regionBallot.replaceChildren(...choices.map(([v,t])=>new Option(t,v)));if(choices.some(([v])=>v===prior))regionBallot.value=prior;$('regionArchiveBallotBox').hidden=!['legislative','council'].includes(office);fillTowns();syncDistrictControls()}$('regionArchiveOffice').onchange=syncRegionBallot;regionBallot.onchange=syncDistrictControls;$('regionArchiveDistrictYear').onchange=syncDistrictControls;syncRegionBallot();
$('siteSearchForm').onsubmit=async e=>{e.preventDefault();const run=++searchRun,active=()=>run===searchRun&&sd.open,host=$('siteSearchResults'),status=$('siteSearchStatus'),raw=$('siteSearchQuery').value.trim(),kind=$('siteSearchType').value,selected=$('siteSearchOffice').value;host.replaceChildren();if(!raw)return;rememberSearch(raw,kind,selected);status.textContent='正在载入历史搜索…';try{await root.HistoryLoader.load();if(!active())return;const q=parseQuery(raw,norm);if(selected!=='all'&&q.office&&selected!==q.office){status.textContent='关键词中的选举类别与所选类别不一致，请调整后查询。';return}const office=selected!=='all'?selected:q.office||'',os=office?[office]:Object.keys(searchOffices);
 let byResult=null;if(q.nature==='by-election'){const manifest=await root.HistoryLoader.loadByElectionData();if(!active())return;let presets=[];try{presets=PARTY_PRESETS.map(p=>[p.name,...(p.aliases||[])])}catch(e){}byResult=byElectionSearch(manifest,q,kind,os,norm,presets,root.HistoryByElectionCore.candidateRows);if(byResult.contests.length){heading(host,'补选场次');const wrap=el('div',undefined,'discovery-results');for(const c of byResult.contests){const route=searchResultRoutes(c).detail;wrap.append(link([c.date,displayCounty(c.county),c.district===c.county?'':c.district,searchOffices[c.office]+'补选'].filter(Boolean).join(' · '),c.status==='district-results'?'查看已收录票表':'场次已收录，票表待补',root.SiteRouting.format(route)))}host.append(wrap)}if(kind==='region'){status.textContent='找到 '+byResult.contests.length+' 场已收录补选；未收录不等于未举行。';return}}
if(!byResult&&(kind==='all'||kind==='region')&&(q.county||q.year||q.office)){heading(host,'地区与届次');const wrap=el('div',undefined,'discovery-results');if(q.county){const b=el('button','查看 '+displayCounty(q.county)+' 地区档案','discovery-link');b.type='button';b.onclick=()=>openRegion(q.county,{office});wrap.append(b)}for(const o of os){const ys=root.HistoryElectionCatalog.workspaceYears(o,root.HISTORY_2026_RESULTS_AVAILABLE===true),matches=q.year?ys.filter(y=>searchCycleMatches(q,y,o,root.HistoryLocal.cycleYear)):ys.slice(-1);for(const y of matches){if(q.county&&!(q.cycleYears||[q.year||y]).some(v=>countyMatches(q.county,v)))continue;if(root.HistoryElectionCatalog.entry(o,y,root.HISTORY_2026_RESULTS_AVAILABLE===true).map)wrap.append(link(label(y,o)+' '+searchOffices[o]+(q.county?' · '+displayCounty(q.county):''),'查看历史结果',hash(o,y,q.county)));else{const b=el('button',label(y,o)+' '+searchOffices[o]+' · 查看档案','discovery-link');b.type='button';b.onclick=()=>{sd.close();root.HistoryCoverage.openDialog({office:o,year:y})};wrap.append(b)}}}host.append(wrap);if(kind==='region'||!q.keyword){status.textContent='已显示匹配的历史查询入口。';return}}
if(kind==='region'){status.textContent='未识别地区或年份，请输入完整县市名称或四位年份。';return}
const keyword=q.keyword;
if(!byResult&&pd&&(kind==='party'||kind==='all')){let matched;try{matched=PARTY_PRESETS.find(p=>[p.name,...(p.aliases||[])].some(v=>nk(v)===nk(keyword)))}catch(e){}
 if(keyword&&(matched||kind==='party')){const b=el('button','查看政党档案：'+(matched?.name||keyword),'discovery-link');b.type='button';b.onclick=()=>openParty(matched?.name||keyword,{office:Object.hasOwn(offices,office)?office:'',county:q.county});host.append(b)}}
const tasks=byResult?[]:os.flatMap(o=>root.HistoryCandidateArchive.years(o,root.HISTORY_2026_RESULTS_AVAILABLE===true).filter(y=>searchCycleMatches(q,y,o,root.HistoryLocal.cycleYear,true)).map(y=>[o,y]));let presets=[];try{presets=PARTY_PRESETS.map(p=>[p.name,...(p.aliases||[])])}catch(e){}
const {out,fail}=await pool(tasks,active,async ([o,y])=>{const records=o==='president'?presidentSearchRecords(await load(o,y)):await root.HistoryCandidateArchive.records(o,y);return localSearchRows(records.map(r=>({...r,contest:r.contestId,routeYear:root.HistoryLocal.cycleYear(y,o)})),q,kind,norm,presets)},(d,total)=>status.textContent='已搜索 '+d+' / '+total+' 份档案…');if(!active())return;
const rows=(byResult?byResult.rows:out.flat()).sort((a,b)=>Number(nk(b.name)===nk(keyword))-Number(nk(a.name)===nk(keyword))||b.year-a.year||String(a.name||'').localeCompare(String(b.name||''),'zh-CN')||String(a.county||'').localeCompare(String(b.county||''),'zh-CN'));
status.textContent=byResult?'找到 '+byResult.contests.length+' 场已收录补选、'+rows.length+' 条候选人记录；未收录不等于未举行。':'找到 '+rows.length+' 条历史记录'+statusText(fail)+'。';if(!rows.length){if(!byResult?.contests.length)host.append(el('p','没有匹配记录，请调整关键词或类别。','search-empty'));return}
heading(host,'历史参选及政党记录');const wrap=el('div',undefined,'discovery-results search-result-grid');let shown=0;const more=el('button','显示更多','button quiet');more.type='button';
function page(){for(const r of rows.slice(shown,shown+40)){
 const routes=searchResultRoutes(r),card=el('article',undefined,'search-result-card');
 const top=el('div',undefined,'search-result-top'),title=el('strong',norm(String(r.name||'姓名待核').replaceAll('乾','\uE000')).replaceAll('\uE000','乾')),year=el('span',r.nature==='by-election'?r.date:r.office==='council'&&[1989,1990].includes(r.year)?String(r.year):label(r.routeYear,r.office),'search-result-year');top.append(title,year);
 const party=el('div',norm(searchPartyName(r.party)||'政党待核'),'search-result-party'),location=nationalSearchResult(r)&&!r.archiveOnly?'所有县市汇总':[displayCounty(r.county||''),r.district&&nk(r.district)!==nk(r.county)?norm(r.district):''].filter(Boolean).join(' · ');
 const meta=el('p',[searchOffices[r.office]+(r.nature==='by-election'?'补选':''),location,norm(r.sourceStatus||'')].filter(Boolean).join(' · '),'search-result-meta');
 const stat=el('div',undefined,'search-result-stat'),list=r.listCandidate&&nationalSearchResult(r)?listSearchInfo(r):null;stat.append(el('strong',list?list.main:r.listCandidate?'名单候选人':fmt(r.votes)+'票'),el('span',list?list.secondary:r.listCandidate?'无个人得票':pct(r.share)));
 const statusLabel=r.ballot==='party'&&!r.listCandidate?'政党票':r.elected===true?'当选':r.elected===false?'未当选':'当选待核';
 const outcome=el('span',r.elected===true?undefined:statusLabel,'search-result-outcome');if(r.elected===true){const img=el('img',undefined,'spectrum-elected-mark');img.src='assets/elected-mark.png';img.alt='当选';img.title='当选';outcome.append(img);outcome.classList.add('is-elected')}
 const actions=el('div',undefined,'search-result-actions');
 const detail=link('查看结果','',root.SiteRouting.format(routes.detail));detail.className='button quiet search-result-action';detail.querySelector('small')?.remove();detail.setAttribute('aria-label','查看 '+r.name+' '+r.year+'年选举结果');
 const map=link('查看地图','',root.SiteRouting.format(routes.map));map.className='button quiet search-result-action';map.querySelector('small')?.remove();map.setAttribute('aria-label','查看 '+r.name+' '+r.year+'年地图');
 if(r.archiveOnly){const a=el('button','查看当届档案与核验','button quiet search-result-action');a.type='button';a.onclick=()=>{sd.close();root.HistoryCoverage.openDialog({office:r.office,year:r.year})};actions.append(a)}else actions.append(detail,map);
 card.append(top,party,meta,stat);if(list)card.append(el('p',list.context,'search-result-meta'));
 if(finite(r.share)&&r.share<=100&&!r.listCandidate){const track=el('div',undefined,'search-result-track'),fill=el('span');fill.style.width=r.share+'%';let color;try{color=PARTY_PRESETS.find(p=>nk(p.name)===nk(r.party))?.color}catch{}if(/^#[0-9a-f]{6}$/i.test(color||''))fill.style.backgroundColor=color;track.append(fill);track.setAttribute('aria-hidden','true');card.append(track)}
 card.append(outcome,actions);wrap.append(card);
}shown+=40;more.hidden=shown>=rows.length}
host.append(wrap,more);more.onclick=page;page();
}catch(e){if(active())status.textContent='查询失败：'+e.message}};
$('regionArchiveForm').onsubmit=async e=>{e.preventDefault();const run=++regionRun,active=()=>run===regionRun,host=$('regionArchiveResults'),status=$('regionArchiveStatus'),county=$('regionArchiveCounty').value,town=$('regionArchiveTown').value,o=$('regionArchiveOffice').value,selectedBallot=['legislative','council'].includes(o)?regionBallot.value:'regional';host.replaceChildren();if(!county){status.textContent='请选择县市，自动显示历届资料。';return}status.textContent='正在载入地区档案…';try{await root.HistoryLoader.load();if(!active())return;const districtYear=Number($('regionArchiveDistrictYear').value);if(districtYear&&(o==='council'||o==='legislative'&&selectedBallot==='regional')){await renderDistrictArchive(host,status,county,o,selectedBallot,districtYear,active);return}const os=(o==='all'?Object.keys(offices):[o]).filter(x=>!town||['mayor','president','township','legislative'].includes(x)),tasks=os.flatMap(x=>years(x).filter(y=>archiveCountyCandidates(county,town,y).length&&(x!=='legislative'||selectedBallot!=='party'||y>=2008)).map(y=>[x,y]));if(!tasks.length){status.textContent='当前范围没有适用届次。乡镇查询支持已通过对账的县市长、乡镇市区长、台湾地区领导人及立法机构各类民代票。';return}
const {out:groups,fail}=await pool(tasks,active,async ([office,y])=>{const s=await load(office,y),ballot=office==='legislative'?selectedBallot:office==='council'?(o==='council'?selectedBallot:'regional'):'all',C=root.HistoryCompare;if(office==='legislative')await root.HistoryLegislativeTurnout.load(y).catch(()=>null);const base=regionSummary(s,office,ballot,town),summary=C.legislativeProfiles(office==='legislative'?{...base,all:{...base.all},counties:new Map([...base.counties].map(([k,v])=>[k,{...v}]))}:base,root.HistoryLegislativeTurnout);const scopes=regionArchiveScopes(s,summary,county,town,y,office,nk);return (scopes.length?scopes:town?[null]:[]).map(scope=>{const scopeCounty=scope?.county??null,scopeTown=scope?.town??'';const key=scope?scopeTown?scopeCounty+'|'+scopeTown:scopeCounty:'';const entry=scope?(summary.counties.get(key)||[...summary.counties].find(([k])=>nk(k)===nk(key))?.[1]):null;const electedRecords=(!town&&office==='mayor'||town&&office==='township')?root.HistoryQuery.candidates(s,office).filter(r=>nk(r.county)===nk(scopeCounty)&&(!town||nk(r.district)===nk(scopeTown))&&r.elected===true):[];const elected=electedRecords.map(r=>r.name+'（'+r.party+'）').join('、');let detailGroups=[];try{if(scope)detailGroups=regionDetailGroups(s,office,ballot,scopeCounty,scopeTown,entry,root.HistoryQuery.candidates(s,office),nk,v=>root.HistoryCore.districtNumber(v))}catch(e){}return {office,y,ballot,label:label(y,office),actualYearLabel:scope?archiveActualYearLabel(s,office,scopeCounty,scopeTown,ballot,label(y,office),nk):'年份待核',entry,elected,electedRecords,detailGroups,scopeCounty,scopeTown}})},(d,total)=>status.textContent='已查询 '+d+' / '+total+' 届资料…');if(!active())return;const out=groups.flat();
status.textContent=displayCounty(county)+(town?' · '+town:'')+'：'+out.filter(r=>r.entry?.complete).length+' 条当届行政区结果可核实'+statusText(fail)+'。'+(town?' 乡镇按当届行政区名称追溯，同类票种比较；缺档保留，区域民代为当地得票，不分摊席次。':' 议员及民代按所选票种（全部类别时默认区域），合并前后分开。');
archiveHighlights(host,[{label:'可核实结果',value:String(out.filter(r=>r.entry?.complete).length)+' 条',context:'按所选类别与当届行政区'},{label:'已返回档案',value:String(out.length)+' 条',context:new Set(out.map(r=>r.office+'|'+r.y)).size+' 个类别届次，含不完整档案'},{label:'读取失败',value:String(fail.length)+' 届',context:'与未举行、资料缺失分别处理'}]);
const download=el('button','导出地区档案 CSV','button quiet');download.type='button';download.onclick=()=>saveCSV(archiveCSV(out,county,town),[displayCounty(county),town,'地区选举档案'].filter(Boolean).join('-'));host.append(download);
 for(const office of os){
 const rows=out.filter(r=>r.office===office).sort((a,b)=>b.y-a.y);if(!rows.length)continue;
 heading(host,offices[office]+(office==='council'||office==='legislative'?'（'+ballotText(rows[0].ballot)+'）':''));
 const wrap=el('div',undefined,'discovery-table-wrap');wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',offices[office]+'历届结果表');
 const t=el('table',undefined,'history-candidate-table'),h=el('thead'),tr=el('tr');
 for(const v of ['届次','行政区口径','当选／领先政党','有效票','投票率','查看'])tr.append(el('th',v));h.append(tr);t.append(h);
 const body=el('tbody');
 for(const [i,r] of rows.entries()){
  const x=r.entry,tr=el('tr'),lead=x?.leader?.join('、')||'—';
  for(const v of [label(r.y,office),archiveScopeLabel(r,county,town),x?.complete?r.elected||lead:root.HistoryCompare.metricState(x,''),fmt(x?.valid),pct(x?.profile?.turnout)])tr.append(el('td',v));
  const td=el('td'),button=el('button','查看详情','button quiet'),detail=el('tr'),panel=el('td');panel.colSpan=6;detail.append(panel);detail.hidden=true;
  button.type='button';button.setAttribute('aria-expanded','false');let rendered=false;
  const toggle=open=>{detail.hidden=!open;button.setAttribute('aria-expanded',String(open));button.textContent=open?'收起详情':'查看详情';if(open&&!rendered){renderRegionDetails(panel,r,county,town);rendered=true}};
  button.onclick=()=>toggle(detail.hidden);td.append(button);tr.append(td);body.append(tr,detail);
  if(i===0&&r.detailGroups?.length)toggle(true);
 }
 t.append(body);wrap.append(t);host.append(wrap);archiveCharts(host,rows,county,town,active)
}
}catch(e){if(active())status.textContent='查询失败：'+e.message}};

const pa=$('partyArchiveName'),po=$('partyArchiveOffice'),pb=$('partyArchiveBallot'),pc=$('partyArchiveCounty'),pr=$('partyArchiveResults'),ps=$('partyArchiveStatus');
let partyNamesPromise=null;
function updateBallot(){
 const list=po.value==='legislative'?[['regional','区域'],['party','不分区政党票（2008年起）'],['plains','平地少数民族'],['mountain','山地少数民族']]:po.value==='council'?[['regional','区域'],['plains','平地少数民族'],['mountain','山地少数民族'],['indigenous','少数民族（合设）']]:[['all','全部类型']];
 const prior=pb.value;pb.replaceChildren(...list.map(([v,t])=>new Option(t,v)));if(list.some(([v])=>v===prior))pb.value=prior;pb.parentElement.hidden=list.length===1;
 for(const option of pc.options)option.disabled=false;
 if(pc.selectedOptions[0]?.disabled)pc.value='';
}
let partyMenuRequest=0;
const partyOptions=new Map(),partyPanel=$('partyArchiveNames'),partyToggle=$('partyArchiveToggle'),partyPreview=$('partyArchiveLogo');
const formerPartyNames={
 '台湾绿党':['绿党','绿色本土清新党'],'台湾团结联盟':['台联党'],'台湾基进':['基进党'],
 '台湾SoR无法党':['台湾双语无法党'],'大爱宪改':['制宪联盟','大爱宪改联盟'],'台湾照生党':['台湾革命党']
};
function canonicalParty(value){
 return archivePartyIdentity(value,root.HistoryCore,PARTY_PRESETS,norm);
}
function partyImage(name,preset){
 try{return (preset&&(SOURCED_PARTY_LOGOS_BY_ID[preset.id]||PARTY_LOGOS[preset.id]))||
  [name,...(formerPartyNames[name]||[]),...(preset?.aliases||[])].map(x=>SOURCED_PARTY_LOGOS_BY_NAME[x]||Object.entries(SOURCED_PARTY_LOGOS_BY_NAME).find(([k])=>nk(root.HistoryCore.partyIdentity(norm(k)))===nk(root.HistoryCore.partyIdentity(norm(x))))?.[1]).find(Boolean)||''}catch(e){return ''}
}
function showPartyPreview(){
 const p=partyOptions.get(nk(canonicalParty(pa.value)));
 partyPreview.hidden=!p?.logo;if(p?.logo)partyPreview.src=p.logo;else partyPreview.removeAttribute('src');
}
function closePartyChoices(){partyMenuRequest++;partyPanel.hidden=true;pa.setAttribute('aria-expanded','false');partyToggle.setAttribute('aria-expanded','false')}
function renderPartyChoices(query=''){
 const q=nk(query),list=[...partyOptions.values()].filter(p=>!q||[p.name,...p.aliases].some(x=>nk(x).includes(q)));
 partyPanel.replaceChildren();for(const p of list){
  const b=el('button');b.type='button';const img=p.logo?el('img'):el('span',undefined,'spectrum-party-placeholder');if(p.logo){img.src=p.logo;img.alt=''}
  const label=el('span',p.name);if(p.former.length)label.append(el('small','（'+p.former.join('、')+'）'));
  b.append(img,label);b.onclick=()=>{pa.value=p.name;pa.dispatchEvent(new Event('input',{bubbles:true}));closePartyChoices();showPartyPreview();pa.focus();closePartyChoices()};partyPanel.append(b)
 }
 if(!list.length)partyPanel.append(el('p','没有匹配政党','data-help'));
 partyPanel.hidden=false;pa.setAttribute('aria-expanded','true');partyToggle.setAttribute('aria-expanded','true');
}
async function partyChoices(){
 if(!partyNamesPromise)partyNamesPromise=(async()=>{
  const names=new Set(PARTY_PRESETS.filter(p=>!['gray','red'].includes(p.id)).map(p=>p.name));
  try{const res=await fetch('reports/coverage-audit.json',{cache:'no-cache'});if(!res.ok)throw Error('audit');const a=await res.json();for(const r of [...(a.top_archive_parties||[]),...(a.priority_party_inventory||[])])if(r.name&&!/^(无党籍|连署|其他政党|政党资料缺失)/.test(r.name))names.add(r.name)}catch(e){}
  await root.HistoryLoader.load();
  for(const raw of names){
   const name=canonicalParty(raw),key=nk(name);if(!name||/^(无党籍|连署|其他政党|政党资料缺失|待核)$/.test(name))continue;
   const preset=PARTY_PRESETS.find(p=>nk(canonicalParty(p.name))===key),former=formerPartyNames[name]||[];
   const entry=partyOptions.get(key)||{name,former,aliases:[...former,...(preset?.aliases||[])],logo:partyImage(name,preset)};
   if(!entry.aliases.includes(raw))entry.aliases.push(raw);partyOptions.set(key,entry);
  }
  const sorted=[...partyOptions.values()].sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));partyOptions.clear();for(const p of sorted)partyOptions.set(nk(p.name),p);
  return sorted.map(p=>p.name)
 })();
 return partyNamesPromise
}
if(pd){
 const openChoices=async q=>{const request=++partyMenuRequest;try{await partyChoices();if(request===partyMenuRequest&&!pd.hidden&&document.activeElement&&pd.contains(document.activeElement))renderPartyChoices(q)}catch(e){}};
 pa.addEventListener('focus',()=>openChoices(pa.value));pa.addEventListener('input',()=>{partyPreview.hidden=true;openChoices(pa.value)});
 partyToggle.onclick=()=>{if(partyPanel.hidden)openChoices('');else closePartyChoices()};
 pa.addEventListener('keydown',e=>{if(e.key==='Escape'){closePartyChoices();e.stopPropagation()}else if(e.key==='ArrowDown'&&!partyPanel.hidden){e.preventDefault();partyPanel.querySelector('button')?.focus()}});
 partyPanel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closePartyChoices();pa.focus();closePartyChoices()}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const buttons=[...partyPanel.querySelectorAll('button')],i=buttons.indexOf(document.activeElement);buttons[Math.max(0,Math.min(buttons.length-1,i+(e.key==='ArrowDown'?1:-1)))]?.focus()}});
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('.spectrum-party-field'))closePartyChoices()});
}
function seedParty(name='',context={}){
 if(!pd)return;const resume=partyOpened&&partySubmitted&&!name&&pa.value.trim();partyOpened=true;partyRun++;pr.replaceChildren();ps.textContent='选择政党、选举类别和统计范围后查询。';if(name)pa.value=name;
 if(pc.options.length<=1)pc.replaceChildren(new Option('已收录地区汇总',''),...counties.map(c=>new Option(displayCounty(c),c)));
 if(context.office&&Object.hasOwn(offices,context.office))po.value=context.office;
 if(context.county!==undefined)pc.value=counties.includes(context.county)?context.county:'';
 updateBallot();if(context.ballot&&[...pb.options].some(x=>x.value===context.ballot)){pb.value=context.ballot;updateBallot()}
 partyChoices().then(showPartyPreview).catch(()=>{});if(name||resume)$('partyArchiveForm').requestSubmit()
}
async function openParty(name='',context={}){if(sd.open)sd.close();await root.HistoryLoader.load();if(await root.HistoryObservation.openSection('partyArchive'))seedParty(name,context)}
root.HistoryDiscovery.openParty=openParty;
root.HistoryDiscovery.activateParty=()=>{if(!partyOpened){const route=root.History2022View?.routeSelection?.()||{};seedParty('',{office:route.office,ballot:route.electorate,county:route.county||''})}};
function dirty(form,results,status,cancel){form.addEventListener('input',e=>{if(!e.target.matches('input,select'))return;cancel();results.replaceChildren();status.textContent='查询条件已更新，点击查询查看结果。'})}
dirty($('siteSearchForm'),$('siteSearchResults'),$('siteSearchStatus'),()=>searchRun++);
// Select changes bubble after the county/office handlers have updated dependent choices.
$('regionArchiveForm').addEventListener('change',e=>{
 if(rd.hidden||!e.target.matches('select'))return;
 if(!$('regionArchiveCounty').value){regionRun++;$('regionArchiveResults').replaceChildren();$('regionArchiveStatus').textContent='请选择县市，自动显示历届资料。';return}
 $('regionArchiveForm').requestSubmit();
});
if(pd)dirty($('partyArchiveForm'),pr,ps,()=>{partyRun++;partySubmitted=false});

if(pd){
 po.onchange=pb.onchange=updateBallot;
 $('partyArchiveForm').onsubmit=async e=>{
 e.preventDefault();partySubmitted=true;const run=++partyRun,active=()=>run===partyRun,office=po.value,ballot=pb.value,county=pc.value;let name=pa.value.trim();pr.replaceChildren();if(!name)return;ps.textContent='正在读取历史档案…';
 try{
  const names=await partyChoices();if(!active())return;const canonical=canonicalParty(name),exact=names.find(p=>nk(p)===nk(canonical));name=exact||canonical||name;pa.value=name;closePartyChoices();showPartyPreview();
  await root.HistoryLoader.load();if(!active())return;
  const C=root.HistoryObservationCore,H=root.HistoryCompare,ys=[...years(office)].filter(y=>(!county||countyMatches(county,y))&&(ballot!=='party'||y>=2008)).sort((a,b)=>a-b);
  const tasks=ys.map(y=>[office,y]),{out,fail}=await pool(tasks,active,async ([o,y])=>{
   const s=await load(o,y);let m;
   if(o==='legislative'&&ballot==='party'&&!county)m=C.listModel(root.HistoryLegislativeParty.build(y,s),root.HistoryLegislativeParty.nominationCount(y));
   else if(o==='legislative'&&ballot==='party'&&county){
    // County party ballots never carry seats. Validate the sum of county party votes against the verified official all-area list first.
    const summary=H.summarize(s,o,ballot,norm),official=C.listModel(root.HistoryLegislativeParty.build(y,s)),x=summary.counties.get(county);
    const totals=new Map();for(const entry of summary.counties.values())if(entry.complete)for(const [p,v] of Object.entries(entry.parties))totals.set(p,(totals.get(p)||0)+v.votes);
    const verified=summary.all.complete&&finite(official.votes)&&summary.all.valid===official.votes&&official.parties.every(p=>totals.get(p.party)===p.votes)&&totals.size===official.parties.length;
    m=verified&&x?.complete?{votes:x.valid,seats:null,parties:Object.entries(x.parties).map(([party,v])=>({party,...v}))}:{votes:null,seats:null,parties:[]}
   }else if(o==='legislative'&&county&&['plains','mountain'].includes(ballot)){
    const summary=H.summarize(s,o,ballot,norm),x=summary.counties.get(county)||[...summary.counties].find(([k])=>nk(k)===nk(county))?.[1];
    m=x?.complete?{votes:x.valid,seats:null,parties:Object.entries(x.parties).map(([party,v])=>({party,...v}))}:{votes:null,seats:null,parties:[]};
   }else m=C.model(s,o,ballot,county,norm,true);
   if(o==='president'&&!county&&finite(s.national?.valid_votes)&&s.national.valid_votes!==m.votes)m={votes:null,seats:null,parties:m.parties};
   return {office:o,ballot,y,label:county?archiveActualYearLabel(s,o,county,'',ballot,label(y,o),nk):label(y,o),...partyArchiveRecord(m,name,norm,PARTY_PRESETS)}
  },(done,total)=>ps.textContent='已查询 '+done+' / '+total+' 届…');if(!active())return;
  const rows=[...out,...fail.map(([o,y])=>({office:o,ballot,y,label:county&&label(y,o).includes('/')?'年份待核':label(y,o),status:'读取失败',votes:null,share:null,seats:null,seatShare:null}))].sort((a,b)=>a.y-b.y);
  ps.textContent=name+' · '+offices[office]+' · '+(county?displayCounty(county):'已收录地区汇总')+'：'+rows.filter(r=>r.status==='已收录').length+' 届有可用指标。';
  const note=el('p','同一政党按已核实身份合并查询，原始档案保留当届党名；未见参选记录、缺档及不适用指标均留空。汇总仅指已收录档案，不保证早期缺档地区已齐全。县市合并前后分开呈现。','data-help');pr.append(note);
  const records=[];
  for(const [field,title,format] of [['share','已收录最高得票率',pct],['votes','已收录最高得票数',fmt],['seats','已收录最多当选席次',fmt]]){
   const valid=rows.filter(r=>finite(r[field]));if(!valid.length)continue;const max=Math.max(...valid.map(r=>r[field]));records.push({label:title,value:format(max),context:valid.filter(r=>r[field]===max).map(r=>r.label).join('、')});
  }
    for(const [field,title] of [['candidates','已核实累计参选人次'],['seats','已核实累计当选人次']]){
   const applicable=rows.filter(r=>finite(r[field]));if(!applicable.length)continue;
   const count=applicable.reduce((sum,r)=>sum+r[field],0),unknown=rows.filter(r=>r.status!=='未见参选记录'&&!finite(r[field])).length;
   records.push({label:title,value:fmt(count),context:applicable.length+' 届有数据'+(unknown?'；另 '+unknown+' 届不可核实或不适用':'')});
  }
  archiveHighlights(pr,records);
  if(county){const region=el('button','查看地区档案','button quiet');region.type='button';region.onclick=()=>openRegion(county,{office,ballot});pr.append(region)}
  const dl=el('button','导出 CSV','button quiet');dl.type='button';dl.onclick=()=>saveCSV(partyArchiveCSV(rows,name,county),name+'-'+offices[office]+'-政党档案');pr.append(dl);
  const wrap=el('div',undefined,'discovery-table-wrap'),table=el('table',undefined,'history-candidate-table'),head=el('thead'),hr=el('tr'),body=el('tbody');wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label',name+'历届选举结果表');
  for(const v of ['届次','行政区口径','得票数','得票率','候选人数','当选席次','席次率','资料状态','查看'])hr.append(el('th',v));head.append(hr);table.append(head,body);
  function route(row){const route=hash(office,row.y,county,{view:'map',...(['legislative','council'].includes(office)?{electorate:ballot}:{})});const a=el('a','查看结果');a.href=route;a.onclick=e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;if(root.location.hash===a.hash){e.preventDefault();root.SiteWorkspaceCategories.openHistory(root.SiteRouting.parse(a.hash)).then(()=>root.dispatchEvent(new Event('site-route-change')))}};return a}
  for(const row of [...rows].reverse()){const tr=el('tr');for(const v of [row.label,partition(county,row.y)||'当届范围',fmt(row.votes),pct(row.share),fmt(row.candidates),fmt(row.seats),pct(row.seatShare),row.status])tr.append(el('td',v));const td=el('td');td.append(route(row));tr.append(td);body.append(tr)}wrap.append(table);pr.append(wrap);
  const metric=el('select'),controls=el('div',undefined,'observation-toolbar'),chartHost=el('div',undefined,'region-trend-output'),readout=el('div',undefined,'observation-detail');chartHost.dataset.trendSeriesScope='party-archive';
  const metrics=[['share','得票率'],['votes','得票数'],['candidates','候选人数'],['seats','当选席次'],['seatShare','席次率']].filter(([k])=>rows.some(row=>finite(row[k])));
  if(!metrics.length)return;metric.replaceChildren(...metrics.map(([k,v])=>new Option(v,k)));const ml=el('label',undefined,'observation-filter');ml.append(el('span','趋势指标'),metric);controls.append(ml);pr.append(controls,chartHost,readout);await root.HistoryLoader.loadTrends();if(!active())return;
  const engine=root.HistoryTrendCharts;function draw(){if(!active())return;chartHost.replaceChildren();readout.replaceChildren();const kind=metric.value,isPct=kind==='share'||kind==='seatShare',max=Math.max(1,...rows.map(r=>r[kind]).filter(finite));const split=archiveSections(rows.map(r=>({...r,year:r.y,complete:r.status==='已收录'||r.status==='未见参选记录',scopeSeries:partition(county,r.y),scopeLabel:partition(county,r.y)})));
   for(const section of split){if(!section.rows.some(r=>finite(r[kind])))continue;const title=[name,offices[office],ballotText(ballot),county?displayCounty(county):'已收录地区汇总',metrics.find(x=>x[0]===kind)[1],section.label].filter(Boolean).join(' · ');
    const graph=engine.chart(section.rows,[{name,color:engine.color(name),get:r=>r[kind]}],title,{pct:isPct,integer:!isPct,axisMax:max,hiddenSeries:new Set(),onPoint:(row,summary)=>{readout.replaceChildren(el('strong',summary),route(row))}});
    chartHost.append(engine.card(title,'',graph,title,{prefix:'政党档案',office:offices[office],status:ps}))
   }
  }metric.onchange=draw;draw();
 }catch(e){if(active())ps.textContent='查询失败：'+e.message}
 };
}

})(typeof window==='undefined'?globalThis:window);
