(function(root){
 'use strict';
  // Apply publication wording at CSV serialization time only; archive data and IDs remain unchanged.
  const csvSimplify=root.OpenCC?.Converter?root.OpenCC.Converter({from:'t',to:'cn'}):text=>String(text);
  const protectedHistoricalNames=new Set(['魏耀乾','李乾龙','陈民乾','米甘幹．理佛克']);
  const exportedWording=value=>{const raw=String(value??'');const text=protectedHistoricalNames.has(raw)?raw:csvSimplify(raw);return (typeof module!=='undefined'&&module.exports?require('./news-wording.js'):root.XinhuaWording)?.normalize(text)||text};
  const csvPercent=value=>{if(value===null||value===undefined||String(value).trim()==='')return '';const number=Number(String(value).trim().replace(/%$/,''));return Number.isFinite(number)?(Math.round((number+1e-9)*100)/100).toFixed(2)+'%':''};
  const csvCell=value=>{let text=exportedWording(value);if(/^[=+@\t\r-]/.test(text))text="'"+text;return '"'+text.replace(/"/g,'""')+'"'};
 const OFFICES=new Set(["president","legislative","mayor","council","township","governor","provincial-council","national-assembly"]);
 const PRESIDENT_YEARS=[1996,2000,2004,2008,2012,2016,2020,2024];
 const Local=typeof module!=='undefined'&&module.exports?require('./history-local.js'):null;
 const displayYear=(year,office,separator)=> (root.HistoryLocal||Local)?.yearLabel(year,office,separator)||String(year);
 const Catalog=typeof module!=='undefined'&&module.exports?require('./history-election-catalog.js'):root.HistoryElectionCatalog;
 const yearsForOffice=office=>Catalog.mapYears(office,root.HISTORY_2026_RESULTS_AVAILABLE===true);
 const Core=typeof module!=='undefined'&&module.exports?require('./history-core.js'):root.HistoryCore;
 const VIEWS=new Set(['map','candidates','overview','trends']);
 const ELECTORATES=new Set(['all','regional','minority']);
 const mainBallot=id=>['plains','mountain','indigenous'].includes(id)?'minority':id;
 const METRICS={'provincial-council':new Set(['party','candidate','seats','share','votes']),'national-assembly':new Set(['party','share','votes']),mayor:new Set(['party','share','votes']),president:new Set(['party','share','votes']),governor:new Set(['party','share','votes']),legislative:new Set(['party','candidate','elected','seats','share','votes']),council:new Set(['party','seats','share','votes']),township:new Set(['party','share','votes'])};
 const labels={regional:'区域议员',plains:'平地少数民族议员',mountain:'山地少数民族议员',indigenous:'少数民族（合设）'};
 const legislativeBallotLabel=(year,electorate)=>{
  const key=String(electorate||'').replace(/^legislative:\d{4}:/,'');
  return root.HistoryLegislative?.ballots(Number(year)).find(item=>item.value===key)?.label||
   ({regional:'区域民代',plains:'平地少数民族民代',mountain:'山地少数民族民代',party:'不分区民代'}[key]||'立法机构民代');
 };
 const readableElectionName=(value,year=2024)=>{
  const raw=String(value||''),match=/^legislative:(\d{4}):(regional|plains|mountain|party)$/.exec(raw);
  return match?match[1]+'年立法机构民代选举 · '+legislativeBallotLabel(Number(match[1]),match[2]):raw;
 };
 const countKnown=n=>Number.isSafeInteger(n)&&n>=0;
 const rate=(valid,cast,invalid)=>!countKnown(valid)?null:countKnown(cast)?(cast>0&&valid<=cast&&(!countKnown(invalid)||valid+invalid===cast)?valid/cast*100:null):countKnown(invalid)&&valid+invalid>0?valid/(valid+invalid)*100:null;
 const levelOptions=(office,year=2024,electorate='regional',county='')=>office==='provincial-council'?(county?[['district','县市（选区）'],['town','乡镇市区']]:[['county','县市'],['town','乡镇市区']]):office==='national-assembly'?(Number(year)===1996?(county?[['district','选举区'],['town','乡镇市区']]:[['county','县市'],['town','乡镇市区']]):[['county','县市'],['town','乡镇市区']]):office==='legislative'?((root.HistoryLegislative||(typeof module!=='undefined'&&module.exports?require('./history-legislative.js'):null))?.levels(year,electorate)||[['district','选举区']]):['mayor','president','governor'].includes(office)?[['county','县市'],['town','乡镇市区']]:office==='council'?[['district','选举区'],['county','县市'],['town','乡镇市区']]:[['town','乡镇市区'],['county','县市']];
 const electorateOptions=(office,year=2024)=>office==='national-assembly'?(Number(year)===1996?[['regional','区域代表']]:[['party','名单票']]):office==='legislative'?(root.HistoryLegislative?.ballots(year)||[]).map(item=>[item.value,item.label]):office==='council'?[['all','全部类型'],['regional','区域议员'],['minority','少数民族']]:[['regional','选举']];
 function normalizeSelection(input={},years=null){
  const office=OFFICES.has(input.office)?input.office:'mayor';
  const available=(years||yearsForOffice(office)).map(Number).filter(Number.isFinite);
  const requested=(root.HistoryLocal||Local).cycleYear(Number(input.year),office);
  const year=available.includes(requested)?requested:(office==='provincial-council'?1994:office==='national-assembly'?2005:office==='governor'?1994:office==='president'||office==='legislative'?2024:2022);
  const requestedElectorate=office==='legislative'&&year<2008&&mainBallot(input.electorate)==='party'?'all':['all','regional','minority','party'].includes(mainBallot(input.electorate))?mainBallot(input.electorate):office==='legislative'?'all':'regional';
  const allowedLevels=levelOptions(office,year,requestedElectorate,input.county).map(item=>item[0]);
  const defaultLevel=allowedLevels[0];
  const level=allowedLevels.includes(input.level)?input.level:defaultLevel;
  const electorate=office==='national-assembly'?(year===1996?'regional':'party'):office==='legislative'?requestedElectorate:office==='council'?(ELECTORATES.has(mainBallot(input.electorate))?mainBallot(input.electorate):'all'):'regional';
  const requestedMetric=input.metric==='vote'?'share':input.metric;
  const metric=(METRICS[office].has(requestedMetric)||office==='national-assembly'&&year===1996&&['candidate','seats'].includes(requestedMetric))&&!(level==='town'&&requestedMetric==='seats')?requestedMetric:'party';
  const view=VIEWS.has(input.view)?input.view:'candidates';
  return{year,office,electorate,county:String(input.county||''),level,metric,candidate:String(input.candidate||''),party:String(input.party||''),view};
 }
 function turnoutCards(overview={},selection={}){
  const groups=Array.isArray(overview.turnoutGroups)?overview.turnoutGroups:[];
  const visible=groups;
  return visible.map(group=>({
   electorate:group.electorate,
   title:['mayor','president','governor'].includes(selection.office)?'投票统计':group.title|| (selection.office==='national-assembly'?(Number(selection.year)===1996?'区域代表':'名单票'):selection.office==='legislative'?legislativeBallotLabel(selection.year,group.electorate):
    selection.office==='council'?(labels[group.electorate]||'其他议员'):
    selection.office==='township'?(group.electorate==='mountain'?'山地原住民区长':group.electorate==='plains'?'乡镇市长（平地类别）':'乡镇市长'):'投票统计'),
   ...(group.partial&&Object.keys(group.partial).length?{partial:group.partial}:{}),
   registeredVoters:group.registeredVoters??null,
   ballotsCast:group.ballotsCast??null,
   validVotes:group.validVotes??null,
   invalidVotes:group.invalidVotes??null,
   turnout:group.turnout??null,
   validRate:rate(group.validVotes,group.ballotsCast,group.invalidVotes)
  }));
 }

 // Source-backed geographic scope. Town-level mayor/presidential files have
 // candidate vote totals only; do not manufacture registration or turnout.
 // Governor is one province-wide legal contest. Reporting regions never become contests.
 // Only use explicit and unique focus; never silently pick the first district.
 function focusedOverviewTarget(indexed,selection={},controls={}){
  const county=controls.county||selection.county||'',scale=controls.scale||selection.level||'',
   focus=controls.focus||'',townFocus=controls.townFocus||'',office=selection.office;
  if(!county||scale==='national')return{scope:'all',county:'',area:''};
  const fallback={scope:'county',county,area:''};
  if(!indexed||(!focus&&!townFocus))return fallback;
  const level=scale==='town'?'town':scale==='district'&&['council','legislative','national-assembly'].includes(office)?'district':'';
  if(!level)return fallback;
  const choices=overviewRegionChoices(indexed,{...selection,county,scope:level,towns:controls.towns||[]}).areas;
  const districtKey=focus.startsWith('district:')?focus.slice(9):'';
  let matches=[];
  if(level==='district'&&focus){
   matches=choices.filter(a=>{
    const c=indexed.contestsById?.get(a.value);
    if(a.value===focus)return true;
    if(districtKey)return !!c&&Core.identity(c.electorate)+'|'+c.district_name===districtKey;
    return !!c&&c.district_name===focus||a.label===focus;
   });
   if(!matches.length&&office==='legislative'&&Core.districtNumber(focus))matches=choices.filter(a=>Core.districtNumber(a.label)===Core.districtNumber(focus));
  }else if(level==='town'){
   const name=townFocus||(!districtKey?focus:'');
   if(!name)return fallback;
   matches=choices.filter(a=>a.value===name||a.label===name||
    a.value.startsWith('town:'+name+'|')&&(!districtKey||a.value.slice(5).split('|').slice(1).join('|')===districtKey));
  }
  return matches.length===1?{scope:level,county,area:matches[0].value}:fallback;
 }
 function governorChoices(snapshot,selection={},normalize=String){
  if(!snapshot||snapshot.office!=='governor'||Number(selection.year)!==1994)return{counties:[],areas:[]};
  const counties=snapshot.countyProfiles.map(p=>normalize(p.county)).sort((a,b)=>Core.compareResultRows({county_name:a},{county_name:b},'mayor'));
  const areas=snapshot.townProfiles.filter(p=>normalize(p.county)===selection.county).map(p=>normalize(p.town));
  // Display the same combined feature as the shared historical map; source rows stay separate.
  const normalized=[...new Set(areas.map(t=>selection.county==='台南市'&&['中区','西区'].includes(t)?'中区、西区（合并）':t))];
  return {counties,areas:normalized.sort((a,b)=>a.localeCompare(b,'zh')).map(t=>({value:t,label:t}))};
 }
 function governorRegionData(indexed,selection={},normalize=String){
  const s=indexed?.snapshot;if(!s||s.office!=='governor'||Number(selection.year)!==1994)return null;
  const scope=['all','county','town'].includes(selection.scope)?selection.scope:'all',county=selection.county||'',area=selection.area||'';
  const p=scope==='all'?s.national:scope==='county'?s.countyProfiles.find(x=>normalize(x.county)===county):null;
  const towns=scope==='town'?s.townProfiles.filter(x=>normalize(x.county)===county&&(!area||normalize(x.town)===area||county==='台南市'&&area==='中区、西区（合并）'&&['中区','西区'].includes(normalize(x.town)))):[];
  if(!p&&!towns.length)return null;
  const profile=p||Object.fromEntries(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(f=>[f,towns.reduce((n,t)=>n+t[f],0)]));
  const result=Core.filter(indexed,{year:1994,office:'governor',electorate:'regional'}),base=Core.overview(result);
  const group={electorate:'regional',registeredVoters:profile.registered_voters,ballotsCast:profile.ballots_cast,validVotes:profile.valid_votes,invalidVotes:profile.invalid_votes,turnout:profile.registered_voters?profile.ballots_cast/profile.registered_voters*100:null};
  const overview={...base,...group,turnoutGroups:[group],hidePeopleMetrics:scope!=='all',peopleComparison:scope==='all',peopleNote:'全省5名候选人、1名法定当选人；县市及乡镇不是独立选区。',peopleMetrics:[{label:'全省候选人数',value:5,detail:'全省同一场选举'},{label:'全省当选人数',value:1,detail:'全省唯一法定席次'}]};
  return {result,overview,scope,county,area,townVotesVerified:scope==='town',noElection:false};
 }
 function governorCsv(s,selection={},normalize=String){
  const scope=selection.scope||'',county=selection.county||'',area=selection.area||selection.townFocus||'';
  if(scope==='all')return historyCsv({contests:s.contests,candidacies:s.candidacies},{...selection,office:'governor',year:1994});
  const level=scope==='town'||!scope&&selection.level==='town'?'town':'county';
  const rows=s.rows.filter(r=>r.level===level&&(!county||normalize(r.county)===county)&&(!area||level!=='town'||normalize(r.town)===area||county==='台南市'&&area==='中区、西区（合并）'&&['中区','西区'].includes(normalize(r.town))));
  const totals=new Map(),key=r=>r.county+'|'+r.town;
  for(const r of rows)totals.set(key(r),(totals.get(key(r))||0)+r.votes);
  const table=[['年份','选举类别','县市','乡镇市区','候选人','性别','选举时现任','政党','号次','得票数','得票率','全省当选']];
  for(const r of rows.sort((a,b)=>Core.compareResultRows(a,b,'mayor')||b.votes-a.votes))table.push([1994,'台湾省长',r.county,r.town,r.name,r.gender,r.incumbent?'现任':'',r.party,r.number,r.votes,csvPercent(r.votes/totals.get(key(r))*100),r.elected?'是':'']);
  return '\uFEFF'+table.map(r=>r.map(csvCell).join(',')).join('\r\n');
 }
 function overviewRegionChoices(indexed,selection={}){
  if(selection.office==='national-assembly'&&Number(selection.year)===1996)return indexed?.snapshot?.office==='national-assembly'&&indexed.snapshot.year===1996?(root.HistoryAssembly1996||(typeof module!=='undefined'&&module.exports?require('./history-assembly-1996.js'):null)).choices(indexed.snapshot,selection.county||'',csvSimplify,selection.scope):{counties:[],areas:[]};
  if(selection.office==='provincial-council')return indexed?.snapshot?.office==='provincial-council'?(root.HistoryProvincialCouncil||(typeof module!=='undefined'&&module.exports?require('./history-provincial-council.js'):null)).choices(indexed.snapshot,selection.county||'',csvSimplify):{counties:[],areas:[]};
  if(selection.office==='national-assembly')return indexed?.snapshot?.office==='national-assembly'&&indexed.snapshot.year===2005?(root.HistoryNationalAssembly||(typeof module!=='undefined'&&module.exports?require('./history-national-assembly.js'):null)).choices(indexed.snapshot,selection.county||'',csvSimplify):{counties:[],areas:[]};
  if(selection.office==='governor')return governorChoices(indexed?.snapshot,selection,csvSimplify);
  if(selection.office==='legislative')return root.HistoryLegislativeData?.regionChoices(indexed,selection)||{counties:[],areas:[]};
  const year=Number(selection.year||2022),office=selection.office||'mayor';
  if(!indexed||Number(indexed.snapshot?.year)!==year)return{counties:[],areas:[]};
  const source=Core.filter(indexed,{year,office,electorate:office==='council'?(selection.electorate||'all'):'all'});
  const counties=[...new Set((office==='township'?
   [...source.contests,...Core.filter(indexed,{year,office:'mayor',electorate:'all'}).contests]:source.contests)
   .map(c=>c.county_name).concat(office==='township'&&year===1994?
    (root.HistoryLocal||Local).availableCounties(indexed.snapshot,'township',csvSimplify):[]))].sort((a,b)=>
   Core.compareResultRows({county_name:a},{county_name:b},office));
  const county=selection.county||'';
  let areas=[];
  if(office==='council'&&selection.scope==='town'){
   const towns=new Set((indexed.snapshot.councilTownData?.districtRows||indexed.snapshot.councilTownData?.rows||[]).filter(r=>r.county===county&&(selection.electorate==='all'||!selection.electorate||selection.electorate===r.electorate||selection.electorate==='minority'&&r.electorate!=='regional')).map(r=>r.town));
   for(const item of selection.towns||[])if(item.county===county&&item.name)towns.add(item.name);
   const rows=(indexed.snapshot.councilTownData?.districtRows||indexed.snapshot.councilTownData?.rows||[]).filter(r=>r.county===county&&(selection.electorate==='all'||!selection.electorate||selection.electorate===r.electorate||selection.electorate==='minority'&&r.electorate!=='regional'));
   areas=[...towns].sort((a,b)=>a.localeCompare(b,'zh',{numeric:true})).flatMap(town=>{const groups=[...new Map(rows.filter(r=>r.town===town).map(r=>[r.electorate+'|'+r.district,r])).values()];return groups.length>1?groups.map(r=>({value:'town:'+town+'|'+r.electorate+'|'+r.district,label:town+' · '+r.district+' · '+(labels[r.electorate]||r.electorate)})):[{value:town,label:town}]});
  }else if(office==='council'||office==='township'){
   areas=source.contests.filter(c=>c.county_name===county).sort((a,b)=>Core.compareResultRows(a,b,office))
    .map(c=>({value:c.contest_id,label:office==='council'?
     [c.district_name,labels[c.electorate]||'区域议员'].filter(Boolean).join(' · '):
     [c.district_name,c.electorate==='mountain'?'山地少数民族区长':''].filter(Boolean).join(' · ')}));
  }else{
   const snapshot=indexed.snapshot;
   const towns=new Set((snapshot.rows||[]).filter(row=>
    row.level==='town'&&row.county===county&&row.town&&
    (row.type===office||(office==='mayor'&&row.type==='council')))
    .map(row=>row.town));
   // Official candidate sources use traditional spelling; normalize
   // mayoral ward choices through the canonical bilingual name registry.
   if(office==='mayor')for(const alias of snapshot.mayorTownNames||[]){
    if(alias.county===county)towns.add(alias.town);
   }
   // The map geometry supplies all valid township/ward names, including
   // city districts without township-head elections. It is used only for
   // geographic choice labels, never to infer unrecorded votes.
   for(const item of selection.towns||[]){
    if(item.county===county&&item.name)towns.add(item.name);
   }
   // Some 2022 mayor source files provide only county-wide totals. Preserve
   // township choices from the same election's official township contests;
   // do not attribute those votes to the mayoral race.
   if(office==='mayor')for(const contest of snapshot.contests||[]){
    if(contest.election_id===year+'-township'&&contest.county_name===county&&contest.district_name)
     towns.add(contest.district_name);
   }
   areas=[...towns].sort((a,b)=>a.localeCompare(b,'zh',{numeric:true}))
    .map(town=>({value:town,label:town}));
  }
  return{counties,areas};
 }
 const councilTownKey=r=>r.county+'|'+r.electorate+'|'+r.town+'|'+r.district;
 const selectedTown=(r,area)=>!area||(area.startsWith('town:')?area.slice(5)===r.town+'|'+r.electorate+'|'+r.district:r.town===area);
 const councilTownProfile=(data,key,part)=>{const p=data.districtProfiles?.[key];if(p)return p;const r=part[0],old=data.profiles?.[r.county+'|'+r.electorate+'|'+r.town];return old&&old.valid_votes===part.reduce((n,x)=>n+x.votes,0)&&new Set((data.districtRows||data.rows||[]).filter(x=>x.county===r.county&&x.electorate===r.electorate&&x.town===r.town).map(x=>x.district)).size===1?old:{}};
 function councilTownResult(indexed,selection={}){
  const county=String(selection.county||''),area=String(selection.area||''),electorate=selection.electorate||'all';
  const data=indexed?.snapshot?.councilTownData||{},rows=(data.districtRows||data.rows||[]).filter(r=>(!selection.town||r.town===selection.town)&&(!selection.focus||!selection.focus.startsWith('district:')||selection.focus.slice(9)===r.electorate+'|'+r.district)&&(!county||r.county===county)&&selectedTown(r,area)&&(electorate==='all'||electorate===r.electorate||electorate==='minority'&&r.electorate!=='regional'));
  const groups=new Map(),contests=[],candidacies=[],summaries=[];
  for(const r of rows){const k=councilTownKey(r),a=groups.get(k)||[];a.push(r);groups.set(k,a)}
  for(const [key,part] of groups){
   const first=part[0],p=councilTownProfile(data,key,part),valid=part.reduce((n,r)=>n+r.votes,0),id='council-town:'+key;
   const contest={contest_id:id,election_id:'council-town:'+selection.year,county_name:first.county,county_id:first.county,district_name:first.town+' · '+first.district,electorate:first.electorate,valid_votes:valid,registered_voters:p.registered_voters??null,ballots_cast:p.ballots_cast??null,invalid_votes:p.invalid_votes??null};
   const cs=part.map((r,i)=>({candidacy_id:id+':'+i,contest_id:id,original_candidacy_id:r.candidacy_id,candidate_name:r.name,party_name:r.party,ballot_number:r.number,gender:r.gender,incumbent_at_election:r.incumbent,elected_official:r.elected,votes:r.votes,vote_share:valid?r.votes/valid*100:null}));
   cs.sort((a,b)=>b.votes-a.votes);contests.push(contest);candidacies.push(...cs);summaries.push({contest,candidacies:cs,leader:cs[0]||null,winners:[],validVotes:valid,partySeats:new Map()});
  }
  const result={index:indexed,selection:{year:selection.year,office:'council',electorate,countyId:county},contests,candidacies,summaries};
  const overview={...Core.overview(result),electedCount:null,electedGender:{},gender:{},incumbentCount:null,candidateCount:new Set(rows.map(r=>r.candidacy_id)).size,hidePeopleMetrics:true,peopleComparison:false,peopleNote:'乡镇市区得票不单独产生当选席次。'};
  if(!rows.length)Object.assign(overview,{registeredVoters:null,ballotsCast:null,validVotes:null,invalidVotes:null,turnout:null,candidateCount:null});
  return{result,overview,scope:'town',county,area,townVotesVerified:rows.length>0,geographicVoteOnly:true};
 }
 function councilTownCsv(snapshot,selection={}){
  const data=snapshot?.councilTownData||{},electorate=selection.electorate||'all';
  const rows=(data.districtRows||data.rows||[]).filter(r=>(!selection.town||r.town===selection.town)&&(!selection.focus||!selection.focus.startsWith('district:')||selection.focus.slice(9)===r.electorate+'|'+r.district)&&(!selection.county||r.county===selection.county)&&selectedTown(r,selection.area||'')&&(electorate==='all'||r.electorate===electorate||electorate==='minority'&&r.electorate!=='regional'));
  rows.sort((a,b)=>a.county.localeCompare(b.county,'zh')||a.electorate.localeCompare(b.electorate)||a.town.localeCompare(b.town,'zh')||a.district.localeCompare(b.district,'zh',{numeric:true})||b.votes-a.votes);
  const out=[['年份','选举类别','县市','乡镇市区','原选区','选区类型','候选人','性别','选举时现任','政党','号次','得票数','得票率','原选区当选','当地有效票','选举人数','投票人数','无效票','资料来源']];
  const grouped=new Map();for(const r of rows){const k=councilTownKey(r),a=grouped.get(k)||[];a.push(r);grouped.set(k,a)}
  for(const r of rows){const k=councilTownKey(r),part=grouped.get(k),p={...councilTownProfile(data,k,part),valid_votes:part.reduce((n,x)=>n+x.votes,0)};out.push([r.election_date?.slice(0,4)||selection.year,'县市议员',r.county,r.town,r.district,labels[r.electorate],r.name,r.gender,r.incumbent===true?'现任':'',r.party,r.number,r.votes,p.valid_votes?csvPercent(r.votes/p.valid_votes*100):'',r.elected?'是':'',p.valid_votes,p.registered_voters,p.ballots_cast,p.invalid_votes,r.source_url||''])}
  return '\uFEFF'+out.map(row=>row.map(csvCell).join(',')).join('\r\n');
 }
 // The 1994 archive contains explicit countywide statistics separately from
 // the partial contest roster. They are display-only, never assigned to towns
 // and never added to the known contest/candidate totals or nationwide roll.
 function partial1994TownshipCounty(snapshot,county,normalize=csvSimplify){
  if(snapshot?.year!==1994||!county)return null;
  const records=(snapshot.partialTownshipReturns||[]).filter(r=>normalize(r.county)===county&&r.election_date==='1994-01-29');
  if(!records.length)return null;
  const countyTotals=records.filter(r=>r.summary_scope==='county'&&r.profiles?.length===1&&normalize(r.profiles[0].town)===normalize('全縣合計'));
  if(countyTotals.length!==1)return {records};
  const r=countyTotals[0],p=r.profiles[0],s=r.county_summary||{};
  const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
  const profile=fields.every(k=>countKnown(p[k]))&&p.ballots_cast<=p.registered_voters&&p.valid_votes+p.invalid_votes===p.ballots_cast?p:null;
  const people=countKnown(s.candidate_count)&&countKnown(s.male_candidates)&&countKnown(s.female_candidates)&&
   s.candidate_count===s.male_candidates+s.female_candidates&&(!countKnown(p.candidate_count)||p.candidate_count===s.candidate_count)&&
   (s.candidate_counts_source_url||r.source_url)?s:null;
  return {records,profile,people,source:r.source_url||s.candidate_counts_source_url||''};
 }
 function overviewRegionData(indexed,selection={}){
  if(selection.office==='national-assembly'&&Number(selection.year)===1996)return (root.HistoryAssembly1996||(typeof module!=='undefined'&&module.exports?require('./history-assembly-1996.js'):null)).workspaceResult(indexed,selection,csvSimplify,Core);
  if(selection.office==='provincial-council')return (root.HistoryProvincialCouncil||(typeof module!=='undefined'&&module.exports?require('./history-provincial-council.js'):null)).workspaceResult(indexed,selection,csvSimplify,Core);
  if(selection.office==='national-assembly')return indexed?.snapshot?.office==='national-assembly'&&indexed.snapshot.year===2005?(root.HistoryNationalAssembly||(typeof module!=='undefined'&&module.exports?require('./history-national-assembly.js'):null)).workspaceResult(indexed.snapshot,selection,csvSimplify):null;
  if(selection.office==='governor')return governorRegionData(indexed,selection,csvSimplify);
  if(selection.office==='legislative')return root.HistoryLegislativeData?.localResult(indexed,selection)||null;
  if(!indexed||Number(indexed.snapshot?.year)!==Number(selection.year))return null;
  const year=Number(selection.year||2022),office=selection.office||'mayor';
  const scope=['all','county','district','town'].includes(selection.scope)?selection.scope:'all';
  const county=String(selection.county||''),area=String(selection.area||'');
  if(office==='council'&&scope==='town')return councilTownResult(indexed,selection);
  const all=Core.filter(indexed,{year,office,electorate:office==='council'?(selection.electorate||'all'):'all'});
  const countyContest=all.contests.find(c=>c.county_name===county)||
   (office==='township'?[...indexed.contestsById.values()].find(c=>
    c.county_name===county&&c.election_id===year+'-mayor'):null);
  let query={year,office,electorate:office==='council'?(selection.electorate||'all'):'all'};
  const archived=office==='township'&&year===1994&&scope!=='all'?partial1994TownshipCounty(indexed.snapshot,county):null;
  const scopeStatus=office==='township'&&scope!=='all'?(archived?'recorded':Core.townshipScopeStatus({snapshot:indexed.snapshot,county,normalize:csvSimplify})):'';
  if(scope!=='all'){
   if(!countyContest&&!archived&&scopeStatus!=='not-held')return null;
   query.countyId=countyContest?.county_id||'__no_local_election__';
  }
  let noElection=scopeStatus==='not-held';
  if(scope==='district'||(scope==='town'&&office==='township')){
   if(!all.contests.some(c=>c.contest_id===area&&c.county_name===county)){
    if(office!=='township'||area)return null;
    // A blank town choice never inherits another constituency's results.
    query.contestId='__no_local_election__';
   }else query.contestId=area;
  }
  const result=Core.filter(indexed,query);
  let overview=Core.overview(result),townVotesVerified=false,tallyBasis='';
  if(office==='township'&&!result.contests.length){overview={...overview,hidePeopleMetrics:true,peopleComparison:false,notHeld:noElection,peopleNote:noElection?'当届未举行此类选举，投票统计不适用。':'当前范围没有可核实场次，不能推定为零。'};}
  if(archived&&scope==='county'&&(archived.profile||archived.people)){
   const p=archived.profile,s=archived.people;
   const group=p?{electorate:'regional',registeredVoters:p.registered_voters,
    ballotsCast:p.ballots_cast,validVotes:p.valid_votes,invalidVotes:p.invalid_votes,
    turnout:p.registered_voters?p.ballots_cast/p.registered_voters*100:null}:null;
   overview={...overview,...(group?{...group,turnoutGroups:[group],turnoutSource:archived.source,partial:{...overview.partial,registeredVoters:undefined,ballotsCast:undefined,validVotes:undefined,invalidVotes:undefined,turnout:undefined,validRate:undefined}}:{}),
    ...(s?{candidateCount:s.candidate_count,gender:{男:s.male_candidates,女:s.female_candidates},
     hidePeopleMetrics:false,peopleMetrics:[{label:'候选人数',value:s.candidate_count,detail:'全县官方统计'},
      {label:'男性候选人',value:s.male_candidates,detail:'全县官方统计'},
      {label:'女性候选人',value:s.female_candidates,detail:'全县官方统计'}]}:{}),
    peopleComparison:false,notHeld:false,peopleNote:'全县官方统计；部分逐候选人票表仍待核，不与已收录场次重复加总。'};
  }
  if(year===1994&&office==='township'&&scope==='all')overview={...overview,peopleNote:'仅统计已收录场次；各县官方合计另见县市概况，不推算全体参选或投票总数。'};
  if(year===1994&&office==='council'&&scope==='county'){
   const profile=(indexed.snapshot.verifiedCouncilCountyProfiles||[]).find(p=>
    p.county===county||p.county===countyContest?.county_name_official);
   if(profile&&result.contests.length===8&&result.contests.every(c=>c.electorate==='regional')&&overview.validVotes===profile.valid_votes&&
      result.candidacies.length===profile.candidate_count&&
      result.candidacies.filter(c=>c.elected_official).length===profile.elected_count&&
      Number.isSafeInteger(profile.registered_voters)&&
      profile.ballots_cast<=profile.registered_voters&&
      profile.ballots_cast===profile.valid_votes+profile.invalid_votes){
    const group={electorate:'regional',registeredVoters:profile.registered_voters,
     ballotsCast:profile.ballots_cast,validVotes:profile.valid_votes,
     invalidVotes:profile.invalid_votes,
     turnout:profile.ballots_cast/profile.registered_voters*100};
    overview={...overview,registeredVoters:group.registeredVoters,
     ballotsCast:group.ballotsCast,validVotes:group.validVotes,
     invalidVotes:group.invalidVotes,turnout:group.turnout,
     turnoutGroups:[group],turnoutSource:profile.source_url};
   }
  }
  if(scope==='town'&&(office==='mayor'||office==='president')){
   // TaiwanVotes preserves traditional source names in rows, but the map
   // uses simplified locality labels. Join through the source-verified
   // bilingual ward keys; never compare traditional and simplified labels raw.
   const sourceWard=office==='mayor'?
    (indexed.snapshot.mayorTownNames||[]).find(item=>item.county===county&&item.town===area):null;
   const rows=(indexed.snapshot.rows||[]).filter(row=>
    row.type===office&&row.level==='town'&&
    (sourceWard?
     row.county===sourceWard.county_official&&row.town===sourceWard.town_official:
     csvSimplify(row.county)===county&&csvSimplify(row.town)===area));
   const expected=new Set(result.candidacies.map(c=>String(c.ballot_number||'')));
   const present=new Set(rows.map(row=>String(row.number||'')));
   townVotesVerified=expected.size>0&&rows.length===expected.size&&
    present.size===expected.size&&[...expected].every(key=>present.has(key))&&
    rows.every(row=>Number.isSafeInteger(row.votes)&&row.votes>=0);
   const candidateVotes=townVotesVerified?rows.reduce((sum,row)=>sum+row.votes,0):null;
   // Match same-version ballot profiles to candidate sums, including the
   // independently verified 2018 Taipei district recount totals.
   const profile=['mayor','president'].includes(office)&&townVotesVerified?
    (indexed.snapshot.townProfiles||[]).find(p=>p.office===office&&p.county===county&&p.town===area):null;
   const recountProfile=year===2018&&office==='mayor'&&county==='台北市'&&
    profile?.tally_basis==='certified_recount'&&rows.every(row=>row.tally_basis==='certified_recount');
   const verifiedProfile=profile&&Number.isSafeInteger(profile.registered_voters)&&
    Number.isSafeInteger(profile.ballots_cast)&&Number.isSafeInteger(profile.invalid_votes)&&
    Number.isSafeInteger(profile.valid_votes)&&profile.valid_votes===candidateVotes&&
    profile.valid_votes+profile.invalid_votes===profile.ballots_cast&&
    profile.ballots_cast<=profile.registered_voters?profile:null;
   const partialProfile=year===2026&&office==='mayor'&&profile?.profile_status==='registered_and_valid_only'&&Number.isSafeInteger(profile.registered_voters)&&profile.registered_voters>=candidateVotes&&profile.valid_votes===candidateVotes?profile:null;
   const registeredVoters=verifiedProfile?.registered_voters??partialProfile?.registered_voters??null;
   const ballotsCast=verifiedProfile?.ballots_cast??null;
   const invalidVotes=verifiedProfile?.invalid_votes??null;
   const validVotes=verifiedProfile?.valid_votes??candidateVotes;
   if(recountProfile&&verifiedProfile)tallyBasis='certified_recount';
   const turnout=registeredVoters&&ballotsCast!==null?ballotsCast/registeredVoters*100:null;
   // Countywide winner status is unaffected by local vote totals or turnout.
   const group={electorate:'regional',registeredVoters,ballotsCast,
    validVotes,invalidVotes,turnout};
   overview={...overview,registeredVoters,ballotsCast,validVotes,
    invalidVotes,turnout,turnoutGroups:[group],hidePeopleMetrics:true,peopleComparison:false,peopleNote:'乡镇市区仅统计当地投票，正式当选依据原法定选区。'};
  }
  const judicialPartialScope=year===1998&&office==='township'&&result.contests.some(c=>c.contest_id==='1998-township:新竹县:regional:尖石乡'&&c.judicial_result_pending===true&&c.tally_basis==='judicial_final_partial');
  if(judicialPartialScope)overview={...overview,judicialInitialTurnoutNote:scope==='town'?'选举人数、投票人数及投票率为初次开票统计；终审票券统计待核。':'本统计范围包含尖石乡初次开票的选举人数与投票人数；投票率含初次口径，不是完整终审统计。'};
  return{result,overview,scope,county,area,townVotesVerified,noElection,scopeStatus,tallyBasis,judicialPartialScope};
 }
 function featurePresentation({office='mayor',level='county',metric='party',region=null,partyColor=()=> '#edf1e9'}={}){
  if(office==='council'){
   const badgeItems=region?.partyCounts instanceof Map?[...region.partyCounts].map(([party,seats])=>({party,seats})).sort((a,b)=>b.seats-a.seats||a.party.localeCompare(b.party,'zh')):[];
   const composition=badgeItems.map(item=>item.party+' '+item.seats+'席').join('、');
   return{fill:'#f0f3ed',badgeItems,tooltip:composition||'暂无当选席次资料',ariaLabel:composition||'暂无当选席次资料'};
  }
  const top=region?.top;
  if(!top)return{fill:'#edf1e9',badgeItems:[],tooltip:'暂无该层级数据',ariaLabel:'暂无该层级数据'};
  const leading=level==='town'||['president','governor'].includes(office);
  const description=top.name+' · '+top.party+' · '+(leading?'本区最高票':'当选')+' · '+Number(top.votes||0).toLocaleString('zh-CN')+'票'+(Number.isFinite(region.share)?' · '+region.share.toFixed(2)+'%':'');
  return{fill:metric==='party'?partyColor(top.party):region.fill||partyColor(top.party),badgeItems:[],tooltip:description,ariaLabel:description};
 }
 function badgeFallback({districtNumber='',partyCount=0,inside=true}={}){
  if(inside&&partyCount<=4)return{mode:'badges',label:String(districtNumber),leader:false,keyboardLabel:'第'+districtNumber+'选举区，'+partyCount+'个政党当选'};
  return{mode:'indexed',label:String(districtNumber),leader:true,keyboardLabel:'第'+districtNumber+'选举区，'+partyCount+'个政党当选'};
 }
 function candidateRows(rows=[],filters={}){
  const search=String(filters.search||'').trim().toLocaleLowerCase('zh-CN'),party=String(filters.party||'');
  return rows.filter(row=>(!party||row.party_name===party)&&(!search||[row.candidate_name,row.party_name,row.contest_name].some(value=>String(value||'').toLocaleLowerCase('zh-CN').includes(search))))
   .sort((a,b)=>Core.compareResultRows(a,b,filters.office||'council'));
 }
 function separateOverviewBallots(overview={}){return overview.separateBallots===true&&(overview.turnoutGroups||[]).length>1;}
 // Separate ballots intentionally lack a combined denominator. Inspect
 // each actual ballot group instead of treating the absent aggregate as a gap.
 function overviewMissingStats(overview){
  if(!overview||overview.notHeld)return [];
  const fields=[['registeredVoters','选举人数'],['ballotsCast','投票人数'],['validVotes','有效票'],['invalidVotes','无效票']];
  const groups=separateOverviewBallots(overview)?overview.turnoutGroups:[overview];
  return fields.filter(([key])=>groups.some(g=>!countKnown(g[key])||g.partial?.[key])).map(([,label])=>label);
 }
 function overviewCards(overview={}){
  if(overview.notHeld)return [{label:'选举状态',value:'当批未举行选举',group:'scope',detail:'投票与当选统计不适用'}];
  const value=n=>countKnown(n)?Number(n).toLocaleString('zh-CN'):'暂无资料';
  const percent=(n,denominator)=>denominator===0?'不适用':Number.isFinite(n)&&n>=0&&n<=100?n.toFixed(2)+'%':'暂无资料';
  const detail=(key,fallback)=>overview.judicialInitialTurnoutNote&&['registeredVoters','ballotsCast','turnout'].includes(key)?overview.judicialInitialTurnoutNote:(overview.partial?.[key]||fallback);
  const countValue=(key)=>value(overview[key])+(countKnown(overview[key])&&overview.partial?.[key]?'（部分）':'');
  const isSeparated=separateOverviewBallots(overview),acc=overview.accumulated===true,pre=acc?'累计':'';
  const people=overview.hidePeopleMetrics?[]:overview.peopleMetrics?overview.peopleMetrics.map(m=>({label:m.label,value:value(m.value),group:'people',detail:m.detail})): [{label:pre+'候选人数',value:value(overview.candidateCount),group:'people',detail:acc?'按场次累计，未按人去重':'本范围候选人'},{label:overview.partial?.electedCount?'已收录当选人数':pre+'当选人数',value:countValue('electedCount'),group:'people',detail:detail('electedCount',acc?'按场次累计的正式当选记录':'当选人数')}];
  if(!overview.hidePeopleMetrics&&overview.peopleComparison!==false&&!overview.peopleMetrics&&!overview.partial?.candidateCount&&!overview.partial?.electedCount&&overview.seatCoverage?.complete!==false&&countKnown(overview.candidateCount)&&countKnown(overview.electedCount)&&overview.candidateCount>0&&overview.electedCount<=overview.candidateCount)people.push({label:'当选率',value:percent(overview.electedCount/overview.candidateCount*100,overview.candidateCount),group:'people',detail:'正式当选人数／候选人数'});
  if(isSeparated)return[
   {label:'投票统计',value:'按票种分别统计',group:'scope',detail:'不同票种不合并为选民人数；详见分票种统计'},
   ...people
  ];
  const turnout=Number.isFinite(overview.turnout)&&overview.turnout>=0&&overview.turnout<=100&&(!countKnown(overview.registeredVoters)||!countKnown(overview.ballotsCast)||overview.ballotsCast<=overview.registeredVoters)?overview.turnout:null;
  return[
   {label:pre+'选举人数',value:countValue('registeredVoters'),group:'participation',detail:detail('registeredVoters',acc?'按补选场次累计的登记选民记录':'登记选民（互斥选举类别加总）')},
   {label:pre+'投票人数',value:countValue('ballotsCast'),group:'participation',detail:detail('ballotsCast',acc?'按补选场次累计的投票记录':'投票记录数')},
   {label:'投票率',value:percent(overview.partial?.turnout?null:turnout,overview.partial?.turnout?null:overview.registeredVoters),group:'participation',detail:detail('turnout',acc?'累计投票人数／累计选举人数':'投票人数／选举人数')},
   {label:pre+'有效票',value:countValue('validVotes'),group:'ballots',detail:detail('validVotes',acc?'按补选场次累计的有效票':'有效票合计')},
   {label:pre+'无效票',value:countValue('invalidVotes'),group:'ballots',detail:detail('invalidVotes',acc?'按补选场次累计的无效票':'无效票合计')},
   {label:'有效率',value:percent(overview.partial?.validRate?null:rate(overview.validVotes,overview.ballotsCast,overview.invalidVotes),overview.partial?.validRate?null:overview.ballotsCast),group:'ballots',detail:detail('validRate','有效票／投票人数')},
   ...people
  ];
 }
 const summaryFormat=n=>Number.isFinite(n)?Number(n).toLocaleString('zh-CN'):'暂无资料';
 function portion(part,total){
  if(!Number.isFinite(part)||!Number.isFinite(total)||total<=0||part<0||part>total)return null;
  return Math.min(100,Math.max(0,part/total*100));
 }
 function overviewCharts(overview={},selection={}){
  if(overview.notHeld)return [];
  const groups=turnoutCards(overview,selection);
  const separated=groups.length>1;
  const breakdown=(title,part,other,total,firstLabel,secondLabel)=>{
   const valid=countKnown(part)&&countKnown(other)&&countKnown(total)&&
    total>0&&part>=0&&other>=0&&part+other===total;
   return{title,firstLabel,secondLabel,first:valid?part:null,second:valid?other:null,
    percent:valid?portion(part,total):null,notApplicable:total===0&&part===0&&other===0};
  };
  const result=[];
  if(separated){
   for(const group of groups){
    const field=(name,key)=>name+' '+summaryFormat(group[key])+(group.partial?.[key]?'（部分）':'');
    const clean=key=>group.partial?.[key]?null:group[key];
    const turnoutTotal=group.partial?.turnout?null:clean('registeredVoters'),validTotal=group.partial?.validRate?null:clean('ballotsCast');
    result.push({type:'electorate',electorate:group.electorate,title:group.title,eyebrow:'分组选举统计',
     subtitle:[field('选举人数','registeredVoters'),field('投票人数','ballotsCast'),field('有效票','validVotes'),field('无效票','invalidVotes')].join(' · '),
     bars:[
      breakdown('投票率',clean('ballotsCast'),
       countKnown(clean('registeredVoters'))&&countKnown(clean('ballotsCast'))?clean('registeredVoters')-clean('ballotsCast'):null,
       turnoutTotal,'已投票','未投票'),
      breakdown('有效率',clean('validVotes'),clean('invalidVotes'),validTotal,'有效票','无效票')
     ]});
   }
  }else{
   const g=groups[0]||overview,group={...g};for(const k of ['registeredVoters','ballotsCast','validVotes','invalidVotes'])if(g.partial?.[k])group[k]=null;
   const turnoutTotal=g.partial?.turnout?null:group.registeredVoters,validTotal=g.partial?.validRate?null:group.ballotsCast;
   result.push({type:'participation',title:'投票参与',eyebrow:'投票情况',
    subtitle:'选举人数 '+summaryFormat(group.registeredVoters),
    bars:[breakdown('投票率',group.ballotsCast,
     Number.isFinite(group.registeredVoters)&&Number.isFinite(group.ballotsCast)?group.registeredVoters-group.ballotsCast:null,
     turnoutTotal,'已投票','未投票')]});
   result.push({type:'ballots',title:'选票有效情况',eyebrow:'选票结构',
    subtitle:'投票人数 '+summaryFormat(group.ballotsCast),
    bars:[breakdown('有效率',group.validVotes,group.invalidVotes,validTotal,'有效票','无效票')]});
  }
  const candidates=Number.isFinite(overview.candidateCount)?overview.candidateCount:null;
  const elected=Number.isFinite(overview.electedCount)?overview.electedCount:null;
  if(!overview.hidePeopleMetrics&&overview.peopleComparison!==false&&!overview.partial?.electedCount)result.push({type:'candidates',title:'候选与当选对比',eyebrow:'参选结果',
   candidates,elected,percent:portion(elected,candidates),candidateLabel:overview.peopleMetrics?.[0]?.label||(overview.accumulated?'累计候选人数':undefined),electedLabel:overview.peopleMetrics?.[1]?.label||(overview.accumulated?'累计当选人数':undefined)});
  return result;
 }
 function drilldownSelection(selection={},county){
  if(selection.office!=='mayor'||!county)return null;
  return{...selection,county,level:'town'};
 }
 function exportStem(selection={}){
  const offices={president:'台湾地区领导人',legislative:'立法机构民代',mayor:'县市长',council:'县市议员',township:'乡镇市区长',governor:'台湾省长','provincial-council':'台湾省议员','national-assembly':'“国大代表”'},metrics={party:selection.office==='provincial-council'?(selection.level==='town'?'领先政党':selection.level==='county'?'当选席次最多政党':'当选席次'):selection.office==='national-assembly'?(Number(selection.year)===1996?(selection.level==='town'?'领先政党':selection.level==='county'?'当选席次最多政党':'当选席次'):'领先名单'):selection.office==='legislative'?((selection.electorate||'regional')==='regional'?'当选席次':'领先政党'):selection.office==='council'&&selection.level!=='town'?'当选席次':['president','governor'].includes(selection.office)||selection.level==='town'?(selection.level==='town'?'各乡镇市区最高票候选人':'各县市最高票候选人'):'当选政党',candidate:'最高票候选人所属政党',elected:'当选席次最多政党',seats:'指定政党席次',vote:'得票率',share:'得票率',votes:'得票数'};
  return[displayYear(selection.year||2022,selection.office,'_'),offices[selection.office]||'历史选举',selection.level==='town'&&['president','governor','council','legislative','national-assembly','provincial-council'].includes(selection.office)?'乡镇市区':['president','governor','national-assembly','provincial-council'].includes(selection.office)?'县市':null,selection.county||(['governor','provincial-council'].includes(selection.office)?'台湾省':'全台'),metrics[selection.metric]||selection.metric||'结果',Core.official2026Label({year:Number(selection.year),publicationStatus:selection.publicationStatus})].filter(Boolean).join('-').replace(/[\\/:*?"<>|]/g,'_');
 }
 function historyCsv(result={contests:[],candidacies:[]},selection={}){
  const presidential=selection.office==='president',council=['council','legislative'].includes(selection.office);
  const extra=presidential?['副领导人候选人','正职性别','副职性别','选举时现任']:['性别','选举时现任'];
  const isJudicial=item=>selection.office==='township'&&item.contest_id==='1998-township:新竹县:regional:尖石乡'&&item.judicial_result_pending===true&&item.tally_basis==='judicial_final_partial';
  const partialJudicial=(result.candidacies||[]).some(isJudicial);
  const headers=['年份','选举类别','县市','选区',...(council?['选区类型']:[]),presidential?'正领导人候选人':'候选人',...extra,'政党','号次','得票数','得票率','当选',...(partialJudicial?['计票口径','初次得票（历史对照）','初次当选（历史对照）']:[])];
  const contests=new Map((result.contests||[]).map(item=>[item.contest_id,item]));
  const offices={president:'台湾地区领导人',legislative:'立法机构民代',mayor:'县市长',council:'县市议员',township:'乡镇市区长',governor:'台湾省长','provincial-council':'台湾省议员','national-assembly':'“国大代表”'};
  const identities={regional:'区域',plains:'平地少数民族',mountain:'山地少数民族',indigenous:'少数民族（合设）'};
  const ordered=[...(result.candidacies||[])].sort((a,b)=>{
   const ca=contests.get(a.contest_id)||{},cb=contests.get(b.contest_id)||{};
   return Core.compareResultRows({...a,county_name:ca.county_name,district_name:ca.district_name,electorate:ca.electorate},
    {...b,county_name:cb.county_name,district_name:cb.district_name,electorate:cb.electorate},selection.office);
  });
  const rows=[headers];
  for(const item of ordered){
   const contest=contests.get(item.contest_id)||{};
   const county=selection.office==='governor'?'台湾省':contest.county_name||contest.county_name_official||'';
   const district=contest.district_name||contest.district_name_official||'';
   const actualYear=result.index?.snapshot?.cycleYears?contest.election_date?.slice(0,4):null;
   rows.push([actualYear||selection.year||2022,offices[selection.office]||selection.office,county,selection.office==='governor'||district===county?'':district,
    ...(council?[identities[contest.electorate]||'区域']:[]),item.candidate_name||item.candidate_name_official||'',
    ...(presidential?[item.deputy_name||'',item.gender||'',item.deputy_gender||'',item.incumbent_at_election===true?'现任':'']:[item.gender||'',item.incumbent_at_election===true?'现任':'']),
    item.party_name||item.party_name_official||'',item.ballot_number,item.votes,csvPercent(item.vote_share),
    isJudicial(item)?item.elected_official===false?'原当选无效':'待核':item.elected_official?'是':'',
    ...(partialJudicial?(isJudicial(item)?[item.votes===null?'司法终审票数待核':'司法终审已核票数',item.initial_opening_votes,item.initial_opening_elected?'是':'否']:['','','']):[])]);
  }
  return '\uFEFF'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n');
 }
 // Overview scope is authoritative for exports initiated there.
 function csvScopeSelection(selection={},overview={},controls={}){
  if(selection.view==='overview'){
   const scope=overview.scope||'all',county=scope==='all'?'':overview.county||'',area=['town','district'].includes(scope)?overview.area||'':'';
   return {...selection,scope,county,area,level:scope==='town'?'town':scope==='district'?'district':'county',focus:'',townFocus:'',town:''};
  }
  const focus=controls.focus||'',town=controls.townFocus||'',area=selection.level==='town'?(town||(!focus.startsWith('district:')?focus:'')):'';
  return {...selection,scope:'',area,focus,townFocus:town,town};
 }
 function townExportRows(snapshot={},selection={},office,normalize=csvSimplify){
  const county=selection.county||'',area=selection.area||selection.townFocus||'';
  const alias=office==='mayor'?(snapshot.mayorTownNames||[]).find(a=>a.county===county&&a.town===area):null;
  const counties=new Map((snapshot.mayorTownNames||[]).map(a=>[a.county_official,a.county]));
  return (snapshot.rows||[]).filter(r=>r.type===office&&r.level==='town'&&
   (!county||normalize(r.county)===county||office==='mayor'&&counties.get(r.county)===county)&&
   (!area||(alias?r.county===alias.county_official&&r.town===alias.town_official:normalize(r.town)===area)));
 }
 function presidentialTownCsv(snapshot={},selection={}){
  const rows=townExportRows(snapshot,selection,'president');
  const totals=new Map();
  for(const r of rows){const k=r.county+'|'+r.town;totals.set(k,(totals.get(k)||0)+r.votes)}
  const output=[['年份','选举类别','县市','乡镇市区','正领导人候选人','副领导人候选人','正职性别','副职性别','选举时现任','政党','号次','得票数','得票率','当选']];
  rows.sort((a,b)=>a.county.localeCompare(b.county,'zh')||a.town.localeCompare(b.town,'zh')||b.votes-a.votes);
  for(const r of rows){
   const total=totals.get(r.county+'|'+r.town)||0;
   output.push([selection.year,'台湾地区领导人',r.county,r.town,r.name,r.deputy_name||'',r.gender||'',r.deputy_gender||'',
    r.incumbent===true?'现任':'',r.party,r.number,r.votes,total?csvPercent(r.votes/total*100):'',r.elected?'是':'']);
  }
  return '\uFEFF'+output.map(row=>row.map(csvCell).join(',')).join('\r\n');
 }
 function mayorTownCsv(snapshot,selection={}){
  const rows=townExportRows(snapshot,selection,'mayor');
  const totals=new Map();
  for(const row of rows){
   const key=row.county+'|'+row.town;
   totals.set(key,(totals.get(key)||0)+row.votes);
  }
  rows.sort((a,b)=>Core.compareResultRows(a,b,'mayor'));
  const output=[['年份','选举类别','县市','乡镇市区','候选人','性别','选举时现任','政党','号次','得票数','得票率','县市当选','计票版本']];
  for(const row of rows){
   const total=totals.get(row.county+'|'+row.town);
   output.push([row.election_date?.slice(0,4)||row.year||selection.year,'县市长',row.county,row.town,row.name,row.gender||'',row.incumbent===true?'现任':'',row.party,row.number,row.votes,
    total?csvPercent(row.votes/total*100):'',row.elected?'是':'',row.tally_basis==='original_opening'?'投票日原始开票':row.tally_basis==='certified_recount'?'重计票结果':'选委会公布']);
  }
  return '\uFEFF'+output.map(row=>row.map(csvCell).join(',')).join('\r\n');
 }
 const api={overviewMissingStats,csvScopeSelection,townExportRows,separateOverviewBallots,focusedOverviewTarget,governorChoices,governorRegionData,governorCsv,councilTownResult,councilTownCsv,normalizeSelection,yearsForOffice,levelOptions,electorateOptions,legislativeBallotLabel,readableElectionName,turnoutCards,overviewRegionChoices,overviewRegionData,featurePresentation,badgeFallback,candidateRows,overviewCards,overviewCharts,drilldownSelection,exportStem,historyCsv,presidentialTownCsv,mayorTownCsv};
 if(typeof module!=='undefined'&&module.exports){module.exports=api;return}

 const doc=root.document;
 if(!doc){root.HistoryWorkspace=api;return}
 const el=id=>doc.getElementById(id);
 let state=normalizeSelection();
 let active=false;
 let indexed=null,currentResult=null,currentOverview=null,overviewContestId='';
 let overviewScope='all',overviewCounty='',overviewArea='',overviewInitialized=false,overviewContext='',overviewMapCounty='';
 let overviewSidebarKey='',overviewSyncingFromStatistics=false;
 // Snapshot-scoped memoization: a metric or tab change does not alter election totals.
 const workspaceMemo=new Map(),choicesMemo=new Map();
 let choicesTowns=null,renderedOverview=null,renderedOverviewContext='';
 function memo(map,key,build){
  if(map.has(key)){const value=map.get(key);map.delete(key);map.set(key,value);return value}
  const value=build();map.set(key,value);if(map.size>16)map.delete(map.keys().next().value);return value;
 }
 function resetWorkspaceMemo(){
  workspaceMemo.clear();choicesMemo.clear();choicesTowns=null;renderedOverview=null;renderedOverviewContext='';
 }
 function replaceOptionsIfChanged(select,options){
  if(!select)return;
  if(select.options.length!==options.length||options.some(([value,label],i)=>select.options[i].value!==String(value)||select.options[i].textContent!==String(label)))
   select.replaceChildren(...options.map(([value,label])=>new Option(label,value)));
 }
 function cachedChoices(selection){
  const towns=selection.towns||null;
  if(towns&&towns!==choicesTowns){choicesMemo.clear();choicesTowns=towns}
  const key=JSON.stringify([selection.year,selection.office,selection.electorate,selection.county||'',selection.scope||'',!!towns]);
  return memo(choicesMemo,key,()=>overviewRegionChoices(indexed,selection));
 }

 function overviewContextKey(){
  return state.office+'|'+state.year+
   (['legislative','council'].includes(state.office)?'|'+state.electorate:'');
 }
 // The left-hand controls are the primary selection. The overview may also
 // drive the map; guard that reverse flow so its own district/town choice is
 // not wiped by the ensuing sidebar/map render.
 function sidebarScopeKey(){
  return[overviewContextKey(),state.county||'',
   el('historyScale')?.value||'',el('historyFocus')?.value||'',el('historyTownFocus')?.value||''].join('|');
 }
 function sidebarOverviewTarget(){
  const county=state.county||'',scale=el('historyScale')?.value||'',
   focus=el('historyFocus')?.value||'',townFocus=el('historyTownFocus')?.value||'';
  return focusedOverviewTarget(indexed,state,{county,scale,focus,townFocus,towns:root.History2022View?.allTowns?.()||[]});
 }
 function chooseOverviewOnMapChange(){
  const key=overviewContextKey(),sidebarKey=sidebarScopeKey();
  if(overviewSyncingFromStatistics){
   overviewSidebarKey=sidebarKey;
   return;
  }
  if(overviewInitialized&&overviewContext===key&&overviewSidebarKey===sidebarKey)return;
  // During an asynchronous year/office change, avoid setting the default
  // selection from the previous election's candidate and county index.
  if(indexed&&Number(indexed.snapshot?.year)!==state.year)return;
  const target=sidebarOverviewTarget();
  overviewInitialized=true;overviewContext=key;overviewSidebarKey=sidebarKey;
  overviewMapCounty=state.county;
  overviewCounty=target.county;overviewScope=target.scope;
  overviewArea=target.area;overviewContestId='';
 }
 function syncOverviewControls(){
  const legislative=state.office==='legislative',assembly96=state.office==='national-assembly'&&state.year===1996;
  const level=(state.office==='council'||(legislative||assembly96)&&state.electorate==='regional')&&overviewScope!=='town'?'district':'town';
  const available=assembly96?['all','county','district','town']:state.office==='provincial-council'?['all','county','town']:legislative?(Number(state.year)===1992&&['plains','mountain'].includes(state.electorate)?
    ['all']:['all',...(root.HistoryLegislative?.levels(state.year,state.electorate)||[]).map(([id])=>id)]):state.office==='council'?['all','county','district','town']:['all','county',level];
  if(!available.includes(overviewScope))overviewScope='all';
  const {counties}=cachedChoices({year:state.year,office:state.office,electorate:state.electorate});
  if(overviewScope==='all'){overviewCounty='';overviewArea='';}
  else if(counties.length&&!counties.includes(overviewCounty))
   overviewCounty=counties.includes(state.county)?state.county:counties[0]||'';
  const towns=root.History2022View?.allTowns?.()||[];
  const choices=cachedChoices({year:state.year,office:state.office,electorate:state.electorate,county:overviewCounty,towns,scope:overviewScope});
  const scopeSelect=el('historyOverviewScope');
  if(scopeSelect){
   const opts=[['all',['governor','provincial-council'].includes(state.office)?'台湾省':'所有县市'],['county','县市'],['district',legislative||assembly96?'选举区':'议员选区'],['town','乡镇市区']]
    .filter(([value])=>available.includes(value));
   replaceOptionsIfChanged(scopeSelect,opts);
   scopeSelect.value=overviewScope;
  }
  const countySelect=el('historyOverviewCounty');
  if(countySelect){
   replaceOptionsIfChanged(countySelect,counties.map(county=>[county,county]));
   countySelect.value=overviewCounty;
  }
  const countyBox=el('historyOverviewCountyBox');
  if(countyBox)countyBox.hidden=overviewScope==='all';
  const areaBox=el('historyOverviewContestBox'),areaSelect=el('historyOverviewContest');
  if(areaBox){
   areaBox.hidden=overviewScope!==level||!choices.areas.length;
   const firstText=areaBox.firstChild;
   if(firstText?.nodeType===3)firstText.textContent=level==='district'?(legislative||assembly96?'选举区':'议员选区'):'乡镇市区';
  }
  if(overviewScope!==level)overviewArea='';
  else if(!choices.areas.some(area=>area.value===overviewArea))
   overviewArea=choices.areas[0]?.value||'';
  overviewContestId=overviewScope===level&&(state.office==='township'||state.office==='council'&&level==='district')?
   overviewArea:'';
  if(areaSelect){
   replaceOptionsIfChanged(areaSelect,choices.areas.map(area=>[area.value,[overviewCounty,area.label].filter(Boolean).join(' · ')]));
   areaSelect.value=overviewArea;
  }
 }
 function syncOverviewMap(){
  if(state.view!=='overview')return false;
  syncOverviewControls();
  overviewInitialized=true;overviewContext=overviewContextKey();
  overviewMapCounty=overviewScope==='all'?'':overviewCounty;
  const contest=indexed?.contestsById?.get(overviewArea);
  const districtName=contest?.district_name||
   (overviewScope==='district'&&state.office==='legislative'?
    overviewRegionChoices(indexed,{year:state.year,office:state.office,electorate:state.electorate,
     county:overviewCounty}).areas.find(item=>item.value===overviewArea)?.label:'')||'';
  overviewSyncingFromStatistics=true;
  try{
   return root.History2022View?.syncOverviewMap?.({
    scope:overviewScope,county:overviewCounty,area:overviewArea,districtName})===true;
  }finally{
   overviewSyncingFromStatistics=false;
   overviewSidebarKey=sidebarScopeKey();
  }
 }
 function changeOverviewMap(){
  syncOverviewMap();render();
 }
 function renderOverviewScope(scoped){
  const title=el('historyOverviewTitle'),description=el('historyOverviewDescription');
  if(!title)return;
  const name=state.office==='national-assembly'&&state.year===1996?'“国大代表”区域代表':state.office==='legislative'?(root.HistoryLegislative?.ballots(state.year).find(x=>x.value===state.electorate)?.label||'立法机构民代'):{mayor:'县市长',council:'议员',township:'乡镇市区长',president:'台湾地区领导人',governor:'台湾省长','provincial-council':'台湾省议员','national-assembly':'“国大代表”名单票'}[state.office]||'选举';
  const all=overviewScope==='all',county=overviewCounty;
  // overviewArea is often a stable contest id, never human-facing text.
  const geographicArea=overviewArea&&indexed?.contestsById?.get(overviewArea)?.district_name||
   (overviewScope==='town'?overviewArea.startsWith('town:')?overviewArea.slice(5).split('|')[0]:overviewArea:'');
  const district=['district','town'].includes(overviewScope)?
   (overviewScope==='town'||['governor','national-assembly','provincial-council'].includes(state.office)?geographicArea:scoped?.result?.contests?.[0]?.district_name||geographicArea)||'':'';
  const identity=scoped?.result?.contests?.length===1&&state.office==='council'?
   labels[scoped.result.contests[0].electorate]||'议员':name;
  title.textContent=[displayYear(state.year,state.office)+'年',all?(['governor','provincial-council'].includes(state.office)?'台湾省':'全部地区（含金门、马祖）'):county,district,
   identity].filter(Boolean).join(' · ')+'选举概况'+(Number(indexed?.snapshot?.year)===state.year&&Core.official2026Label(indexed.snapshot)?' · '+Core.official2026Label(indexed.snapshot):'');
  if(description){
   const c=scoped?.result?.contests?.length===1?scoped.result.contests[0]:null;
   const rec=root.HistoryCEC2026Recount?.render(root.document,{id:'historyRecountOverview',anchor:description,snapshot:indexed?.snapshot,scope:{year:state.year,level:overviewScope,contestId:c?.contest_id}});
   const court=root.HistoryJianshiRecount?.render(root.document,{id:'historyJianshiOverview',anchor:description,snapshot:indexed?.snapshot,scope:{year:state.year,level:overviewScope,contestId:c?.contest_id}});
   const yun=root.HistoryYunlin1994Recount?.render(root.document,{id:'historyYunlin1994Overview',anchor:description,snapshot:indexed?.snapshot,scope:{year:state.year,level:overviewScope,contestId:c?.contest_id}});
   const fullArea=all?(['governor','provincial-council'].includes(state.office)?'台湾省':'全部地区（含金门、马祖）'):
    [county,district].filter(Boolean).join(' · ');
   const certified=scoped?.result?.contests?.some(d=>d.tally_basis==='certified_recount')&&overviewScope!=='town';
   description.textContent='当前统计范围：'+fullArea+(yun?' · 概况统计为初次公告口径；末席以重行公告为准。':'')+(certified?' · 已重行审定的选区采用正式重计票数；未公布同口径的投票统计不混用。':court?' · 主表为司法终审部分，最终有效／无效及当选公告待核；选举人与实投、投票率为初次统计。':scoped?.judicialPartialScope?' · 本范围包含尖石乡司法终审部分，新当选公告及最终有效／无效票待核；'+scoped.overview.judicialInitialTurnoutNote:rec?' · 原概况按投票日初次开票；重计见独立对照。':'')+
    (scoped?.noElection?' · 该县市没有举行此类乡镇市区长选举':scoped?.scopeStatus==='unverified'?' · 选举目录或历史范围待核，不认定为未举行':'')+
    (scoped?.overview?.turnoutSource?' · 投票统计来自已核验的选举概况':'')+(scoped?.overview?.peopleNote?' · '+scoped.overview.peopleNote:'')+
    (scoped?.tallyBasis==='certified_recount'?' · 本区投票统计和候选人分区得票均采用重计后数据。':
    overviewScope==='town'&&['president','mayor','governor'].includes(state.office)?
     (Number.isInteger(scoped?.overview?.registeredVoters)?
      ' · 本区投票人数与选举人数来自中选会原始选举统计':
      ' · 该层级没有完整且可核实的投票统计时保留缺值，不推算选举人数和投票人数'):'');
  }
 }
 function openContestOverview(contestId){
  if(!indexed||!Core)return false;
  const all=Core.filter(indexed,{year:state.year,office:state.office,electorate:'all'});
  const contest=all.contests.find(c=>c.contest_id===contestId);
  if(!contest)return false;
  overviewInitialized=true;overviewContext=overviewContextKey();
  overviewCounty=contest.county_name;overviewMapCounty=state.county;
  overviewScope=state.office==='council'||(state.office==='legislative'||state.office==='national-assembly'&&state.year===1996)&&state.electorate==='regional'?'district':
   state.office==='township'?'town':'county';
  overviewArea=overviewScope==='county'?'':contestId;
  overviewContestId=overviewScope==='county'?'':contestId;
  state=normalizeSelection({...readSelection(),view:'overview'});
  changeOverviewMap();return true;
 }
 function openFeatureOverview(feature){
  if(!feature||!indexed)return false;
  const county=feature.county||feature.name;
  const level=(state.office==='council'||(state.office==='legislative'||state.office==='national-assembly'&&state.year===1996)&&state.electorate==='regional')&&state.level!=='town'?'district':'town';
  const choices=overviewRegionChoices(indexed,{year:state.year,office:state.office,electorate:state.electorate,county,
   towns:root.History2022View?.allTowns?.()||[],scope:level});
  if(!choices.counties.includes(county))return false;
  overviewInitialized=true;overviewContext=overviewContextKey();
  overviewCounty=county;overviewMapCounty=state.county;
  overviewScope='county';overviewArea='';overviewContestId='';
  if(feature.name!==county){
   const wanted=level==='district'?
    choices.areas.find(area=>area.value===(feature.contestId||contestForFeature(feature))):
    state.office==='township'?
     choices.areas.find(area=>area.value===(feature.contestId||contestForFeature(feature))):
     choices.areas.find(area=>area.value===feature.name||area.value.startsWith('town:'+feature.name+'|')&&area.value.slice(5).split('|').slice(1).join('|')===(feature.voteDistrict?feature.electorate+'|'+feature.voteDistrict:(el('historyFocus')?.value||'').slice(9)));
   if(wanted){overviewScope=level;overviewArea=wanted.value}
  }else if(state.office==='council'){
   const wanted=choices.areas.find(area=>area.value===(feature.contestId||contestForFeature(feature)));
   if(wanted){overviewScope='district';overviewArea=wanted.value}
  }
  state=normalizeSelection({...readSelection(),view:'overview'});
  changeOverviewMap();return true;
 }
 function contestForFeature(feature){
  if(!feature)return null;
  const base=resultForSelection();if(!base?.contests?.length)return null;
  const county=feature.county||feature.name;
  const office=state.office;
  return base.contests.find(contest=>{
   if(contest.county_name!==county)return false;
   if(office==='council'||office==='legislative')return Core.identity(contest.electorate)===Core.identity(feature.electorate||state.electorate)&&
    Core.districtNumber(contest.district_name)===Core.districtNumber(feature.name||feature.number);
   if(office==='township')return contest.district_name===feature.name;
   return feature.name===county; // Township presidential/mayor views have no township-specific turnout contest.
  })?.contest_id||null;
 }
 function refreshYearOptions(){
  const select=el('historyYear');if(!select)return;
  const office=el('historyOffice')?.value||state.office,years=Catalog.selectionYears(office,root.HISTORY_2026_RESULTS_AVAILABLE===true,root.SiteWorkspaceCategories?.group()==='analysis');
  const current=root.HistoryLocal.cycleYear(Number(select.value),office),preferred=years.includes(current)?current:(office==='provincial-council'?1994:office==='national-assembly'?2005:office==='governor'?1994:office==='president'||office==='legislative'?2024:2022);
  const standard=Array.from(select.options);
  if(standard.length!==years.length||years.some((y,i)=>Number(standard[i]?.value)!==y)){
   select.replaceChildren(...years.map(y=>new Option(displayYear(y,office),String(y))));
  }
  for(const option of select.options){
   const label=displayYear(Number(option.value),office);
   if(option.textContent!==label)option.textContent=label;
  }
  select.value=String(preferred);
 }
 function readSelection(){
  refreshYearOptions();
  const scale=el('historyScale')?.value;
  const office=el('historyOffice')?.value||state.office;
  return normalizeSelection({
   ...state,year:el('historyYear')?.value,office,
   electorate:el('historyElectorate')?.value,county:el('historyCounty')?.value,
   level:office==='provincial-council'?(scale==='town'?'town':el('historyCounty')?.value?'district':'county'):office==='national-assembly'&&Number(el('historyYear')?.value)===1996?(scale==='town'?'town':el('historyCounty')?.value?'district':'county'):office==='legislative'?(scale||'county'):['mayor','president','governor'].includes(office)?(scale==='town'?'town':'county'):office==='council'?(scale==='town'?'town':scale==='county'?'county':'district'):(scale==='county'?'county':'town'),
   metric:el('historyMetric')?.value
  });
 }
 function emit(){
  root.dispatchEvent(new CustomEvent('historyselectionchange',{detail:{...state}}));
 }
 function fullSelectionData(){
  if(!indexed||!root.HistoryCore||Number(indexed.snapshot?.year)!==state.year||
     !indexed.snapshot?.elections?.some(e=>e.office===state.office))return null;
  const key=JSON.stringify(['full',state.year,state.office,state.electorate,state.county,state.level,el('historyFocus')?.value||'',el('historyTownFocus')?.value||'']);
  return memo(workspaceMemo,key,()=>{
   if(state.office==='provincial-council'){const area=el('historyTownFocus')?.value||'';return root.HistoryProvincialCouncil.workspaceResult(indexed,{...state,scope:state.county?(state.level==='town'&&area?'town':'county'):'all',area},csvSimplify,Core);}
   if(state.office==='national-assembly'&&state.year===1996){const town=el('historyTownFocus')?.value||'',focus=el('historyFocus')?.value||'';return root.HistoryAssembly1996.workspaceResult(indexed,{...state,scope:state.county?(state.level==='town'&&town?'town':state.level==='district'&&focus?'district':'county'):'all',area:town||focus},csvSimplify,Core);}
   if(state.office==='national-assembly'){const area=el('historyFocus')?.value||'';return root.HistoryNationalAssembly.workspaceResult(indexed.snapshot,{...state,scope:state.county?(state.level==='town'&&area?'town':'county'):'all',area},csvSimplify);}
   if(state.office==='governor'){const area=el('historyTownFocus')?.value||'';const town=state.level==='town'&&!!state.county&&!!area;return governorRegionData(indexed,{...state,scope:town?'town':state.county?'county':'all',area},csvSimplify);}
   if(state.office==='council'&&state.level==='town')return councilTownResult(indexed,{...state,focus:el('historyFocus')?.value||'',town:el('historyTownFocus')?.value||''});
   if(state.office==='legislative'){
    const town=state.level==='town'&&!!state.county,focus=el('historyFocus')?.value||'',townArea=el('historyTownFocus')?.value||(!focus.startsWith('district:')?focus:'');
    const district=state.level==='district'&&!!state.county&&!!focus&&state.electorate==='regional';
    const contest=district?indexed.snapshot.contests.find(c=>c.county_name===state.county&&c.electorate==='regional'&&c.district_name===(focus.startsWith('district:')?focus.slice(9).split('|').slice(1).join('|'):focus)):null;
    if(district&&!contest)return null;
    const data=root.HistoryLegislativeData?.localResult(indexed,{year:state.year,electorate:state.electorate,scope:town?'town':district?'district':state.county?'county':'all',county:state.county,area:town?townArea:contest?.contest_id||'',focus});
    const result=data?.result||null;
    return {result,overview:data?.overview||null};
   }
   // Never fall back to all counties when the chosen historical county is absent.
   if(state.county){
    const target=sidebarOverviewTarget();
    return overviewRegionData(indexed,{...state,...target});
   }
   const result=root.HistoryCore.filter(indexed,{year:state.year,office:state.office,electorate:state.electorate});
   return {result,overview:root.HistoryCore.overview(result)};
  });
 }
 function resultForSelection(){return fullSelectionData()?.result||null}
 function renderSharedOverviewCharts(rootNode,currentOverview,selection){
  if(!rootNode)return;
  rootNode.replaceChildren();
  if(!currentOverview)return;
  const models=overviewCharts(currentOverview,{...selection,electorate:'all'});
  rootNode.classList.toggle('history-overview-charts--grouped',models.some(model=>model.type==='electorate'));
  const fmt=n=>summaryFormat(n);
  const make=(tag,className,text)=>{
   const node=doc.createElement(tag);if(className)node.className=className;
   if(text!==undefined)node.textContent=text;
   return node;
  };
  function appendBar(container,bar,ballotColor){
   const block=make('div','history-chart-stat');
   block.dataset.kind=bar.title==='有效率'?'valid':'turnout';
   const heading=make('div','history-chart-stat-head');
   heading.append(make('span','history-chart-stat-label',bar.title),
    make('strong','history-chart-stat-value',bar.notApplicable?'不适用':bar.percent===null?'暂无资料':bar.percent.toFixed(2)+'%'));
   block.append(heading);
   if(bar.percent!==null){
    const track=make('div','history-chart-track');
    track.setAttribute('role','img');
    track.setAttribute('aria-label',bar.firstLabel+' '+fmt(bar.first)+'，'+bar.secondLabel+' '+fmt(bar.second));
    const a=make('span','history-chart-segment history-chart-segment--primary');
    const b=make('span','history-chart-segment history-chart-segment--secondary');
    a.style.width=bar.percent+'%';b.style.width=(100-bar.percent)+'%';if(ballotColor){a.style.background=ballotColor;b.style.background='#dfe5e2'}
    track.append(a,b);block.append(track);
    const caption=make('div','history-chart-legend');
    for(const [label,value,type] of [[bar.firstLabel,bar.first,'primary'],[bar.secondLabel,bar.second,'secondary']]){
     const item=make('span','history-chart-legend-item'),dot=make('i','history-chart-dot history-chart-dot--'+type);
     dot.setAttribute('aria-hidden','true');
     item.append(dot,make('span','',label+' '+fmt(value)));caption.append(item);
    }
    block.append(caption);
   }else{
    block.append(make('p','history-chart-empty',bar.notApplicable?'分母为0，不计算比率':'当前范围缺少可核实的投票数据'));
   }
   container.append(block);
  }
  for(const model of models){
   const card=make('article','history-chart-card history-chart-card--'+model.type);
   const head=make('div','history-chart-heading');
   head.append(make('span','history-chart-eyebrow',model.eyebrow),
    make('h4','',model.title));
   card.append(head);
   if(model.type==='candidates'){
    const candidates=model.candidates,elected=model.elected;
    const known=Number.isFinite(candidates)&&candidates>0&&Number.isFinite(elected)&&elected>=0&&elected<=candidates;
    if(known){
     for(const [label,count,width,kind] of [[model.candidateLabel||'候选人数',candidates,100,'all'],[model.electedLabel||'当选人数',elected,model.percent,'elected']]){
      const row=make('div','history-chart-compare');
      const labelRow=make('div','history-chart-compare-label');
      labelRow.append(make('span','',label),make('strong','',fmt(count)));
      const track=make('div','history-chart-compare-track'),fill=make('div','history-chart-compare-fill history-chart-compare-fill--'+kind);
      track.setAttribute('role','img');
      track.setAttribute('aria-label',label+' '+fmt(count));
      fill.style.width=width+'%';track.append(fill);row.append(labelRow,track);card.append(row);
     }
     card.append(make('p','history-chart-footnote','当选人数占候选人数 '+model.percent.toFixed(2)+'%'));
    }else card.append(make('p','history-chart-empty','暂无可用候选人统计'));
   }else{
    card.append(make('p','history-chart-subtitle',model.subtitle));
    for(const bar of model.bars)appendBar(card,bar,model.type==='electorate'?root.HistoryObservationCore?.overviewBallotColor(selection.office,model.electorate):null);
   }
   rootNode.append(card);
  }
 }
 function renderOverviewCharts(){renderSharedOverviewCharts(el('historyOverviewCharts'),currentOverview,state)}
 function renderTurnoutCards(){
  const rootNode=el('historyOverviewCards');if(!rootNode)return;
  const context=overviewContextKey();
  if(renderedOverview===currentOverview&&renderedOverviewContext===context&&rootNode.childElementCount)return;
  renderedOverview=currentOverview;renderedOverviewContext=context;
  rootNode.replaceChildren();
  if(!currentOverview){
   const note=doc.createElement('p');note.className='history-overview-placeholder';
   const ready=Number(indexed?.snapshot?.year)===state.year&&root.History2022View?.routeReady?.({office:state.office,year:state.year});
   note.textContent=ready?'当前范围暂无可核实的概况资料。':'概况数据正在载入。';rootNode.append(note);
   if(el('historyOverviewNote'))el('historyOverviewNote').hidden=true;
   el('historyOverviewCharts')?.replaceChildren();root.IslandMapLayout?.updateOverview([],el('historyOverviewTitle')?.textContent);return;
  }
  for(const card of overviewCards(currentOverview)){
   const article=doc.createElement('article');article.className='history-overview-card';
   article.dataset.group=card.group;
   const label=doc.createElement('span'),strong=doc.createElement('strong'),detail=doc.createElement('small');
   label.textContent=card.label;strong.textContent=card.value;detail.textContent=card.detail;
   article.append(label,strong,detail);rootNode.append(article);
  }
  if(currentOverview.historicalOverall){
   const total=currentOverview.historicalOverall,fmt=n=>n.toLocaleString('zh-CN');
   for(const entry of [
    ['整届合计 · 选举人数',fmt(total.registeredVoters),'投票人数 '+fmt(total.ballotsCast)],
    ['整届合计 · 投票率',total.turnout.toFixed(2)+'%',
     '有效票 '+fmt(total.validVotes)+' · 无效票 '+fmt(total.invalidVotes)]
   ]){
    const article=doc.createElement('article');article.className='history-overview-card';
    article.dataset.group='whole-election';
    for(const [tag,text] of [['span',entry[0]],['strong',entry[1]],['small',entry[2]]]){
     const node=doc.createElement(tag);node.textContent=text;article.append(node);
    }
    rootNode.append(article);
   }
   const note=doc.createElement('p');note.className='history-overview-placeholder';
   note.textContent='整届合计含区域与少数民族选举，不代表当前票种的投票数据。';
   rootNode.append(note);
  }
  root.IslandMapLayout?.updateOverview(overviewCards(currentOverview),el('historyOverviewTitle')?.textContent,{separateBallots:separateOverviewBallots(currentOverview),peopleNote:currentOverview.peopleNote});
  renderOverviewCharts();
  const note=el('historyOverviewNote');
  if(note){note.hidden=!(currentOverview.turnoutGroups?.length>1);note.textContent=separateOverviewBallots(currentOverview)?'各票种的选举人数、投票人数和有效票分别统计，不合并；同一选民可能同时参与区域票和政党票。':'上方指标按当届互斥选民类别汇总；未跨类别去重（若口径不同，可能被重复计入）。下方图表按类别分别统计，不合并。';}
 }
 let trendLoading=null;
 function syncTrends(){
  if(['governor','national-assembly','provincial-council'].includes(state.office)){root.HistoryTrendsUI?.close();const panel=el('historyTrendsPanel');if(state.view==='trends'&&panel&&!root.HistoryObservation){const note=doc.createElement('p');note.className='data-help';note.textContent=state.office==='provincial-council'?'目前仅开放1994年区域省议员地图；1989年资料待核。':state.office==='national-assembly'?'1996年区域代表与2005年名单票制度不同，不混合绘制趋势。':'台湾省长仅举行过1994年一次直接选举，不适用跨届趋势。请查看选举结果及概况。';panel.replaceChildren(note);}return}
  if(state.view!=='trends'||root.HistoryObservation&&root.HistoryObservation.tab()!=='trends'){root.HistoryTrendsUI?.close();return}
  if(root.HistoryTrendsUI){el('historyTrendModuleStatus')?.remove();root.HistoryTrendsUI.open(state);return}
  if(trendLoading)return;
  const panel=el('historyTrendsPanel');if(!panel)return;
  const status=document.createElement('div');status.id='historyTrendModuleStatus';status.className='data-help';status.setAttribute('role','status');status.textContent='正在载入历史趋势模块…';panel.replaceChildren(status);
  trendLoading=root.HistoryLoader.loadTrends().then(()=>{
   status.remove();if(state.view==='trends'&&root.History2022View?.active()&&(!root.HistoryObservation||root.HistoryObservation.tab()==='trends')){root.HistoryTrendsUI.open(state);root.dispatchEvent(new Event('site-route-change'))}
  }).catch(error=>{status.textContent='历史趋势模块载入失败：'+error.message+' ';const retry=document.createElement('button');retry.type='button';retry.className='button quiet';retry.textContent='重试';retry.onclick=()=>syncTrends();status.append(retry)}).finally(()=>{trendLoading=null});
 }
 function render(){
  if(root.History2022View?.villageActive?.())return;
  if(root.HistoryEarlyWorkspace?.active())return;
  state=readSelection();
  chooseOverviewOnMapChange();
  syncOverviewControls();
  const full=fullSelectionData();
  const scoped=indexed&&Number(indexed.snapshot?.year)===state.year?memo(workspaceMemo,JSON.stringify(['scope',state.year,state.office,state.electorate,overviewScope,overviewCounty,overviewArea]),()=>overviewRegionData(indexed,{
   year:state.year,office:state.office,electorate:state.electorate,scope:overviewScope,county:overviewCounty,area:overviewArea})):null;
  const focused=['district','town'].includes(overviewScope),useScoped=state.view==='overview'||focused;
  currentResult=(useScoped?scoped?.result:full?.result)||null;
  currentOverview=(useScoped?scoped?.overview:full?.overview)||null;
  renderOverviewScope(scoped);
   const electorateBox=el('historyElectorateBox');if(electorateBox)electorateBox.hidden=!['council','legislative'].includes(state.office);
  const electorate=el('historyElectorate');if(electorate){
   if(state.office==='council'||state.office==='legislative'){
    const options=electorateOptions(state.office,state.year);
    if([...electorate.options].map(o=>o.value).join('|')!==options.map(([v])=>v).join('|'))electorate.replaceChildren(...options.map(([value,label])=>new Option(label,value)));
    electorate.value=state.electorate;
   }else if(state.office==='national-assembly')electorate.value=state.year===1996?'regional':'party';else electorate.value='regional';
  }
  if(el('historyViewCandidates'))el('historyViewCandidates').textContent=state.office==='national-assembly'&&state.year===2005?'名单票结果':'候选人结果';
  if(el('historyCandidatesPanel'))el('historyCandidatesPanel').setAttribute('aria-label',state.office==='national-assembly'&&state.year===2005?'名单票结果':'候选人结果');
  const searchLabel=doc.querySelector('label[for="historySearch"]');if(searchLabel)searchLabel.textContent=state.office==='national-assembly'&&state.year===2005?'搜索地区或政党、联盟':'搜索候选人、地区或政党';
  const panels={map:'historyMapPanel',candidates:'historyCandidatesPanel',overview:'historyOverviewPanel',trends:'historyTrendsPanel'};
  for(const [view,id] of Object.entries(panels)){const node=el(id);if(node)node.hidden=state.view!==view||view==='trends'&&root.HistoryObservation&&root.HistoryObservation.tab()!=='trends'}
  for(const view of VIEWS){if(view==='trends'&&root.HistoryObservation)continue;const button=el('historyView'+view[0].toUpperCase()+view.slice(1));if(button){const selected=state.view===view;button.classList.toggle('active',selected);button.setAttribute('aria-pressed',String(selected))}}
  syncTrends();
  if(el('historyOpenTrends'))el('historyOpenTrends').textContent='跨届趋势 →';
  if(el('historyOpenTrends'))el('historyOpenTrends').hidden=['governor','national-assembly','provincial-council'].includes(state.office);
  if(el('historyExportCsv')){const csv=el('historyExportCsv');csv.textContent=state.view==='trends'?'导出历史趋势 CSV':'导出当前结果 CSV';csv.title=state.view==='trends'?'导出当前趋势范围':'导出当前选举范围的完整结果，不受候选人搜索、政党筛选或分页影响';csv.disabled=!currentResult&&state.view!=='trends';if(el('historyExportExcel'))el('historyExportExcel').disabled=csv.disabled;}
  renderTurnoutCards();const coverage=el('historyCoverage');
  if(coverage&&!currentResult)coverage.textContent=Number(indexed?.snapshot?.year)===state.year&&indexed.snapshot.elections?.some(e=>e.office===state.office)?'当前范围暂无可核实选举资料。':'正在载入当前选举资料…';
  if(coverage&&currentResult){coverage.textContent=state.office==='provincial-council'?'区域省议员：县市为法定选区，少数民族结果另列。台北县原表支持现有县级票数；政大汇总仍差180票。':state.office==='national-assembly'?(state.year===1996?'区域代表：228席；少数民族6席、旧制名单100席另列。':'名单票：12组名单，300席仅全部地区分配。'):state.office==='legislative'?'当前票种：'+(root.HistoryLegislative?.ballots(state.year).find(x=>x.value===state.electorate)?.label||'立法机构民代')+' · '+currentResult.contests.length+'个统计区域 · '+currentResult.candidacies.length+'条结果。':'当前范围：'+currentResult.contests.length+'个选举区 · '+currentResult.candidacies.length+'条候选人记录。';
   const missing=overviewMissingStats(currentOverview);
   if(scoped?.noElection)coverage.textContent='该地区当届未举行此类选举，不适用投票统计。';
   else if(scoped?.scopeStatus==='unverified')coverage.textContent='当前县市选举目录或历史范围待核，不能认定未举行选举。';
   else if(missing.length)coverage.append((separateOverviewBallots(currentOverview)?' 部分票种统计待补或待核：':' 统计待补或待核：')+missing.join('、')+'。缺值不按0计算。');
  }emit();return{...state};
 }
 function restoreRouteView(route){
  if(root.HistoryEarlyWorkspace?.active())return root.HistoryEarlyWorkspace.setView(route.view);
  const v=VIEWS.has(route.view)?route.view:'candidates';
  state=normalizeSelection({...readSelection(),view:v});
  if(v==='overview'&&['all','county','district','town'].includes(route.scope)){
   overviewInitialized=true;overviewContext=overviewContextKey();overviewSidebarKey=sidebarScopeKey();
   overviewScope=route.scope;overviewCounty=route.overviewCounty||state.county;overviewMapCounty=state.county;overviewArea=route.overviewArea||'';
   changeOverviewMap();
  }else render();
 }
 function setView(view){if(root.HistoryEarlyWorkspace?.active())return root.HistoryEarlyWorkspace.setView(view);state=normalizeSelection({...readSelection(),view});
  render()}
 function activate(initialSelection={}){
  const target=normalizeSelection({...state,...initialSelection});state=target;active=true;
  root.History2022View?.activate?.();
  if(el('historyYear'))el('historyYear').value=String(target.year);
  const controls=[['historyOffice',target.office],['historyElectorate',target.electorate],['historyCounty',target.county],['historyScale',['legislative','national-assembly','provincial-council'].includes(target.office)?target.level:target.level==='town'?'town':'district'],['historyMetric',target.metric]];
  for(const [id,value] of controls){const node=el(id);if(node&&node.value!==value){node.value=value;node.dispatchEvent(new Event('change',{bubbles:true}))}}
  render();return{...state};
 }
 function deactivate(){active=false;root.History2022View?.deactivate?.()}
 function openContest(contestId){
  if(!indexed||!root.HistoryCore)return;
  const result=root.HistoryCore.filter(indexed,{year:state.year,office:state.office,contestId}),summary=result.summaries[0];if(!summary)return;
  root.History2022View?.openContest?.(contestId,summary);
 }
 function exportCsv(format){
  if(root.HistoryEarlyWorkspace?.active())return root.HistoryEarlyWorkspace.exportCsv(format);
  if(state.view==='trends')return root.HistoryTrendsUI?.exportCsv(format);
  if(!currentResult)return;
  const s=csvScopeSelection(state,{scope:overviewScope,county:overviewCounty,area:overviewArea},{focus:el('historyFocus')?.value,townFocus:el('historyTownFocus')?.value});
  const snapshot=indexed?.snapshot||{},town=s.level==='town';
  const content=s.office==='national-assembly'&&s.year===1996?root.HistoryAssembly1996.exportSelection(snapshot,s,csvSimplify):
   s.office==='provincial-council'?root.HistoryProvincialCouncil.exportSelection(snapshot,s,csvSimplify):
   s.office==='national-assembly'?root.HistoryNationalAssembly.exportSelection(snapshot,s,csvSimplify):
   s.office==='governor'?governorCsv(snapshot,s,csvSimplify):
   s.office==='council'&&town?councilTownCsv(snapshot,s):
   s.office==='mayor'&&town?mayorTownCsv(snapshot,s):
   s.office==='legislative'?root.HistoryLegislativeData?.exportCsv(snapshot,s):
   s.office==='president'&&town?presidentialTownCsv(snapshot,s):historyCsv(currentResult,s);
  if(typeof content!=='string'||!content)return;
  const areaLabel=s.area&&(indexed?.contestsById?.get(s.area)?.district_name||s.area.replace(/^town:/,'').replace(/\|/g,'-'));
  const stem=exportStem({...s,publicationStatus:snapshot.year===s.year?snapshot.publicationStatus:undefined})+(s.office==='mayor'&&town?'-乡镇市区':'')+(areaLabel?'-'+areaLabel.replace(/[\\/:*?"<>|]/g,'_'):'');
  const excel=format==='xlsx',blob=new Blob([excel?root.HistoryObservationCore.resultWorkbook(content):content],{type:excel?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),link=doc.createElement('a');link.href=url;link.download=stem+(excel?'.xlsx':'.csv');link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 for(const id of ['historyYear','historyOffice','historyElectorate','historyScale','historyMetric'])el(id)?.addEventListener('change',render);
 el('historyCounty')?.addEventListener('change',render);
 el('historyOverviewScope')?.addEventListener('change',event=>{overviewScope=event.target.value;overviewArea='';changeOverviewMap()});
 el('historyOverviewCounty')?.addEventListener('change',event=>{overviewCounty=event.target.value||'';overviewArea='';changeOverviewMap()});
 el('historyOverviewContest')?.addEventListener('change',event=>{overviewArea=event.target.value||'';changeOverviewMap()});
 for(const [view,id] of [['candidates','historyViewCandidates'],['overview','historyViewOverview'],['trends','historyViewTrends']])el(id)?.addEventListener('click',()=>setView(view));
 for(const id of ['workspacePrediction','workspaceFree'])el(id)?.addEventListener('click',()=>{active=false});
 function setSnapshot(snapshot){try{indexed=root.HistoryCore.index(snapshot);resetWorkspaceMemo();render();return true}catch(error){if(el('historyLoadStatus')){el('historyLoadStatus').hidden=false;el('historyLoadStatus').textContent='历史数据版本不兼容，请切换年份或刷新网页。'};return false}}
 root.addEventListener('historysnapshotready',event=>setSnapshot(event.detail.snapshot));
 const existing=root.History2022View?.snapshot?.();if(existing)setSnapshot(existing);
 const heading=el('historyResultSection')?.querySelector('.history-result-heading');if(heading&&!el('historyExportCsv')){const button=doc.createElement('button');button.type='button';button.id='historyExportCsv';button.className='button quiet';button.textContent='导出当前结果 CSV';button.onclick=exportCsv;const excel=button.cloneNode(false);excel.id='historyExportExcel';excel.textContent='Excel';excel.onclick=()=>exportCsv('xlsx');heading.append(button,excel)}
 root.HistoryWorkspace={...api,renderSharedOverviewCharts,activate,deactivate,restoreRouteView,selection:()=>root.HistoryEarlyWorkspace?.active()?root.HistoryEarlyWorkspace.route():({...state}),render,openContest,
  openContestOverview,openFeatureOverview,contestForFeature,selectedOverviewContest:()=>overviewContestId,
  selectedOverviewScope:()=>({scope:overviewScope,county:overviewCounty,area:overviewArea}),
  setSnapshot,exportCsv,result:()=>currentResult,overview:()=>currentOverview,active:()=>active};
})(typeof window==='undefined'?{}:window);
