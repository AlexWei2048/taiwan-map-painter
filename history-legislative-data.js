/* Historical legislative results: separate national constituencies from local
 * vote geography. Every local tally comes from source rows, never allocation. */
(function(root){
 'use strict';
 const Core=typeof module!=='undefined'&&module.exports?require('./history-core.js'):root.HistoryCore;
 const Turnout=typeof module!=='undefined'&&module.exports?require('./history-legislative-turnout.js'):root.HistoryLegislativeTurnout;
 const Party=typeof module!=='undefined'&&module.exports?require('./history-legislative-party.js'):root.HistoryLegislativeParty;
 const legislativeTownRows=s=>s.legislativeTownRows||(root.HistoryLegislative||(typeof module!=='undefined'&&module.exports?require('./history-legislative.js'):null))?.townRows(s)||[];
 const BALLOT_LABELS={regional:'区域民代',plains:'平地少数民族民代',mountain:'山地少数民族民代',party:'不分区政党票'};
 const accept=(id,ballot)=>ballot==='all'||id===ballot||ballot==='minority'&&['plains','mountain','indigenous'].includes(id);
 const compare=(a,b)=>Core.compareResultRows(a,b,'council');
 const minorityDistrict=r=>r.electorate==='plains'?'平地少数民族选区':r.electorate==='mountain'?'山地少数民族选区':'';
 const displayDistrict=r=>minorityDistrict(r)?minorityDistrict(r)+(r.town?' · '+r.town:''):(r.town&&r.electorate==='regional'?[r.town,r.district].filter(Boolean).join(' · '):r.town||r.district||'');
 const townKey=r=>r.electorate==='regional'?r.town+'|'+r.district:r.town;
 const matchTown=(r,area)=>!area||(area.startsWith('town:')?area.slice(5)===r.town+'|'+r.electorate+'|'+r.district:r.town===area);
 function regionChoices(indexed,selection={}){
  if(indexed?.snapshot?.office!=='legislative')return{counties:[],areas:[]};
  const s=indexed.snapshot,electorate=selection.electorate||'regional';
  const valid=new Set(s.rows.filter(r=>r.electorate==='regional'&&r.level==='county').map(r=>r.county));
  const counties=[...new Set(s.rows.filter(r=>accept(r.electorate,electorate)&&r.level==='county'&&valid.has(r.county)).map(r=>r.county))]
   .sort((a,b)=>compare({county_name:a},{county_name:b}));
  const county=selection.county||'';
  let areas=electorate==='regional'&&selection.scope!=='town'?s.contests.filter(c=>c.electorate==='regional'&&c.county_name===county)
   .map(c=>({value:c.contest_id,label:c.district_name})):
   [...new Set([...legislativeTownRows(s).filter(r=>accept(r.electorate,electorate)&&r.level==='town'&&r.county===county).map(r=>r.town),...(selection.scope==='town'?(selection.towns||[]).filter(f=>f.county===county).map(f=>f.name):[])])]
    .map(town=>({value:town,label:town}));
  if(selection.scope==='town'&&electorate==='regional'){const rows=legislativeTownRows(s).filter(r=>r.county===county&&r.electorate==='regional');areas=areas.flatMap(a=>{const ds=[...new Set(rows.filter(r=>r.town===a.value).map(r=>r.district))];return ds.length>1?ds.map(d=>({value:'town:'+a.value+'|regional|'+d,label:a.value+' · '+d})):[a]})}
  areas.sort((a,b)=>a.label.localeCompare(b.label,'zh',{numeric:true}));
  return{counties,areas};
 }
 // Party-vote rows represent parties, not individual list nominees.
 // List and indigenous seats are assigned in the all-area constituency,
 // never separately to counties or towns.
 function partyPeople(indexed,year,overview,local=false){
  const rows=(indexed.snapshot.rows||[]).filter(r=>r.electorate==='party'&&r.level==='national'&&r.party&&!/^(无党籍|無黨籍)/.test(r.party));
  const parties=new Set(rows.map(r=>Core.partyIdentity(r.party))).size||null;
  const nominees=Party?.nominationCount(year)??null,official=Party?.VERIFIED?.[year];
  const seats=official?Object.values(official).reduce((n,v)=>n+v,0):null;
  const old=year<2008,prefix=local?'全台':'',kind=old?'名单（含侨选）':'名单';
  return {...overview,candidateCount:local?null:nominees,electedCount:local?null:seats,partyCount:parties,hidePeopleMetrics:local,
   peopleMetrics:[{label:prefix+kind+'提名人数',value:nominees,detail:'正式政党名单提名人数，不是政党票记录条数'},
    {label:prefix+kind+'当选人数',value:seats,detail:'按当届正式名单席次统计，不按地方得票分配'},
    {label:old?'参与名单席次计算政党数':'参选政党数',value:parties,detail:'全台政党名单计票记录中的不同政党'}],
   peopleNote:local?'名单提名及当选人数均为全台统计；本地区仅统计得票。':old?'旧制名单含不分区及侨选，没有独立政党票。':'名单人数按正式提名及分配席次统计。',
   peopleComparison:!local};
 }
 function localResult(indexed,selection={}){
  if(indexed?.snapshot?.office!=='legislative')return null;
  const s=indexed.snapshot,year=Number(selection.year||s.year),electorate=selection.electorate||'regional',
   scope=selection.scope||'all',county=String(selection.county||''),area=String(selection.area||'');
  if(electorate==='all'||electorate==='minority'){
   const ids=electorate==='minority'?['plains','mountain']:['regional','party','plains','mountain'],parts=ids.map(id=>localResult(indexed,{...selection,electorate:id,scope:scope==='town'||electorate==='minority'?scope:county?'county':'all',area:scope==='town'||electorate==='minority'?area:''})).filter(Boolean);
   if(!parts.length)return null;
   const result={index:indexed,selection:{year,office:'legislative',electorate,countyId:county||''},contests:parts.flatMap(p=>p.result.contests),candidacies:parts.flatMap(p=>p.result.candidacies),summaries:parts.flatMap(p=>p.result.summaries)};
   const groups=parts.flatMap(p=>p.overview.turnoutGroups||[]),national=!county&&scope!=='town',regional=parts.find(p=>p.result.selection.electorate==='regional')?.overview;
   const sumPeople=key=>parts.length===ids.length&&parts.every(p=>Number.isFinite(p.overview[key]))?parts.reduce((n,p)=>n+p.overview[key],0):null;
   const candidateCount=national?sumPeople('candidateCount'):regional?.candidateCount??null;
   const electedCount=national?sumPeople('electedCount'):regional?.electedCount??null;
   const overview={...Core.overview(result),registeredVoters:null,ballotsCast:null,validVotes:null,invalidVotes:null,turnout:null,turnoutGroups:groups,separateBallots:groups.length>1,candidateCount,electedCount};
   if(!national){overview.peopleMetrics=regional?[
    {label:scope==='town'?'涉及区域候选人数':'区域候选人数',value:candidateCount,detail:'仅区域民代；不含全台名单及少数民族选区'},
    ...(scope==='town'?[]:[{label:'区域当选人数',value:electedCount,detail:'仅本县市区域选区正式当选人'}])]:parts.flatMap(p=>p.overview.peopleMetrics||[]);
    overview.peopleNote=regional?'人数仅统计区域民代；名单及少数民族席次不按县市分配。':'少数民族席次按全台选区产生，本地区仅统计得票。';
    overview.hidePeopleMetrics=scope==='town'||!regional;
    overview.peopleComparison=!!regional&&scope!=='town';
   }
   return{result,overview,scope:scope==='town'||electorate==='minority'?scope:county?'county':'all',county,area:scope==='town'||electorate==='minority'?area:''};
  }
  if(scope==='all'||scope==='national'){
   const result=Core.filter(indexed,{year,office:'legislative',electorate});
   let overview=Turnout.enrich(Core.overview(result),{year,electorate,scope:'all'});if(electorate==='party')overview=partyPeople(indexed,year,overview);
   return{result,overview,scope:'all',county:'',area:''};
  }
  if(!county)return null;
  if(electorate==='regional'&&scope!=='town'){
   const selected=s.contests.filter(c=>c.electorate==='regional'&&c.county_name===county);
   if(!selected.length)return null;
   const query={year,office:'legislative',electorate,countyId:selected[0].county_id};
   if(scope==='district'){
    const contest=selected.find(c=>c.contest_id===area);if(!contest)return null;
    query.contestId=contest.contest_id;
   }
   const result=Core.filter(indexed,query);
   const districtNumber=scope==='district'&&result.contests.length===1?
    String(root.HistoryLegislative?.districtNumber(result.contests[0].district_name)||
      Core.districtNumber(result.contests[0].district_name)||''):'';
   return{result,overview:Turnout.enrich(Core.overview(result),{
    year,electorate,scope,county,area,districtNumber,contests:result.contests.length}),scope,county,area};
  }
  const level=scope==='town'?'town':'county';
  const allTownRows=level==='town'?legislativeTownRows(s):[];
  const rows=(level==='town'?allTownRows:s.rows).filter(r=>r.electorate===electorate&&r.level===level&&r.county===county&&
   (level!=='town'||matchTown(r,area)&&(!selection.focus||!selection.focus.startsWith('district:')||selection.focus.slice(9)===r.electorate+'|'+r.district)));
  if(!rows.length&&scope!=='town')return null;
  const groups=new Map();
  for(const r of rows){
   const key=level==='town'?townKey(r):county;
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(r);
  }
  const contests=[],candidacies=[],summaries=[];
  for(const [key,part] of groups){
   const contest_id='legislative:'+year+':'+electorate+':local:'+county+':'+key;
   const valid_votes=part.reduce((n,r)=>n+Number(r.votes||0),0);
   const contest={contest_id,election_id:'legislative:'+year+':'+electorate,
    county_id:'historical:'+year+':'+county,county_name:county,district_name:level==='town'?displayDistrict(part[0]):key,
    electorate,valid_votes,registered_voters:null,ballots_cast:null,invalid_votes:null};
   const profiles=s.geographicProfiles?.[electorate];
   const profile=level==='town'?profiles?.town?.[county]?.[part[0].town]:profiles?.county?.[county];
   if(profile?.[2]===valid_votes&&(level!=='town'||electorate!=='regional'||new Set(allTownRows.filter(r=>r.electorate===electorate&&r.county===county&&r.town===part[0].town).map(r=>r.district)).size===1)){
    [contest.registered_voters,contest.ballots_cast,,contest.invalid_votes]=profile;
   }
   const rows=part.map((r,i)=>({
    candidacy_id:contest_id+':'+i,contest_id,candidate_name:r.name,party_name:r.party,
    ballot_number:r.number||null,gender:r.gender??null,incumbent_at_election:r.incumbent??null,
    votes:r.votes,vote_share:valid_votes?r.votes/valid_votes*100:0,
    elected_official:r.electorate!=='party'&&r.elected===true
   }));
   rows.sort((a,b)=>b.votes-a.votes);
   contests.push(contest);candidacies.push(...rows);
   summaries.push({contest,candidacies:rows,leader:rows[0]||null,winners:[],validVotes:valid_votes,partySeats:new Map()});
  }
  const result={index:indexed,selection:{year,office:'legislative',electorate,countyId:county},
   contests,candidacies,summaries};
  let overview={...(scope==='town'&&electorate==='regional'&&(contests.length>1||area.startsWith('town:')||selection.focus?.startsWith('district:'))?Core.overview(result):Turnout.enrich(Core.overview(result),{year,electorate,scope,county,area})),...(scope==='town'&&!rows.length?{validVotes:null,registeredVoters:null,ballotsCast:null,invalidVotes:null,turnout:null}:{}),electedCount:null,incumbentCount:null};
  if(electorate==='party')overview=partyPeople(indexed,year,overview,true);
  else if(['plains','mountain','indigenous'].includes(electorate)){
   const official=Core.filter(indexed,{year,office:'legislative',electorate}),o=Core.overview(official),valid=official.candidacies.length>0;
   const name=electorate==='plains'?'平地':electorate==='mountain'?'山地':'合设';
   overview={...overview,candidateCount:null,electedCount:null,peopleMetrics:[
    {label:'全台'+name+'候选人数',value:valid?o.candidateCount:null,detail:'全台少数民族选区候选人'},
    {label:'全台'+name+'当选人数',value:valid&&official.candidacies.every(c=>typeof c.elected_official==='boolean')?o.electedCount:null,detail:'全台少数民族选区正式当选人'}],
    peopleNote:'少数民族民代由全台选区选出，本地区仅统计得票。',hidePeopleMetrics:true,peopleComparison:false};
  }else if(scope==='town'){
   const ids=new Set(rows.map(r=>[r.county,r.district,r.number,r.name].join('|')));
   overview={...overview,candidateCount:rows.length?ids.size:null,electedCount:null,peopleMetrics:[{label:'涉及候选人数',value:rows.length?ids.size:null,detail:'按原区域选区和候选人去重'}],peopleNote:'乡镇市区得票不单独产生当选席次。',hidePeopleMetrics:true,peopleComparison:false};
  }
  return{result,overview,
   scope,county,area,geographicVoteOnly:true};
 }
 function exportCsv(snapshot,selection={}){
  if(snapshot?.office!=='legislative')return Core.csv([['无立法机构民代资料']]);
  const year=Number(selection.year||snapshot.year),electorate=selection.electorate||'regional',
   level=electorate==='regional'&&selection.level!=='town'?'district':selection.scope==='all'?'national':year===1992&&!selection.county&&selection.level!=='town'&&['plains','mountain'].includes(electorate)?'national':selection.level==='national'?'national':
    selection.level==='town'?'town':'county',county=selection.county||'';
  if(electorate==='all'||electorate==='minority'){
   const ids=electorate==='minority'?['plains','mountain']:['regional','party','plains','mountain'],levels=Object.fromEntries(ids.map(id=>[id,selection.level==='town'?'town':id==='regional'?'district':selection.scope==='all'?'national':selection.scope==='county'?'county':electorate==='minority'?(selection.level==='town'?'town':year===1992&&!county?'national':'county'):county&&snapshot.rows.some(s=>s.electorate===id&&s.county===county&&s.level==='town')?'town':'county']));
   const records=(selection.level==='town'?legislativeTownRows(snapshot):snapshot.rows).filter(r=>ids.includes(r.electorate)&&(!county||r.county===county)&&r.level===levels[r.electorate]&&(!selection.area||r.level!=='town'||matchTown(r,selection.area))&&(!selection.town||r.level!=='town'||r.town===selection.town));
   const key=r=>[r.electorate,r.county,r.level==='district'?r.district:r.level==='town'?townKey(r):''].join('|'),totals=new Map();
   for(const r of records)totals.set(key(r),(totals.get(key(r))||0)+Number(r.votes||0));
   records.sort((a,b)=>['regional','party','plains','mountain'].indexOf(a.electorate)-['regional','party','plains','mountain'].indexOf(b.electorate)||key(a).localeCompare(key(b),'zh',{numeric:true})||b.votes-a.votes);
   return Core.csv([['年份','票种','县市','选区 / 乡镇市区','候选人 / 政党','号次','性别','选举时现任','所属政党','得票数','得票率','当选'],...records.map(r=>[year,BALLOT_LABELS[r.electorate],r.county,displayDistrict(r),r.name,r.electorate==='party'?'':r.number||'',r.electorate==='party'?'':r.gender||'',r.electorate!=='party'&&r.incumbent===true?'现任':'',r.party,r.votes,totals.get(key(r))>0?(r.votes/totals.get(key(r))*100).toFixed(2)+'%':'',r.electorate!=='party'&&r.elected?'是':''])]);
  }
  const focus=String(selection.focus||''),areaFocus=String(selection.area||''),
   selectedContest=selection.scope==='district'?(snapshot.contests||[]).find(c=>c.contest_id===areaFocus&&c.county_name===county&&c.electorate===electorate):null;
  const districtMatch=r=>{const key=selectedContest?.district_name||focus.replace(/^district:[^|]+\|/,'');const n=Core.districtNumber(key);return !!key&&(r.district===key||!!n&&Core.districtNumber(r.district)===n);};
  const records=(level==='town'?legislativeTownRows(snapshot):snapshot.rows).filter(r=>r.electorate===electorate&&r.level===level&&(!county||r.county===county)&&(!selection.town||level!=='town'||r.town===selection.town)&&
   (selection.scope!=='district'||!!selectedContest&&districtMatch(r))&&(!areaFocus||level!=='town'||matchTown(r,areaFocus))&&
   (!focus||level==='district'&&districtMatch(r)||level==='town'&&(focus.startsWith('district:')?focus.slice(9)===r.electorate+'|'+r.district:matchTown(r,focus))));
  const area=r=>level==='national'?'全区':level==='town'?r.county+'|'+townKey(r):
   electorate==='regional'?r.county+'|'+r.district:r.county;
  const totals=new Map();
  for(const r of records)totals.set(area(r),(totals.get(area(r))||0)+Number(r.votes||0));
  records.sort((a,b)=>compare(a,b)||area(a).localeCompare(area(b),'zh',{numeric:true})||b.votes-a.votes);
  const party=electorate==='party',label=root.HistoryLegislative?.ballots(year).find(x=>x.value===electorate)?.label||BALLOT_LABELS[electorate];
  const result=[['年份','票种','县市','选区 / 乡镇市区',party?'政党':'候选人',...(party?[]:['号次','性别','选举时现任']),
   '所属政党','得票数','得票率',...(party?[]:['当选'])]];
  for(const r of records){
   const total=totals.get(area(r))||0;
   result.push([year,label,level==='national'?'全部地区（含金门、马祖）':r.county,
    displayDistrict(r)||(level==='national'?'全区':''),r.name,...(party?[]:[r.number||'',r.gender||'',r.incumbent===true?'现任':'']),r.party,
    r.votes,total>0?(r.votes/total*100).toFixed(2)+'%':'',...(party?[]:[r.elected?'是':''])]);
  }
  return Core.csv(result);
 }
 const api={regionChoices,localResult,exportCsv};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else root.HistoryLegislativeData=api;
})(typeof window==='undefined'?{}:window);
