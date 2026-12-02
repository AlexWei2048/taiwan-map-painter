/* Read-only two-election comparison. One ballot and one geographic grain at a time. */
(function(root){
'use strict';
const Core=typeof module!=='undefined'&&module.exports?require('./history-core.js'):root.HistoryCore;
const number=v=>Number.isSafeInteger(v)&&v>=0;
const norm=v=>String(v??'').trim().replaceAll('臺','台').replaceAll('縣','县').replaceAll('無黨籍','无党籍');
const groupParty=v=>{const p=norm(v);return /^无党籍|^连署$/.test(p)?'无党籍（连署）':Core.partyIdentity(p)||'政党资料缺失'};
const blank=reason=>({complete:false,reason,valid:null,parties:{},leader:null,seats:null});
function verifiedProfile(checks,valid){
 if(!checks.length||!number(valid))return null;
 const p={registered:0,cast:0,valid:0,invalid:0};
 for(const {contest:c} of checks){
  if(![c.registered_voters,c.ballots_cast,c.valid_votes,c.invalid_votes].every(number)||c.ballots_cast>c.registered_voters||c.valid_votes+c.invalid_votes!==c.ballots_cast)return null;
  p.registered+=c.registered_voters;p.cast+=c.ballots_cast;p.valid+=c.valid_votes;p.invalid+=c.invalid_votes;
 }
 if(p.valid!==valid||!p.registered)return null;
 return {...p,turnout:p.cast/p.registered*100};
}
function profileChange(a,b,metric){const x=a?.complete?a.profile?.[metric]:null,y=b?.complete?b.profile?.[metric]:null;return Number.isFinite(x)&&Number.isFinite(y)?y-x:null}
function summarize(snapshot,office,ballot,normalize=norm){
 const n=v=>normalize(norm(v)),countyMap=new Map(),byContest=new Map();
 const ids=new Set((snapshot.elections||[]).filter(e=>e.office===office).map(e=>e.election_id));
 const accepts=e=>ballot==='all'||Core.identity(e)===ballot;
 const contests=(snapshot.contests||[]).filter(c=>ids.has(c.election_id)&&accepts(c.electorate));
 for(const c of snapshot.candidacies||[]){if(!byContest.has(c.contest_id))byContest.set(c.contest_id,[]);byContest.get(c.contest_id).push(c)}
 const geographic=office==='legislative'&&['party','plains','mountain'].includes(ballot);
 const seatAllowed=office!=='president'&&!geographic;
 const entries=new Map(),add=(county,record)=>{if(!county)return;if(!entries.has(county))entries.set(county,[]);entries.get(county).push(record)};
 if(geographic){
  const source=(snapshot.rows||[]).filter(row=>row.type===office&&row.level==='county'&&accepts(row.electorate)&&row.county&&!/全部地区|台闽地区|全台|全国/.test(row.county));
  if(ballot==='party'){
   const national=(snapshot.rows||[]).filter(r=>r.type===office&&Core.identity(r.electorate)===ballot&&r.level==='national'),expected=new Map(),actual=new Map(),seen=new Set();
   let ok=national.length>0&&source.length>0;
   for(const r of national){const k=groupParty(n(r.party||r.name));if(expected.has(k)||!number(r.votes)||k==='政党资料缺失')ok=false;expected.set(k,r.votes)}
   for(const r of source){const k=groupParty(n(r.party||r.name)),unique=n(r.county)+'|'+k;if(seen.has(unique)||!expected.has(k)||!number(r.votes))ok=false;seen.add(unique);actual.set(k,(actual.get(k)||0)+r.votes)}
   if(!ok||expected.size!==actual.size||[...expected].some(([k,v])=>actual.get(k)!==v))return {year:snapshot.year,office,ballot,all:blank('不分区县市政党票尚未与全区票数对账'),counties:new Map()};
  }else{
   const expected=new Map(),actual=new Map(),seen=new Set(),identity=(name,num,party)=>JSON.stringify([n(name),String(num??''),groupParty(n(party))]);
   let ok=contests.length>0&&source.length>0;
   for(const c of contests){const cs=byContest.get(c.contest_id)||[];if(!cs.length||!number(c.valid_votes)||cs.reduce((a,r)=>a+r.votes,0)!==c.valid_votes)ok=false;for(const r of cs){const k=identity(r.candidate_name,r.ballot_number,r.party_name);if(expected.has(k)||!number(r.votes)||!r.party_name||/缺失|待核|未知/.test(r.party_name))ok=false;expected.set(k,r.votes)}}
   for(const r of source){const k=identity(r.name,r.number,r.party),unique=n(r.county)+'|'+k;if(seen.has(unique)||!expected.has(k)||!number(r.votes))ok=false;seen.add(unique);actual.set(k,(actual.get(k)||0)+r.votes)}
   if(!ok||actual.size!==expected.size||[...expected].some(([k,v])=>actual.get(k)!==v))return {year:snapshot.year,office,ballot,all:blank('少数民族县市票数尚未逐候选人对账'),counties:new Map()};
  }
  for(const row of source)add(n(row.county),{votes:row.votes,party:row.party||(ballot==='party'?row.name:''),elected:false});
 }else{
  for(const c of contests){const county=n(c.county_name),cs=byContest.get(c.contest_id)||[];
   if(!county)continue;
   if(!countyMap.has(county))countyMap.set(county,[]);
   countyMap.get(county).push({contest:c,cs});
   for(const r of cs)add(county,{votes:r.votes,party:r.party_name,elected:r.elected_official});
  }
 }
 function aggregate(rows,checks,county=''){
  if(!rows.length)return blank('没有可核实的得票记录');
  if(rows.some(r=>!number(r.votes)))return blank('候选人得票缺失');
  if(checks.some(({contest:c,cs})=>!cs.length||number(c.valid_votes)&&cs.reduce((a,r)=>a+r.votes,0)!==c.valid_votes))return blank('候选人得票与有效票未对账');
  if(office==='township'&&(snapshot.elections||[]).some(e=>ids.has(e.election_id)&&e.coverage==='partial'))return blank('当届乡镇市区长档案尚不完整');
  if(office==='council'&&snapshot.year===1994&&(!county||county==='金门县'))return blank('1994年议员档案存在已知缺口');
  const valid=rows.reduce((s,r)=>s+r.votes,0);if(!number(valid)||!valid)return blank('有效票缺失或为零');
  const parties=Object.create(null);
  const seatComplete=seatAllowed&&checks.length>0&&checks.every(({contest:c,cs})=>number(c.seats)&&cs.every(r=>typeof r.elected_official==='boolean')&&cs.filter(r=>r.elected_official).length===c.seats);
  for(const r of rows){const party=groupParty(n(r.party)),p=parties[party]||(parties[party]={votes:0,share:0,seats:seatComplete?0:null});p.votes+=r.votes;if(seatComplete&&r.elected)p.seats++}
  for(const p of Object.values(parties))p.share=p.votes/valid*100;
  const metric=seatComplete?'seats':'votes',ranked=Object.entries(parties).sort((a,b)=>b[1][metric]-a[1][metric]);
  const leader=seatAllowed&&!seatComplete?null:ranked.length&&ranked[0][1][metric]>0?ranked.filter(x=>x[1][metric]===ranked[0][1][metric]).map(x=>x[0]):null;
  return {complete:true,reason:'',valid,parties,leader,seats:seatComplete?rows.filter(r=>r.elected).length:null,profile:geographic?null:verifiedProfile(checks,valid)};
 }
 const counties=new Map();
 for(const county of new Set([...countyMap.keys(),...entries.keys()]))counties.set(county,aggregate(entries.get(county)||[],countyMap.get(county)||[],county));
 const all=aggregate([...entries.values()].flat(),[...countyMap.values()].flat());
 if(office==='president'&&all.complete&&number(snapshot.national?.valid_votes)&&all.valid!==snapshot.national.valid_votes)Object.assign(all,blank('全台候选人得票与官方有效票不一致'));
 return {year:snapshot.year,office,ballot,all,counties};
}
function delta(a,b,party){
 const p=a?.complete?a.parties[party]:null,q=b?.complete?b.parties[party]:null;
 return {share:p&&q?q.share-p.share:null,votes:p&&q&&number(p.votes)&&number(q.votes)?q.votes-p.votes:null,seats:a?.complete&&b?.complete&&a.seats!==null&&b.seats!==null?(q?.seats||0)-(p?.seats||0):null};
}
// Compare town returns only after independent county/candidate reconciliation.
function regionalTownResults(snapshot,normalize=norm){
 const n=v=>normalize(norm(v)),ids=new Set((snapshot.elections||[]).filter(e=>e.office==='legislative').map(e=>e.election_id));
 const contests=(snapshot.contests||[]).filter(c=>ids.has(c.election_id)&&Core.identity(c.electorate)==='regional'),members=new Map(),byCounty=new Map(),result=new Map();
 const getCounty=county=>{if(!byCounty.has(county))byCounty.set(county,{districts:[],towns:new Map(),bad:false});return byCounty.get(county)};
 const knownParty=p=>String(p??'').trim()&&!/缺失|待核|未知/.test(p);
 const person=(name,no)=>n(name)&&number(Number(no))&&String(no??'').trim()!==''?JSON.stringify([n(name),Number(no)]):'';
 for(const r of snapshot.candidacies||[]){if(!members.has(r.contest_id))members.set(r.contest_id,[]);members.get(r.contest_id).push(r)}
 for(const c of contests){const county=n(c.county_name);if(!county)continue;const bucket=getCounty(county),expected=new Map(),cs=members.get(c.contest_id)||[];let bad=!number(c.valid_votes)||!c.valid_votes||!cs.length;
  for(const r of cs){const key=person(r.candidate_name,r.ballot_number);if(!key||expected.has(key)||!number(r.votes)||!knownParty(r.party_name)){bad=true;continue}expected.set(key,{votes:r.votes,party:groupParty(n(r.party_name))})}
  if([...expected.values()].reduce((a,r)=>a+r.votes,0)!==c.valid_votes)bad=true;
  bucket.districts.push({name:n(c.district_name),number:Core.districtNumber(c.district_number??c.district_name)||Core.districtNumber(c.district_name),expected,actual:new Map(),fragments:new Map(),bad});
 }
 for(const r of snapshot.rows||[]){
  if(r.type!=='legislative'||Core.identity(r.electorate)!=='regional'||r.level!=='town'||!r.county||!r.town)continue;
  const county=n(r.county),town=n(r.town),b=getCounty(county),exact=b.districts.filter(x=>x.name===n(r.district)),no=Core.districtNumber(r.district),matches=exact.length?exact:no?b.districts.filter(x=>x.number===no):[];
  if(!b.towns.has(town))b.towns.set(town,[]);
  if(matches.length!==1){b.bad=true;continue}
  const district=matches[0],key=person(r.name,r.number),expected=district.expected.get(key);
  if(!expected||!number(r.votes)||!knownParty(r.party)||groupParty(n(r.party))!==expected.party){district.bad=true;continue}
  if(!district.fragments.has(town))district.fragments.set(town,new Map());const fragment=district.fragments.get(town);
  if(fragment.has(key)){district.bad=true;continue}fragment.set(key,{party:expected.party,votes:r.votes});
  district.actual.set(key,(district.actual.get(key)||0)+r.votes);
 }
 for(const [county,b] of byCounty){
  // Every district must reconcile; a missing split fragment may affect any town in this county.
  const complete=!b.bad&&b.districts.length>0&&b.districts.every(x=>!x.bad&&x.fragments.size>0&&x.actual.size===x.expected.size&&[...x.expected].every(([k,v])=>x.actual.get(k)===v.votes)&&[...x.fragments.values()].every(m=>m.size===x.expected.size));
  if(complete)for(const district of b.districts)for(const [town,fragment] of district.fragments)b.towns.get(town).push(...fragment.values());
  for(const [town,rows] of b.towns){const key=county+'|'+town,valid=rows.reduce((a,r)=>a+r.votes,0);if(!complete||!valid){result.set(key,blank('区域民代乡镇分区得票尚未逐候选人对账'));continue}
   const parties=Object.create(null);for(const r of rows){const p=parties[r.party]||(parties[r.party]={votes:0,share:0,seats:null});p.votes+=r.votes}for(const p of Object.values(parties))p.share=p.votes/valid*100;
   const max=Math.max(...Object.values(parties).map(p=>p.votes));result.set(key,{complete:true,reason:'',valid,parties,seats:null,leader:Object.keys(parties).filter(p=>parties[p].votes===max),profile:null})
  }
 }
 return result
}
function metricState(entry,party,metric='votes'){
 if(!entry)return '无该地区记录';
 if(!entry.complete)return '资料待核实';
 if(metric==='seats'&&entry.seats===null)return '席次不适用或待核实';
 if(metric==='turnout'||metric==='registered')return Number.isFinite(entry.profile?.[metric])?'已核实':'统计待核实';
 if(party&&!Object.hasOwn(entry.parties||{},party))return '未见参选记录';
 return '已核实'
}

function summarizeTowns(snapshot,office,ballot,normalize=norm){
 const n=v=>normalize(norm(v)),base=summarize(snapshot,office,ballot,normalize),counties=new Map(),all=office==='township'?base.all:{...base.all,seats:null,leader:null};
 const result={year:snapshot.year,office,ballot,level:'town',all,counties};
 const partyList=office==='legislative'&&ballot==='party',minority=office==='legislative'&&['plains','mountain'].includes(ballot);
 // Older shards are accepted only when the same per-contest or per-candidate reconciliation below succeeds.
 if(office==='legislative'&&ballot==='regional'){for(const [k,v] of regionalTownResults(snapshot,normalize))counties.set(k,v);return result}
 if(office==='township'){
  const ids=new Set((snapshot.elections||[]).filter(e=>e.office===office).map(e=>e.election_id)),members=new Map(),seen=new Set();
  for(const r of snapshot.candidacies||[]){if(!members.has(r.contest_id))members.set(r.contest_id,[]);members.get(r.contest_id).push(r)}
  for(const contest of snapshot.contests||[]){
   if(!ids.has(contest.election_id)||!contest.county_name||!contest.district_name)continue;
   const key=n(contest.county_name)+'|'+n(contest.district_name),rs=members.get(contest.contest_id)||[];
   if(seen.has(key)){counties.set(key,blank('同名乡镇选举区无法唯一匹配'));continue}seen.add(key);
   if(contest.seats!==1||!number(contest.valid_votes)||!contest.valid_votes||!rs.length||rs.some(r=>!number(r.votes)||!r.party_name||/缺失|待核|未知/.test(r.party_name)||typeof r.elected_official!=='boolean')||rs.reduce((a,r)=>a+r.votes,0)!==contest.valid_votes||rs.filter(r=>r.elected_official).length!==1){counties.set(key,blank('乡镇市区长候选人或当选结果未能核实'));continue}
   const parties=Object.create(null),valid=contest.valid_votes;
   for(const r of rs){const p=groupParty(n(r.party_name)),v=parties[p]||(parties[p]={votes:0,share:0,seats:0});v.votes+=r.votes;if(r.elected_official)v.seats++}
   for(const p of Object.values(parties))p.share=p.votes/valid*100;
   counties.set(key,{complete:true,reason:'',valid,parties,seats:1,leader:Object.keys(parties).filter(p=>parties[p].seats===1),profile:verifiedProfile([{contest}],valid)});
  }
  return result;
 }
 if(!(['president','mayor'].includes(office)||partyList||minority))return result;
 const byCounty=new Map(),profiles=new Map(),identity=r=>partyList?n(r.party||r.name):[n(r.name),String(Number(r.number))].join('|');
 for(const p of snapshot.townProfiles||[])if(p.office===office&&(office!=='legislative'||p.electorate!=null&&Core.identity(p.electorate)===ballot))profiles.set(n(p.county)+'|'+n(p.town),p);
 for(const r of snapshot.rows||[]){
  if(r.type!==office||!(ballot==='all'||Core.identity(r.electorate)===ballot)||!['county','town'].includes(r.level)||!r.county||/全部地区|台闽地区|全台|全国/.test(r.county))continue;
  const county=n(r.county),b=byCounty.get(county)||{county:[],town:[]};byCounty.set(county,b);
  if(r.level==='county')b.county.push(r);else if(r.town)b.town.push(r);
 }
 for(const [county,b] of byCounty){
  const expected=new Map(),actual=new Map(),perTown=new Map();
  for(const r of b.county){const k=identity(r);if(!number(r.votes)||expected.has(k)){expected.clear();break}expected.set(k,r)}
  for(const r of b.town){const town=n(r.town),rs=perTown.get(town)||[];perTown.set(town,rs);rs.push(r);const k=identity(r);actual.set(k,(actual.get(k)??0)+(number(r.votes)?r.votes:NaN))}
  const countyResult=base.counties.get(county);
  const complete=countyResult?.complete&&expected.size>0&&actual.size===expected.size&&[...expected].every(([k,r])=>actual.get(k)===r.votes)&&[...expected.values()].reduce((a,r)=>a+r.votes,0)===countyResult.valid;
  for(const [town,rs] of perTown){
   const key=county+'|'+town,ids=rs.map(identity),verified=complete&&ids.length===expected.size&&new Set(ids).size===ids.length&&rs.every(r=>expected.has(identity(r))&&number(r.votes)&&groupParty(n(r.party))===groupParty(n(expected.get(identity(r)).party)));
   if(!verified){counties.set(key,blank('乡镇逐候选人得票尚未与县级结果对账'));continue}
   const valid=rs.reduce((a,r)=>a+r.votes,0);if(!valid){counties.set(key,blank('有效票缺失或为零'));continue}
   const parties=Object.create(null);for(const r of rs){const p=groupParty(n(r.party)),v=parties[p]||(parties[p]={votes:0,share:0,seats:null});v.votes+=r.votes}
   for(const p of Object.values(parties))p.share=p.votes/valid*100;
   const max=Math.max(...Object.values(parties).map(p=>p.votes)),leader=Object.keys(parties).filter(p=>parties[p].votes===max);
   const p=profiles.get(key);counties.set(key,{complete:true,reason:'',valid,parties,leader,seats:null,profile:p?verifiedProfile([{contest:p}],valid):null});
  }
 }
 return result;
}
// Attach only independently verified, same-ballot statistics to comparable results.
function legislativeProfiles(summary,turnout){
 if(summary.office!=='legislative'||!['regional','party'].includes(summary.ballot)||!turnout?.enrich||summary.ballot==='party'&&summary.year<2008)return summary;
 function attach(entry,scope,county='',area=''){
  if(!entry?.complete||!number(entry.valid))return;
  const v=turnout.enrich({validVotes:entry.valid},{year:summary.year,electorate:summary.ballot,scope,county,area});
  const p=verifiedProfile([{contest:{registered_voters:v.registeredVoters,ballots_cast:v.ballotsCast,valid_votes:v.validVotes,invalid_votes:v.invalidVotes}}],entry.valid);
  if(p&&entry.profile&&['registered','cast','valid','invalid'].some(k=>entry.profile[k]!==p[k]))entry.profile=null;
  else if(p)entry.profile=p;
 }
 attach(summary.all,'all');
 for(const [key,entry] of summary.counties){const [county,area]=key.split('|');attach(entry,summary.level==='town'?'town':'county',county,area||'')}
 return summary;
}
const changedFamilies=new Set(['台中市','台南市','高雄市']);
function comparableCounty(county,a,b){
 if(!a||!b)return false;
 if(a.level==='town'||b.level==='town')return a.level===b.level&&a.year>=2014&&b.year>=2014&&county.includes('|');
 // 2010/2009 batch already uses the merged cities, not the previous city boundary.
 if(changedFamilies.has(county)&&((a.year<2010)!==(b.year<2010)))return false;
 return true;
}
function turnover(a,b){
 if(!a?.complete||!b?.complete||a.seats!==1||b.seats!==1||a.leader?.length!==1||b.leader?.length!==1)return null;
 const from=a.leader[0],to=b.leader[0];
 if([from,to].includes('政党资料缺失'))return null;
 return {from,to,changed:from!==to};
}
function countyChange(a,b,county,party,mode){
 if(!comparableCounty(county,a,b)||!a.counties.has(county)||!b.counties.has(county))return null;
 const x=a.counties.get(county),y=b.counties.get(county);
 if(mode==='turnover')return a.office===b.office&&(a.office==='mayor'&&a.level!=='town'||a.office==='township'&&a.level==='town')?turnover(x,y):null;
 if(['turnout','registered'].includes(mode))return profileChange(x,y,mode);
 if(!party)return null;
 const d=delta(x,y,party);return mode==='seats'?d.seats:mode==='share'?d.share:mode==='votes'?d.votes:null;
}
// Use the same verified deltas as the comparison maps. Missing participation
// or changed geography must not silently become a zero vote result.
function changeRanking(a,b,party,mode,order='desc',areas=[]){
 if(!a||!b||a.office!==b.office||a.ballot!==b.ballot||a.level!==b.level)return [];
 const names=[...new Set([...areas,...a.counties.keys(),...b.counties.keys()])];
 const rows=names.map(area=>{
  const x=a.counties.get(area),y=b.counties.get(area),value=countyChange(a,b,area,party,mode);
  const side=e=>!e?.complete?null:mode==='seats'?(e.seats==null?null:e.parties[party]?.seats||0):['registered','turnout'].includes(mode)?e.profile?.[mode]??null:e.parties[party]?.[mode]??null;
  const reason=Number.isFinite(value)?'':!comparableCounty(area,a,b)?'行政区范围不同':!x||!y?'缺少一届地区记录或不适用':!x.complete||!y.complete?[!x.complete?'左届：'+(x.reason||'资料待核实'):'',!y.complete?'右届：'+(y.reason||'资料待核实'):''].filter(Boolean).join('；'):['votes','share'].includes(mode)&&(!Object.hasOwn(x.parties,party)||!Object.hasOwn(y.parties,party))?'至少一届未见该党参选记录':mode==='seats'?'席次不适用或待核实':'统计资料待核实';
  return {area,left:side(x),right:side(y),value:Number.isFinite(value)?value:null,reason};
 });
 return rows.sort((x,y)=>{
  if(x.value===null||y.value===null)return x.value===null&&y.value===null?x.area.localeCompare(y.area,'zh-CN'):x.value===null?1:-1;
  return (order==='asc'?x.value-y.value:order==='abs'?Math.abs(y.value)-Math.abs(x.value):y.value-x.value)||x.area.localeCompare(y.area,'zh-CN');
 });
}
function csvCell(value){
 let text=String(value??'');
 // Protect text cells from spreadsheet formula execution. Preserve signed numeric values.
 if(typeof value!=='number'&&/^[\s]*[=+\-@\t\r\n]/.test(text))text="'"+text;
 return '"'+text.replaceAll('"','""')+'"';
}
function profileCSV(a,b){const rows=[['地区','左届','右届','左届选举人数','右届选举人数','选举人数变化','左届投票率(%)','右届投票率(%)','投票率变化(百分点)']];for(const k of ['',...new Set([...a.counties.keys(),...b.counties.keys()])]){const x=k?a.counties.get(k):a.all,y=k?b.counties.get(k):b.all,ok=!k||comparableCounty(k,a,b);rows.push([k?k.replace('|',' · '):'全部地区',a.year,b.year,x?.profile?.registered,y?.profile?.registered,ok?profileChange(x,y,'registered'):null,x?.profile?.turnout,y?.profile?.turnout,ok?profileChange(x,y,'turnout'):null])}return '\ufeff'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n')}
function comparisonCSV(a,b,scope=''){
 const counties=scope?[scope]:[...new Set([...a.counties.keys(),...b.counties.keys()])].sort((x,y)=>x.localeCompare(y,'zh-CN'));
 const officeLabel={mayor:'县市长',council:'县市议员',township:'乡镇市区长',president:'台湾地区领导人',legislative:'立法机构民代'}[a.office]||a.office,ballotLabel={all:'全部',regional:'区域',plains:'平地少数民族',mountain:'山地少数民族',indigenous:'少数民族（合设）',party:'不分区政党票'}[a.ballot]||a.ballot;
 const header=['选举类别','票种','左届','右届',a.level==='town'?'县市及乡镇市区':'县市','政党','左届得票数','右届得票数','左届得票率(%)','右届得票率(%)','得票率变化(百分点)','得票数变化','左届席次','右届席次','席次变化','左届当选政党','右届当选政党','比较说明'];
 const rows=[header];
 for(const county of ['',...counties]){
  const x=county?a.counties.get(county):a.all,y=county?b.counties.get(county):b.all;
  const same=!county||comparableCounty(county,a,b)&&!!x&&!!y;
  const parties=[...new Set([...Object.keys(x?.parties||{}),...Object.keys(y?.parties||{})])].sort((p,q)=>p.localeCompare(q,'zh-CN'));
  const reason=!same?'当届行政区范围不同或资料不存在':[x?.complete?'':x?.reason||'左届无资料',y?.complete?'':y?.reason||'右届无资料'].filter(Boolean).join('；');
  const t=county&&same&&(a.office==='mayor'&&a.level!=='town'||a.office==='township'&&a.level==='town')?turnover(x,y):null;
  for(const p of parties.length?parties:['']){
   const l=x?.complete?x.parties[p]:null,r=y?.complete?y.parties[p]:null,d=same?delta(x,y,p):{};
   rows.push([officeLabel,ballotLabel,a.year,b.year,county?county.replace('|',' · '):'全部地区',p,l?.votes,r?.votes,l?.share,r?.share,d.share,d.votes,x?.complete&&x.seats!==null?(l?.seats||0):null,y?.complete&&y.seats!==null?(r?.seats||0):null,d.seats,t?.from,t?.to,reason]);
  }
 }
 return '\ufeff'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n');
}
const api={summarize,summarizeTowns,regionalTownResults,metricState,legislativeProfiles,delta,comparableCounty,turnover,countyChange,changeRanking,comparisonCSV,profileCSV,verifiedProfile,profileChange};
if(typeof module!=='undefined'&&module.exports){module.exports=api;return}
root.HistoryCompare=api;
const doc=root.document,$=id=>doc.getElementById(id),open=$('historyCompareOpen');if(!open)return;
const dialog=$('historyCompareDialog'),office=$('compareOffice'),ballot=$('compareBallot'),left=$('compareYearA'),right=$('compareYearB'),party=$('compareParty'),status=$('compareStatus'),county=$('compareCounty');
const node=(tag,t)=>{const e=doc.createElement(tag);if(t!==undefined)e.textContent=t;return e};
const svg=(tag,attrs={})=>{const e=doc.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);return e};
const normalize=v=>typeof simplify==='function'?simplify(String(v||'')):norm(v);
let token=0,models=null,baseBox=null,zoom=1,offsetX=0,offsetY=0,chosen='',savedCompare=null,drawnModels=null,drawnMode='',drawnChosen='';
const cache=new Map();
const mode=$('compareMode'),level=$('compareLevel');
const ranking=$('compareRanking'),rankOrder=$('compareRankOrder'),rankMissing=$('compareRankMissing'),rankSearch=$('compareRankSearch');let rankingLimit=30;
const shapeKey=f=>level.value==='town'?normalize(f.county)+'|'+normalize(f.name||f.town):normalize(f.name||f.county);
const areaLabel=k=>String(k).replace('|',' · ');
function syncLevel(){const enabled=(['mayor','president','township'].includes(office.value)||office.value==='legislative'&&['party','regional','plains','mountain'].includes(ballot.value))&&Number(left.value)>=2014&&Number(right.value)>=2014;level.options[1].disabled=!enabled;if(!enabled)level.value='county';}
const seatAllowed=summary=>(summary.level!=='town'||summary.office==='township')&&summary.office!=='president'&&!(summary.office==='legislative'&&['party','plains','mountain'].includes(summary.ballot));
const turnoverAllowed=s=>s.office==='mayor'&&s.level!=='town'||s.office==='township'&&s.level==='town';
const label=(year,o)=>root.HistoryLocal.yearLabel(year,o);
const years=o=>o==='president'?root.HistoryPresidential.YEARS:o==='legislative'?root.HistoryLegislative.YEARS:root.HistoryLocal.years(o,root.HISTORY_2026_RESULTS_AVAILABLE===true);
function setYears(preferred){
 const ys=years(office.value).filter(y=>!(office.value==='legislative'&&ballot.value==='party'&&y<2008)&&!(office.value==='council'&&ballot.value==='indigenous'&&y>2006));
 for(const s of [left,right])s.replaceChildren(...ys.map(y=>new Option(label(y,office.value),String(y))));
 const last=ys.includes(preferred)?preferred:ys.at(-1);right.value=String(last);left.value=String(ys.filter(y=>y<last).at(-1)||ys.find(y=>y!==last)||last);
}
function setBallots(){
 const o=office.value,choices=o==='council'?[['regional','区域议员'],['plains','平地少数民族议员'],['mountain','山地少数民族议员'],['indigenous','少数民族（合设）']]:o==='legislative'?[['regional','区域民代'],['plains','平地少数民族民代'],['mountain','山地少数民族民代'],['party','不分区政党票（2008年起）']]:[['all','全部类型']];
 ballot.replaceChildren(...choices.map(([v,l])=>new Option(l,v)));$('compareBallotBox').hidden=choices.length===1;
}
async function snapshot(o,y){return root.HistoryQuery.snapshot(o,y)}
async function model(o,y,b,grain){
 const key=[o,y,b,grain,Number(y)===2026?root.HISTORY_2026_RESULT_VERSION||'unpublished':''].join('|');
 if(!cache.has(key)){
  const p=(async()=>{
   const shard=await snapshot(o,y);
   if(o==='legislative')await root.HistoryLegislativeTurnout.load(y).catch(()=>null);
   if(!data?.counties)throw Error('地图尚未载入');
   const reference=y<=2010?await root.HistoryPresidential.load(2008):null;
   const geometry=o==='president'?root.HistoryPresidential.geometry(shard,data,normalize,Core.mergePaths):o==='legislative'?root.HistoryLegislative.scopeGeometry(shard,data,normalize,Core.mergePaths,root.HistoryPresidential.modernCounty,root.HistoryPresidential.baseTown):
    root.HistoryLocal.geometry(shard,data,reference,normalize,Core.mergePaths,root.HistoryPresidential.modernCounty,root.HistoryPresidential.baseTown);
   const summary=grain==='town'?summarizeTowns(shard,o,b,normalize):summarize(shard,o,b,normalize);return {summary:legislativeProfiles(summary,root.HistoryLegislativeTurnout),publicationLabel:Core.official2026Label(shard),shapes:grain==='town'?geometry.towns:geometry.counties};
  })();cache.set(key,p);p.catch(()=>{if(cache.get(key)===p)cache.delete(key)});
  if(cache.size>8)cache.delete(cache.keys().next().value);
 }
 return cache.get(key);
}
function setBox(){
 if(!baseBox)return;
 const [x,y,w,h]=baseBox,box=[x+w*(1-1/zoom)/2+offsetX,y+h*(1-1/zoom)/2+offsetY,w/zoom,h/zoom].join(' ');
 for(const id of ['compareMapA','compareMapB'])$(id).setAttribute('viewBox',box);
}
function color(p){if(!p)return '#edf1e9';if(typeof isIndependentParty==='function'&&isIndependentParty(p))return '#000000';return (typeof partyMatch==='function'?partyMatch(p)?.color:null)||'#87988e'}
const rate=v=>Number.isFinite(v)?v.toFixed(2)+'%':'—',signed=(v,d=2)=>Number.isFinite(v)?(v>0?'+':'')+v.toFixed(d):'—';
function seatBaseMax(){return Math.max(1,...(models?[...models[0].summary.counties.values()].map(r=>r.seats??0):[]))}
function drawMap(model,id,index){
 const graph=$(id);graph.replaceChildren();const defs=svg('defs');graph.append(defs);
 const seatMax=mode.value==='seats'?seatBaseMax():1,voteMax=mode.value==='votes'?voteBaseMax():1,profileMax=['turnout','registered'].includes(mode.value)?profileBaseMax(mode.value):1,changeMax=mode.value==='seats'?seatChangeMax():mode.value==='votes'?voteChangeMax():['turnout','registered'].includes(mode.value)?profileDeltaMax(mode.value):30;
 for(const f of model.shapes){
  const name=shapeKey(f),entry=model.summary.counties.get(name),selected=party.value,share=entry?.complete?entry.parties[selected]?.share:null;
  let fill=entry?.complete?'#edf1e9':'#d9dfdc';const leaders=entry?.leader||[];
  if(selected&&Number.isFinite(share))fill=typeof ElectionCore!=='undefined'?ElectionCore.shade(color(selected),share,0,100):color(selected);
  else if(!selected&&leaders.length===1)fill=color(leaders[0]);
  else if(!selected&&leaders.length>1){const pid='compare-tie-'+index+'-'+defs.childElementCount,g=svg('linearGradient',{id:pid,x1:'0%',y1:'0%',x2:'100%',y2:'100%'});leaders.forEach((p,i)=>{g.append(svg('stop',{offset:(i/leaders.length*100)+'%','stop-color':color(p)}),svg('stop',{offset:((i+1)/leaders.length*100)+'%','stop-color':color(p)}))});defs.append(g);fill='url(#'+pid+')'}
  const profileMode=['turnout','registered'].includes(mode.value),baseProfile=profileMode&&index===0&&entry?.complete?entry.profile?.[mode.value]:null;
  if(profileMode&&index===0)fill=Number.isFinite(baseProfile)?ElectionCore.shade('#287963',baseProfile,0,profileMax):'#d9dfdc';
  const baseVotes=index===0&&mode.value==='votes'&&selected,baseVote=baseVotes&&entry?.complete?entry.parties[selected]?.votes:null;
  if(baseVotes)fill=Number.isFinite(baseVote)?ElectionCore.shade(color(selected),baseVote,0,voteMax):'#d9dfdc';
  const baseSeats=index===0&&mode.value==='seats'&&selected;
  const seats=baseSeats&&entry?.complete&&entry.seats!==null?(entry.parties[selected]?.seats||0):null;
  if(baseSeats)fill=Number.isFinite(seats)?ElectionCore.shade(color(selected),seats,0,seatMax):'#d9dfdc';
  const changeMode=index===1&&mode.value!=='results'&&(mode.value==='turnover'||profileMode||selected);
  let change=null,changeLabel='';
  if(changeMode){
   change=countyChange(models[0].summary,model.summary,name,selected,mode.value);
   if(mode.value==='turnover'){
    fill=change?change.changed?'#b56c30':'#dcebe1':'#d9dfdc';
    changeLabel=change?change.from+' → '+change.to+(change.changed?'（易手）':'（党籍未变）'):'不可比较';
   }else{
    const max=changeMax;
    fill=Number.isFinite(change)?Math.abs(change)<.005?'#f1f0ec':ElectionCore.shade(change>0?'#26744e':'#a94b35',Math.min(max,Math.abs(change)),0,max):'#d9dfdc';
    changeLabel=Number.isFinite(change)?signed(change,['seats','votes','registered'].includes(mode.value)?0:2)+(mode.value==='seats'?' 席':mode.value==='votes'?' 票':mode.value==='registered'?' 人':' 个百分点'):'不可比较';
   }
  }
  const path=svg('path',{d:f.d,fill,stroke:name===chosen?'#182d26':'#546f62','stroke-width':name===chosen?2.5:.8,'vector-effect':'non-scaling-stroke','fill-rule':f.fillRule||'evenodd',tabindex:'0',role:'button','aria-label':areaLabel(name)+' '+(changeMode?changeLabel:profileMode?(Number.isFinite(baseProfile)?(mode.value==='turnout'?rate(baseProfile):baseProfile.toLocaleString('zh-CN')+' 人'):'统计待核'):baseVotes?(Number.isFinite(baseVote)?baseVote+' 票':'缺档或未参选'):baseSeats?(Number.isFinite(seats)?seats+' 席':'席次待核'):entry?.complete?(selected?(Number.isFinite(share)?rate(share):metricState(entry,selected)):leaders.join('、')||'席次待核'):model.summary.office==='township'&&model.summary.level==='town'&&!entry?'无直选记录／不适用':metricState(entry,selected))});
  path.dataset.compareArea=name;const title=svg('title');title.textContent=path.getAttribute('aria-label');path.append(title);path.onclick=()=>{chosen=name;county.value=name;render()};path.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();chosen=name;county.value=name;render()}};graph.append(path);
 }
}
function seatChangeMax(){if(!models||!party.value)return 1;const [a,b]=models.map(x=>x.summary);return Math.max(1,...[...b.counties.keys()].map(c=>Math.abs(countyChange(a,b,c,party.value,'seats')??0)))}
function voteBaseMax(){return Math.max(1,...(models?[...models[0].summary.counties.values()].map(r=>r.complete?r.parties[party.value]?.votes??0:0):[]))}
function voteChangeMax(){if(!models||!party.value)return 1;const [a,b]=models.map(x=>x.summary);return Math.max(1,...[...b.counties.keys()].map(c=>Math.abs(countyChange(a,b,c,party.value,'votes')??0)))}
function profileBaseMax(metric){return metric==='turnout'?100:Math.max(1,...(models?[...models[0].summary.counties.values()].map(r=>r.profile?.[metric]??0):[]))}
function profileDeltaMax(metric){if(!models)return 1;const [a,b]=models.map(m=>m.summary);return Math.max(1,...[...b.counties.keys()].map(k=>Math.abs(countyChange(a,b,k,'',metric)??0)))}
function renderRanking(){
 if(!ranking)return;
 const metric=mode.value,allowed=models&&['share','votes','seats','turnout','registered'].includes(metric)&&(['turnout','registered'].includes(metric)||party.value);
 ranking.hidden=!allowed;if(!allowed)return;
 const [a,b]=models.map(m=>m.summary),areas=models.flatMap(m=>m.shapes.map(shapeKey));
 const all=changeRanking(a,b,party.value,metric,rankOrder.value,areas);
 const query=normalize(rankSearch.value).trim(),filtered=all.filter(r=>(rankMissing.checked||r.value!==null)&&(!query||normalize(areaLabel(r.area)).includes(query)));
 $('compareRankSummary').textContent=all.filter(r=>r.value!==null).length+' 个可比地区 · '+all.filter(r=>r.value===null).length+' 个不可比或缺档地区。变化＝右届减左届。';
 const unit={share:'百分点',votes:'票',seats:'席',turnout:'百分点',registered:'人'}[metric];
 const fmt=v=>Number.isFinite(v)?(['share','turnout'].includes(metric)?rate(v):v.toLocaleString('zh-CN')):'—';
 const change=v=>Number.isFinite(v)?signed(v,['share','turnout'].includes(metric)?2:0)+' '+unit:'不可比';
 const body=$('compareRankRows');body.replaceChildren();let rank=0;
 for(const r of filtered.slice(0,rankingLimit)){
  const tr=node('tr');tr.dataset.rankArea=r.area;tr.dataset.rankChange=r.value===null?'':String(r.value);
  if(chosen===r.area)tr.classList.add('compare-rank-selected');
  tr.append(node('td',r.value===null?'—':String(++rank)));
  const cell=node('td'),link=node('button',areaLabel(r.area));link.type='button';link.className='compare-rank-area';link.onclick=()=>{chosen=r.area;county.value=r.area;render();$('compareTable').scrollIntoView({block:'nearest',behavior:'instant'})};cell.append(link);tr.append(cell,node('td',fmt(r.left)),node('td',fmt(r.right)));
  const val=node('td',change(r.value));val.className=r.value===null?'rank-na':r.value>0?'rank-up':r.value<0?'rank-down':'rank-zero';if(r.reason)val.title=r.reason;tr.append(val,node('td',r.reason||'已核实'));body.append(tr);
 }
 $('compareRankMore').hidden=filtered.length<=rankingLimit;
 $('compareRankMore').textContent='显示更多（'+Math.min(rankingLimit,filtered.length)+' / '+filtered.length+'）';
 if(!filtered.length){const tr=node('tr'),cell=node('td','没有符合条件的地区');cell.colSpan=6;tr.append(cell);body.append(tr)}
}
function render(){
 if(!models)return;
 const [a,b]=models,as=a.summary,bs=b.summary;
 const allowed=seatAllowed(as);
 for(const option of mode.options)option.disabled=['share','votes'].includes(option.value)&&!party.value||option.value==='seats'&&(!party.value||!allowed)||option.value==='turnover'&&!turnoverAllowed(as)||['turnout','registered'].includes(option.value)&&!models.every(m=>[...m.summary.counties.values()].some(r=>r.profile));
 if(mode.selectedOptions[0]?.disabled)mode.value='results';
 if(mode.value==='turnover'&&party.value)party.value='';
 const suffix={results:'',share:' · 得票率变化',votes:' · 得票数变化',turnout:' · 投票率变化',registered:' · 选举人数变化',seats:' · 席次变化',turnover:' · 执政权变化'}[mode.value];
 $('compareMapTitleA').textContent=[label(as.year,as.office),a.publicationLabel].filter(Boolean).join(' · ');$('compareMapTitleB').textContent=[label(bs.year,bs.office),b.publicationLabel].filter(Boolean).join(' · ')+suffix;
 const mapMode=JSON.stringify([mode.value,party.value]);
 if(drawnModels!==models||drawnMode!==mapMode){drawMap(a,'compareMapA',0);drawMap(b,'compareMapB',1);drawnModels=models;drawnMode=mapMode;drawnChosen=chosen}
 else if(drawnChosen!==chosen){for(const id of ['compareMapA','compareMapB'])for(const path of $(id).querySelectorAll('[data-compare-area]'))if(path.dataset.compareArea===drawnChosen||path.dataset.compareArea===chosen){const active=path.dataset.compareArea===chosen;path.setAttribute('stroke',active?'#182d26':'#546f62');path.setAttribute('stroke-width',active?'2.5':'.8')}drawnChosen=chosen}setBox();
 const available=chosen?comparableCounty(chosen,as,bs)&&as.counties.has(chosen)&&bs.counties.has(chosen):true;
 const x=chosen?as.counties.get(chosen):as.all,y=chosen?bs.counties.get(chosen):bs.all,host=$('compareTable');host.replaceChildren();
 const heading=node('h3',chosen?areaLabel(chosen):as.level==='town'?'全部地区（县级汇总）':'全部地区');host.append(heading);
 if(chosen&&root.HistoryDiscovery?.openRegion){const action=node('button','查看地区档案');action.type='button';action.className='button quiet';action.onclick=()=>{const [county,town]=chosen.split('|');dialog.close();root.HistoryDiscovery.openRegion(county,{office:as.office,ballot:as.ballot,town:town||''})};host.append(action)}
 if(x?.profile||y?.profile){const stats=node('p');stats.textContent='选举人数：'+(x?.profile?.registered?.toLocaleString('zh-CN')??'—')+' → '+(y?.profile?.registered?.toLocaleString('zh-CN')??'—')+'（'+signed(available?profileChange(x,y,'registered'):null,0)+'人）；投票率：'+rate(x?.profile?.turnout)+' → '+rate(y?.profile?.turnout)+'（'+signed(available?profileChange(x,y,'turnout'):null)+'个百分点）';host.append(stats)}
 if(!available)host.append(node('p','当届行政区范围不同或资料不存在，不计算该地区变化值。'));if(chosen&&as.office==='township'&&as.level==='town'&&(!x||!y))host.append(node('p','未收录直选记录的地区可能为不适用的普通市辖区，也可能缺档，不计为零票或零席。'));
 if(x&&!x.complete)host.append(node('p',label(as.year,as.office)+'：'+x.reason));if(y&&!y.complete)host.append(node('p',label(bs.year,bs.office)+'：'+y.reason));
 if(chosen&&available&&turnoverAllowed(as)){
  const t=turnover(x,y);if(t)host.append(node('p','当选政党：'+t.from+' → '+t.to+(t.changed?'（易手）':'（党籍未变，不代表同一人）')));
 }
 if(!chosen&&mode.value==='turnover'){
  const states=[...new Set([...as.counties.keys(),...bs.counties.keys()])].map(c=>countyChange(as,bs,c,'','turnover'));
  host.append(node('p',(as.level==='town'?'可比地区：':'可比县市：')+states.filter(Boolean).length+'；党籍易手：'+states.filter(t=>t?.changed).length+'；党籍未变：'+states.filter(t=>t&&!t.changed).length+'；不可比：'+states.filter(t=>!t).length+'。'));
 }
 const table=node('table');table.className='history-candidate-table compare-data-table';const head=node('thead'),hr=node('tr');
 for(const t of ['政党',label(as.year,as.office)+' 得票率',label(bs.year,bs.office)+' 得票率','变化（百分点）',label(as.year,as.office)+' 席次',label(bs.year,bs.office)+' 席次','席次增减','左届得票数','右届得票数','得票数变化'])hr.append(node('th',t));head.append(hr);table.append(head);
 const body=node('tbody'),parties=[...new Set([...Object.keys(x?.parties||{}),...Object.keys(y?.parties||{})])].sort((p,q)=>(y?.parties[q]?.votes||0)-(y?.parties[p]?.votes||0)||p.localeCompare(q,'zh-CN'));
 for(const p of parties){const tr=node('tr'),l=x?.parties[p],r=y?.parties[p],d=available?delta(x,y,p):{};for(const v of [p,rate(l?.share),rate(r?.share),signed(d.share),x?.complete&&x.seats!==null?(l?.seats||0):'—',y?.complete&&y.seats!==null?(r?.seats||0):'—',signed(d.seats,0),Number.isFinite(l?.votes)?l.votes.toLocaleString('zh-CN'):'—',Number.isFinite(r?.votes)?r.votes.toLocaleString('zh-CN'):'—',signed(d.votes,0)])tr.append(node('td',v));body.append(tr)}
 table.append(body);host.append(table);renderRanking();
 $('compareLegend').textContent=mode.value==='turnover'?'左图为左届当选政党；右图橙色为党籍易手、浅绿色为党籍未变、灰色不可比。无党籍归为同一类别，不代表同一候选人。':mode.value==='seats'?'左图为所选政党左届席次（0—'+seatBaseMax()+' 席）；右图为右届减左届席次（绿增、红减，最大绝对变化 '+seatChangeMax()+' 席；灰色不可比）。':['turnout','registered'].includes(mode.value)?'左图为原届已核实统计；右图为右届减左届（绿增、红减；灰色不可比或缺档）。不同身份选票分开计算。':mode.value==='votes'?'左图为原届得票数（0—'+voteBaseMax().toLocaleString('zh-CN')+'票）；右图为右届减左届票数（绿增、红减；灰色不可比）。':mode.value==='share'?'左图为原届得票率；右图为右届减左届的百分点变化（绿增、红减，绝对值≥30百分点同为最深色，灰色不可比）。':party.value?'同一政党得票率：0%—100%；未参选或缺档为灰色。':!seatAllowed(as)?'颜色表示最高票政党；并列使用多色。':'颜色表示当选席次最多政党；并列使用多色。';
 if(as.level==='town')$('compareLegend').textContent+=(as.office==='township'?' 乡镇市区长仅比较2014年起同名直选地区及正式当选结果；普通直辖市市辖区不适用。':' 乡镇市区采用当届名称及现行近似轮廓；仅比较2014年起同名地区且逐候选人对账的资料，不分摊席次。');
 for(const id of ['compareExportSvg','compareExportCsv','compareExportPng','compareExportPdf'])$(id).disabled=exporting;
}
async function refresh(){
 syncLevel();const my=++token,o=office.value,b=ballot.value,y1=Number(left.value),y2=Number(right.value),grain=level.value;models=null;drawnModels=null;
 $('compareMapA').replaceChildren();$('compareMapB').replaceChildren();$('compareTable').replaceChildren();if(ranking){ranking.hidden=true;rankingLimit=30;}$('compareLegend').textContent='';for(const id of ['compareExportSvg','compareExportCsv','compareExportPng','compareExportPdf'])$(id).disabled=true;
 if(y1===y2){status.textContent='请选择不同届次';return}
 status.textContent='正在载入两届正式历史资料…';
 try{
  const values=await Promise.all([model(o,y1,b,grain),model(o,y2,b,grain)]);if(my!==token)return;
  models=values;zoom=1;offsetX=offsetY=0;const shapes=values.flatMap(x=>x.shapes),bounds=shapes.reduce((a,f)=>[Math.min(a[0],f.box[0]),Math.min(a[1],f.box[1]),Math.max(a[2],f.box[2]),Math.max(a[3],f.box[3])],[Infinity,Infinity,-Infinity,-Infinity]);const w=bounds[2]-bounds[0],h=bounds[3]-bounds[1];if(!Number.isFinite(w+h)||w<=0||h<=0)throw Error('县市地图范围无效');baseBox=[bounds[0]-w*.06,bounds[1]-h*.06,w*1.12,h*1.12];
  const names=[...new Set(values.flatMap(v=>v.shapes.map(shapeKey)))].sort((a,b)=>Core.compareResultRows({county:a},{county:b},o));
  const oldCounty=chosen;county.replaceChildren(new Option('全部地区',''),...names.map(n=>new Option(areaLabel(n),n)));chosen=names.includes(oldCounty)?oldCounty:'';county.value=chosen;
  const oldParty=party.value,ps=[...new Set(values.flatMap(v=>[...v.summary.counties.values()].flatMap(r=>Object.keys(r.parties))))].sort((a,b)=>a.localeCompare(b,'zh-CN'));party.replaceChildren(new Option(grain==='town'&&o!=='township'?'最高票政党':'当选／领先政党',''),...ps.map(p=>new Option(p,p)));party.value=ps.includes(oldParty)?oldParty:'';
  status.textContent='已载入；灰色表示无适用或可核实结果，并非零票。';render();
 }catch(e){if(my===token){models=null;status.textContent='载入失败：'+e.message}}
}
open.onclick=()=>{if(!savedCompare){office.value=root.History2022View?.office()||'mayor';chosen='';mode.value='results';setBallots();setYears(root.History2022View?.year())}dialog.showModal();root.dispatchEvent(new Event('observationdialogchange'));refresh()};
office.onchange=()=>{chosen='';setBallots();setYears();refresh()};ballot.onchange=()=>{setYears();refresh()};left.onchange=right.onchange=refresh;level.onchange=()=>{chosen='';refresh()};party.onchange=()=>{if(mode.value==='turnover')mode.value='results';render()};mode.onchange=render;county.onchange=()=>{chosen=county.value;render()};
if(ranking){for(const el of [rankOrder,rankMissing])el.onchange=()=>{rankingLimit=30;renderRanking()};rankSearch.oninput=()=>{rankingLimit=30;renderRanking()};$('compareRankMore').onclick=()=>{rankingLimit+=50;renderRanking()}}
$('compareZoomIn').onclick=()=>{zoom=Math.min(5,zoom*1.25);setBox()};$('compareZoomOut').onclick=()=>{zoom=Math.max(1,zoom/1.25);if(baseBox){const mx=baseBox[2]*(1-1/zoom)/2,my=baseBox[3]*(1-1/zoom)/2;offsetX=Math.max(-mx,Math.min(mx,offsetX));offsetY=Math.max(-my,Math.min(my,offsetY))}setBox()};$('compareFit').onclick=()=>{zoom=1;offsetX=offsetY=0;setBox()};$('compareRetry').onclick=refresh;
// Pan either map, preserving the same viewBox on the other. Do not turn a drag into a county selection.
for(const id of ['compareMapA','compareMapB']){
 const graph=$(id);let drag=null,suppress=false;
 graph.addEventListener('pointerdown',e=>{if(!baseBox||zoom<=1||e.button!==0)return;drag={x:e.clientX,y:e.clientY,ox:offsetX,oy:offsetY,id:e.pointerId,moved:false};suppress=false});
 graph.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<5)return;
  if(!drag.moved){drag.moved=true;graph.setPointerCapture?.(e.pointerId)}
  const rect=graph.getBoundingClientRect(),scale=Math.min(rect.width/(baseBox[2]/zoom),rect.height/(baseBox[3]/zoom));
  if(!(scale>0))return;
  const maxX=baseBox[2]*(1-1/zoom)/2,maxY=baseBox[3]*(1-1/zoom)/2;
  offsetX=Math.max(-maxX,Math.min(maxX,drag.ox-dx/scale));offsetY=Math.max(-maxY,Math.min(maxY,drag.oy-dy/scale));setBox();
 });
 const end=()=>{suppress=!!drag?.moved;drag=null};
 graph.addEventListener('pointerup',end);graph.addEventListener('pointercancel',end);
 graph.addEventListener('click',e=>{if(suppress){e.preventDefault();e.stopImmediatePropagation();suppress=false}},true);
}
// Export is independent of the page stylesheet and does not change the live maps.
function comparisonFilename(){
 const [a,b]=models.map(x=>x.summary);
 return ('历届选举对比-'+office.selectedOptions[0].textContent+'-'+label(a.year,a.office)+'-'+label(b.year,b.office)+'-'+mode.selectedOptions[0].textContent+(a.level==='town'?'-乡镇市区':'')+(party.value?'-'+party.value:'')).replace(/[\\/:*?"<>|]/g,'_');
}
function exportGraph(){
 const W=1440,H=940,pad=36,gap=24,panel=(W-pad*2-gap)/2,mapY=160,mapH=640;
 const root=svg('svg',{xmlns:'http://www.w3.org/2000/svg',width:W,height:H,viewBox:'0 0 '+W+' '+H,'font-family':'Microsoft YaHei, PingFang SC, sans-serif'});
 root.append(svg('rect',{width:W,height:H,fill:'#fff'}));
 const text=(str,x,y,size=22,attrs={})=>{const t=svg('text',{x,y,'font-size':size,fill:'#233d39',...attrs});t.textContent=str;root.append(t)};
 const [a,b]=models.map(x=>x.summary);
 text('历届选举对比 · '+office.selectedOptions[0].textContent+(a.level==='town'?' · 乡镇市区':''),W/2,50,32,{'font-weight':700,'text-anchor':'middle'});
 text([label(a.year,a.office)+' → '+label(b.year,b.office),ballot.options.length>1?ballot.selectedOptions[0].textContent:'',mode.selectedOptions[0].textContent,party.value].filter(Boolean).join('  |  '),W/2,88,20,{'text-anchor':'middle'});
 for(const [index,id] of ['compareMapA','compareMapB'].entries()){
  const x=pad+index*(panel+gap);
  root.append(svg('rect',{x,y:110,width:panel,height:mapH+50,rx:12,fill:'#f9fbfa',stroke:'#dce5df'}));
  text($(index?'compareMapTitleB':'compareMapTitleA').textContent,x+panel/2,142,24,{'text-anchor':'middle','font-weight':650});
  const graph=$(id).cloneNode(true);graph.removeAttribute('id');graph.removeAttribute('class');graph.removeAttribute('role');graph.removeAttribute('aria-label');
  for(const p of graph.querySelectorAll('[tabindex]')){p.removeAttribute('tabindex');p.removeAttribute('role')}
  graph.setAttribute('x',x+8);graph.setAttribute('y',mapY);graph.setAttribute('width',panel-16);graph.setAttribute('height',mapH-8);graph.setAttribute('viewBox',baseBox.join(' '));for(const path of graph.querySelectorAll('path[stroke-width]')){path.setAttribute('stroke','#546f62');path.setAttribute('stroke-width','.8')}root.append(graph);
 }
 let entries=[];
 if(mode.value==='turnover')entries=[['#b56c30','党籍易手'],['#dcebe1','党籍未变'],['#d9dfdc','不可比']];
 else if(['turnout','registered'].includes(mode.value))entries=[['#287963','左图：原届统计'],['#26744e','增加'],['#f1f0ec','无变化'],['#a94b35','减少'],['#d9dfdc','不可比']];
 else if(['share','seats','votes'].includes(mode.value))entries=[[color(party.value),'左图：'+party.value],['#26744e','增加'],['#f1f0ec','无变化'],['#a94b35','减少'],['#d9dfdc','不可比']];
 else if(party.value)entries=[[color(party.value),party.value],['#d9dfdc','未参选或缺档']];
 else entries=[...new Set(models.flatMap(m=>[...m.summary.counties.values()].flatMap(r=>r.leader||[])))].map(p=>[color(p),p]).concat([['#edf1e9','无适用或可核实结果']]);
 // Include both the left-map party colors and the right-map change legend in turnover mode.
 if(mode.value==='turnover')entries=[...new Set([...a.counties.values()].flatMap(r=>r.leader||[]))].map(p=>[color(p),p]).concat(entries);
 let lx=pad,ly=826;
 for(const [c,name] of entries){
  const width=40+[...name].length*17;
  if(lx+width>W-pad){lx=pad;ly+=27}
  root.append(svg('rect',{x:lx,y:ly-16,width:18,height:18,rx:3,fill:c,stroke:'#c8d5cd'}));text(name,lx+25,ly,16);lx+=width;
 }
 const note=$('compareLegend').textContent,lines=[];let line='';
 for(const c of note){line+=c;if([...line].length>=65){lines.push(line);line=''}}
 if(line)lines.push(line);
 let fy=ly+34;for(const l of lines){text(l,pad,fy,17);fy+=24}
 text(window.HistoryExport.SOURCE+'｜历史边界近似展示，离岛为移位示意。',pad,fy+10,16);
 text('岛屿调色盘',W-pad,fy+38,18,{'text-anchor':'end','font-weight':650});
 const height=Math.max(H,fy+60);root.setAttribute('height',height);root.setAttribute('viewBox','0 0 '+W+' '+height);root.firstChild.setAttribute('height',height);
 return {source:new XMLSerializer().serializeToString(root),width:W,height};
}
function saveFile(blob,name){const a=node('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name;doc.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000)}
let exporting=false;
async function exportComparison(format){
 if(!models||exporting)return;
 const name=comparisonFilename(),buttons=['compareExportSvg','compareExportCsv','compareExportPng','compareExportPdf'];exporting=true;buttons.forEach(id=>$(id).disabled=true);
 let url;
 try{
  if(format==='csv'){const [a,b]=models.map(m=>m.summary);const content=['turnout','registered'].includes(mode.value)?profileCSV(a,b):comparisonCSV(a,b);saveFile(new Blob([content],{type:'text/csv;charset=utf-8'}),name+'.csv');return}
  const graph=exportGraph(),blob=new Blob([graph.source],{type:'image/svg+xml;charset=utf-8'});
  if(format==='svg'){saveFile(blob,name+'.svg');return}
  const pdf=format==='pdf';saveFile(await (pdf?root.HistoryExport.pdfBlob(graph.source,graph.width,graph.height):root.HistoryExport.pngBlob(graph.source,graph.width,graph.height)),name+(pdf?'.pdf':'.png'));
 }catch(e){status.textContent=e.message||'导出失败'}finally{if(url)URL.revokeObjectURL(url);exporting=false;buttons.forEach(id=>$(id).disabled=!models)}
}
$('compareExportSvg').onclick=()=>exportComparison('svg');$('compareExportCsv').onclick=()=>exportComparison('csv');$('compareExportPng').onclick=()=>exportComparison('png');$('compareExportPdf').onclick=()=>exportComparison('pdf');
dialog.addEventListener('close',()=>{savedCompare=true;token++;models=null;drawnModels=null;root.dispatchEvent(new Event('observationdialogchange'))});
$('compareSwap')?.addEventListener('click',()=>{const a=left.value;left.value=right.value;right.value=a;refresh()});

/* Multi-election comparison: every card has its own ballot, year, geography,
 * metric, party, viewport and request token. The legacy paired change analysis
 * remains a separate mode with a shared verified statistical denominator. */
const offices=[['mayor','县市长'],['council','县市议员'],['township','乡镇市区长'],['president','台湾地区领导人'],['legislative','立法机构民代']];
const ballotNames={all:'全部',regional:'区域',plains:'平地少数民族',mountain:'山地少数民族',indigenous:'少数民族（合设）',party:'不分区政党票'};
const metricNames={results:'当选／领先政党',share:'政党得票率',votes:'政党得票数',seats:'政党当选席次',turnout:'投票率',registered:'选举人数'};
const opts=(el,items,value)=>{el.replaceChildren(...items.map(([v,l])=>new Option(l,String(v))));if(items.some(([v])=>String(v)===String(value)))el.value=String(value)};
const makeButton=(label,action)=>{const b=node('button',label);b.type='button';b.className='button quiet';b.onclick=action;return b};
const element=(tag,cls,t)=>{const el=node(tag,t);if(cls)el.className=cls;return el};
const oldOpen=open.onclick,legacyHost=element('div','compare-legacy'),multi=element('section','compare-multi');
// The floating-window controller already wraps the dialog contents in a
// fixed-height scrolling body before the lazy history scripts are loaded.
// Keep the comparison UI inside that body, not after it in the clipped dialog.
const controls=dialog.querySelector('.compare-controls'),bodyHost=controls.parentElement;
bodyHost.insertBefore(legacyHost,controls);
for(let n=controls;n;){const next=n.nextElementSibling;if(n.matches('.floating-dialog-corner, .floating-dialog-drag, .floating-dialog-scroll'))break;legacyHost.append(n);n=next}
const tabs=element('div','compare-workspace-tabs'),multiTab=makeButton('多场独立对比',()=>showMulti()),legacyTab=makeButton('同类选举变化分析',()=>showLegacy());
tabs.setAttribute('role','group');tabs.setAttribute('aria-label','对比方式');tabs.append(multiTab,legacyTab);bodyHost.insertBefore(tabs,legacyHost);bodyHost.insertBefore(multi,legacyHost);
const intro=element('p','data-help','每张地图独立选择选举、年份、票种、范围和显示指标。不同口径只并列展示，不自动计算增减；同类型、同范围的变化请使用“同类选举变化分析”。');
const top=element('div','compare-multi-toolbar'),cardsHost=element('div','compare-card-grid'),tableHost=element('section','compare-multi-summary'),multiStatus=element('p','data-help');
multiStatus.setAttribute('role','status');let cards=[],serial=0,independent=true,exportingMulti=false;
const add=makeButton('＋ 添加选举',()=>addCard()),exportButtons=['SVG','PNG','PDF','CSV'].map(fmt=>makeButton('导出 '+fmt,()=>multiExport(fmt.toLowerCase())));
top.append(add,...exportButtons);multi.append(intro,top,multiStatus,cardsHost,tableHost);
function ballotChoices(o){return o==='council'?[['regional','区域议员'],['plains','平地少数民族议员'],['mountain','山地少数民族议员'],['indigenous','少数民族（合设）']]:o==='legislative'?[['regional','区域民代'],['plains','平地少数民族民代'],['mountain','山地少数民族民代'],['party','不分区政党票']]:[['all','全部']]}
function supportedYears(c){return years(c.o.value).filter(y=>!(c.o.value==='legislative'&&c.b.value==='party'&&y<2008)&&!(c.o.value==='council'&&c.b.value==='indigenous'&&y>2006))}
function setCardYears(c,preferred){const ys=supportedYears(c);opts(c.y,ys.map(y=>[y,label(y,c.o.value)+'年']),ys.includes(Number(preferred))?preferred:ys.at(-1))}
function setCardLevel(c){const o=c.o.value,b=c.b.value,y=Number(c.y.value);const town=y>=2014&&(['mayor','president','township'].includes(o)||o==='legislative'&&['regional','party','plains','mountain'].includes(b));opts(c.l,[['county','县市'],...(town?[['town','乡镇市区（行政区汇总）']]:[])],c.l.value)}
function field(host,label){const l=node('label'),s=node('select');l.append(node('span',label),s);host.append(l);return s}
function config(c){return {office:c.o.value,year:Number(c.y.value),ballot:c.b.value,level:c.l.value,county:c.county.value,area:c.area.value,metric:c.metric.value,party:c.party.value}}
function title(c){const a=config(c);return label(a.year,a.office)+'年 '+(offices.find(x=>x[0]===a.office)?.[1]||a.office)+(a.ballot!=='all'?' · '+c.b.selectedOptions[0]?.textContent:'')}
function scope(c){return [c.county.value||'全部地区',c.area.value?areaLabel(c.area.value).split(' · ').at(-1):''].filter(Boolean).join(' · ')}
function key(c,f){return c.l.value==='town'?normalize(f.county)+'|'+normalize(f.name||f.town):normalize(f.name||f.county)}
function visible(c){return (c.model?.shapes||[]).filter(f=>!c.county.value||normalize(f.county||f.name)===c.county.value).filter(f=>!c.area.value||key(c,f)===c.area.value)}
function selectedEntries(c){const s=c.model?.summary;if(!s)return [];if(c.area.value)return [[c.area.value,s.counties.get(c.area.value)]];if(c.l.value==='county'&&c.county.value)return [[c.county.value,s.counties.get(c.county.value)]];if(!c.county.value)return [['全部地区',s.all]];return visible(c).map(f=>[key(c,f),s.counties.get(key(c,f))])}
function currentEntry(c){const entries=selectedEntries(c);if(entries.length===1)return entries[0][1];if(!entries.length||entries.some(([,r])=>!r?.complete))return blank('所选范围仍有缺档或不适用地区');const parties={};let valid=0;for(const [,r] of entries){valid+=r.valid;for(const [p,v]of Object.entries(r.parties)){const q=parties[p]||(parties[p]={votes:0,share:0,seats:null});q.votes+=v.votes}}for(const q of Object.values(parties))q.share=valid?q.votes/valid*100:0;return {complete:true,valid,parties,seats:null,profile:null}}
function syncAreas(c){const prev=c.area.value,items=(c.model?.shapes||[]).filter(f=>!c.county.value||normalize(f.county||f.name)===c.county.value);opts(c.area,[['','全部乡镇市区'],...items.map(f=>key(c,f)).filter((v,i,a)=>a.indexOf(v)===i).sort((a,b)=>a.localeCompare(b,'zh-CN')).map(k=>[k,areaLabel(k)])],prev);c.area.parentElement.hidden=c.l.value!=='town'||!c.county.value;if(c.area.parentElement.hidden)c.area.value=''}
function viewport(c,reset=false){const fs=visible(c);if(!fs.length)return; if(reset||!c.box){const b=fs.reduce((a,f)=>[Math.min(a[0],f.box[0]),Math.min(a[1],f.box[1]),Math.max(a[2],f.box[2]),Math.max(a[3],f.box[3])],[Infinity,Infinity,-Infinity,-Infinity]);const w=Math.max(.01,b[2]-b[0]),h=Math.max(.01,b[3]-b[1]);c.box=[b[0]-w*.08,b[1]-h*.08,w*1.16,h*1.16];c.zoom=1;c.panX=c.panY=0}const [x,y,w,h]=c.box;c.graph.setAttribute('viewBox',[x+w*(1-1/c.zoom)/2+c.panX,y+h*(1-1/c.zoom)/2+c.panY,w/c.zoom,h/c.zoom].join(' '))}
function drawCard(c,reset=false){if(!c.model)return;const s=c.model.summary,a=config(c),fs=visible(c);c.heading.textContent=title(c)+(c.model.publicationLabel?' · '+c.model.publicationLabel:'');c.caption.textContent=scope(c)+' · '+(c.metric.selectedOptions[0]?.textContent||'')+(['share','votes','seats'].includes(a.metric)&&a.party?' · '+a.party:'');c.graph.replaceChildren();const defs=svg('defs');c.graph.append(defs);
 const value=r=>!r?.complete?null:a.metric==='turnout'||a.metric==='registered'?r.profile?.[a.metric]:a.metric==='seats'?r.seats===null?null:r.parties[a.party]?.seats??0:r.parties[a.party]?.[a.metric];
 const max=['share','turnout'].includes(a.metric)?100:Math.max(1,...fs.map(f=>value(s.counties.get(key(c,f)))||0));
 const leaders=new Set();for(const f of fs){const k=key(c,f),r=s.counties.get(k);let fill='#d9dfdc',description=r?.reason||'无适用或可核实记录';if(r?.complete){if(a.metric==='results'){const ls=r.leader||[];ls.forEach(p=>leaders.add(p));if(ls.length===1)fill=color(ls[0]);else if(ls.length>1){const id='multi-tie-'+c.id+'-'+defs.childElementCount,g=svg('linearGradient',{id,x1:'0%',y1:'0%',x2:'100%',y2:'100%'});ls.forEach((p,i)=>g.append(svg('stop',{offset:i/ls.length*100+'%','stop-color':color(p)}),svg('stop',{offset:(i+1)/ls.length*100+'%','stop-color':color(p)})));defs.append(g);fill='url(#'+id+')'}description=ls.join('、')||'当选统计待核实'}else{const v=value(r);if(Number.isFinite(v)){fill=ElectionCore.shade(a.party?color(a.party):'#287963',v,0,max);description=['share','turnout'].includes(a.metric)?rate(v):v.toLocaleString('zh-CN')+({votes:'票',seats:'席',registered:'人'}[a.metric]||'')}else description='未参选、缺档或不适用'}}
 const p=svg('path',{d:f.d,fill,stroke:'#546f62','stroke-width':'.65','vector-effect':'non-scaling-stroke','fill-rule':f.fillRule||'evenodd',tabindex:0,role:'button','aria-label':areaLabel(k)+' · '+description});const tip=svg('title');tip.textContent=p.getAttribute('aria-label');p.append(tip);const inspect=()=>{c.inspection.textContent=areaLabel(k)+'：'+description};p.onclick=inspect;p.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();inspect()}};c.graph.append(p)}
 viewport(c,reset);c.legend.replaceChildren();if(a.metric==='results'){for(const p of leaders){const chip=element('span','compare-legend-chip'),sw=element('i');sw.style.background=color(p);chip.append(sw,node('span',p));c.legend.append(chip)}}else{const chip=element('span','compare-legend-chip'),sw=element('i');sw.style.background=a.party?color(a.party):'#287963';chip.append(sw,node('span','0 – '+max.toLocaleString('zh-CN')+(['share','turnout'].includes(a.metric)?'%':{votes:'票',seats:'席',registered:'人'}[a.metric]||'')));c.legend.append(chip)}const missing=element('span','compare-legend-chip'),sw=element('i');sw.style.background='#d9dfdc';missing.append(sw,node('span','缺档／不适用／未参选'));c.legend.append(missing);
 c.note.textContent=(s.level==='town'&&s.office==='legislative'&&s.ballot==='regional'?'本图为同一行政区内各选区政党票合计，不是选区分票地图。':'')+(s.level==='town'?' 乡镇轮廓采用可对应的现存底图。':' 历史县市范围按当届归属及可对应底图展示。');c.inspection.textContent='点击地图地区查看该地结果';renderSummary()}
async function loadCard(c){const seq=++c.seq;c.model=null;c.heading.textContent=title(c);c.graph.replaceChildren();c.legend.replaceChildren();c.note.textContent='正在载入…';c.inspection.textContent='';renderSummary();try{const a=config(c),m=await model(a.office,a.year,a.ballot,a.level);if(c.seq!==seq||!cards.includes(c))return;c.model=m;const counties=[...new Set(m.shapes.map(f=>normalize(f.county||f.name)))].sort((a,b)=>a.localeCompare(b,'zh-CN'));opts(c.county,[['','全部地区'],...counties.map(n=>[n,n])],c.county.value);syncAreas(c);const parties=[...new Set([...m.summary.counties.values(),m.summary.all].flatMap(r=>Object.keys(r?.parties||{})))].sort((a,b)=>a.localeCompare(b,'zh-CN'));opts(c.party,[['','请选择政党'],...parties.map(n=>[n,n])],c.party.value);const resultLabel=seatAllowed(m.summary)?'当选席次最多政党':'得票最多政党';const metrics=[['results',resultLabel],['share',metricNames.share],['votes',metricNames.votes],...(seatAllowed(m.summary)?[['seats',metricNames.seats]]:[]),['turnout',metricNames.turnout],['registered',metricNames.registered]];opts(c.metric,metrics,c.metric.value);if(['share','votes','seats'].includes(c.metric.value)&&!c.party.value)c.party.value=parties[0]||'';c.party.parentElement.hidden=!['share','votes','seats'].includes(c.metric.value);drawCard(c,true)}catch(err){if(c.seq===seq){c.note.textContent='载入失败：'+err.message+'；可点击重试。';renderSummary()}}}
function addCard(initial={}){const c={id:++serial,seq:0,model:null,box:null,zoom:1,panX:0,panY:0},card=element('article','compare-election-card'),header=element('div','compare-card-head'),num=element('span','compare-card-number'),actions=element('div','compare-card-actions');c.card=card;c.num=num;c.heading=element('h3','');header.append(num,c.heading,actions);actions.append(makeButton('复制',()=>addCard(config(c))),makeButton('移除',()=>{c.seq++;cards=cards.filter(x=>x!==c);card.remove();renumber();renderSummary()}));const form=element('div','compare-card-controls');c.o=field(form,'选举类别');c.b=field(form,'票种');c.y=field(form,'选举年份');c.l=field(form,'地图层级');c.county=field(form,'县市范围');c.area=field(form,'乡镇市区范围');c.metric=field(form,'地图显示内容');c.party=field(form,'指定政党');c.caption=element('p','compare-card-caption');c.graph=svg('svg',{role:'group','aria-label':'独立选举地图',preserveAspectRatio:'xMidYMid meet'});c.graph.classList.add('compare-card-map');c.legend=element('div','compare-card-legend');c.note=element('p','data-help');c.inspection=element('p','compare-inspection');const zoom=element('div','compare-card-actions');zoom.append(makeButton('＋',()=>{c.zoom=Math.min(6,c.zoom*1.3);viewport(c)}),makeButton('−',()=>{c.zoom=Math.max(1,c.zoom/1.3);c.panX=c.panY=0;viewport(c)}),makeButton('复位',()=>viewport(c,true)),makeButton('重试',()=>loadCard(c)));card.append(header,form,c.caption,zoom,c.graph,c.legend,c.inspection,c.note);cardsHost.append(card);cards.push(c);renumber();opts(c.o,offices,initial.office||root.History2022View?.office()||'mayor');opts(c.b,ballotChoices(c.o.value),initial.ballot);c.b.parentElement.hidden=c.b.options.length===1;setCardYears(c,initial.year);opts(c.l,[['county','县市'],['town','乡镇市区（行政区汇总）']],initial.level);setCardLevel(c);opts(c.county,[['','全部地区'],...(initial.county?[[initial.county,initial.county]]:[])],initial.county);opts(c.area,[['','全部乡镇市区'],...(initial.area?[[initial.area,areaLabel(initial.area)]]:[])],initial.area);opts(c.metric,Object.entries(metricNames),initial.metric||'results');opts(c.party,[['','请选择政党'],...(initial.party?[[initial.party,initial.party]]:[])],initial.party);c.o.onchange=()=>{opts(c.b,ballotChoices(c.o.value));c.b.parentElement.hidden=c.b.options.length===1;setCardYears(c);setCardLevel(c);c.county.value=c.area.value='';loadCard(c)};c.b.onchange=()=>{setCardYears(c,c.y.value);setCardLevel(c);loadCard(c)};c.y.onchange=()=>{setCardLevel(c);loadCard(c)};c.l.onchange=()=>{c.area.value='';loadCard(c)};c.county.onchange=()=>{c.area.value='';syncAreas(c);drawCard(c,true)};c.area.onchange=()=>drawCard(c,true);c.metric.onchange=()=>{const uses=['share','votes','seats'].includes(c.metric.value);c.party.parentElement.hidden=!uses;if(uses&&!c.party.value&&c.party.options.length>1)c.party.selectedIndex=1;drawCard(c)};c.party.onchange=()=>drawCard(c);
 let drag=null;c.graph.addEventListener('pointerdown',e=>{if(c.zoom<=1||!c.box||e.button!==0)return;drag={x:e.clientX,y:e.clientY,ox:c.panX,oy:c.panY,id:e.pointerId}});c.graph.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const r=c.graph.getBoundingClientRect(),sc=Math.min(r.width/(c.box[2]/c.zoom),r.height/(c.box[3]/c.zoom));if(sc>0){c.panX=drag.ox-(e.clientX-drag.x)/sc;c.panY=drag.oy-(e.clientY-drag.y)/sc;viewport(c)}});for(const n of ['pointerup','pointercancel','pointerleave'])c.graph.addEventListener(n,()=>drag=null);loadCard(c);return c}
function renumber(){cards.forEach((c,i)=>{c.num.textContent='地图 '+(i+1);c.card.querySelector('.compare-card-actions button:last-child').disabled=cards.length<=1})}
function renderSummary(){tableHost.replaceChildren();multiStatus.textContent=cards.length+' 场选举 · '+cards.filter(c=>c.model).length+' 场已载入';exportButtons.forEach(b=>b.disabled=exportingMulti||!cards.length||cards.some(c=>!c.model));if(!cards.length)return;tableHost.append(node('h3','各场选举独立统计'));const wrap=element('div','compare-table-scroll'),table=element('table','history-candidate-table compare-data-table'),head=node('thead'),hr=node('tr');for(const v of ['政党／指标',...cards.map((c,i)=>'地图 '+(i+1)+' · '+title(c)+' · '+scope(c))])hr.append(node('th',v));head.append(hr);table.append(head);const body=node('tbody'),entries=cards.map(currentEntry),parties=[...new Set(entries.flatMap(e=>Object.keys(e?.parties||{})))].sort((a,b)=>a.localeCompare(b,'zh-CN'));const row=(name,vals)=>{const tr=node('tr');tr.append(node('th',name));for(const v of vals)tr.append(node('td',v));body.append(tr)};row('有效票',entries.map(e=>e?.complete?e.valid.toLocaleString('zh-CN'):'—'));row('投票率',entries.map(e=>rate(e?.profile?.turnout)));for(const p of parties)row(p,entries.map(e=>{const v=e?.complete?e.parties[p]:null;return v?rate(v.share)+' · '+v.votes.toLocaleString('zh-CN')+'票'+(v.seats!=null?' · '+v.seats+'席':''):'—'}));table.append(body);wrap.append(table);tableHost.append(wrap,element('p','data-help','— 表示缺档、不适用或未见参选记录；不视为零。每列分母和席次制度以该场选举为准。'))}
function showMulti(){independent=true;legacyHost.hidden=true;multi.hidden=false;multiTab.setAttribute('aria-pressed','true');legacyTab.setAttribute('aria-pressed','false');token++;if(!cards.length){const o=root.History2022View?.office()||'mayor',ys=years(o),y=root.History2022View?.year();const latest=ys.includes(y)?y:ys.at(-1);addCard({office:o,year:ys.filter(v=>v<latest).at(-1)||latest});addCard({office:o,year:latest})}}
function showLegacy(){independent=false;multi.hidden=true;legacyHost.hidden=false;multiTab.setAttribute('aria-pressed','false');legacyTab.setAttribute('aria-pressed','true');oldOpen()}
open.onclick=()=>{dialog.showModal();root.dispatchEvent(new Event('observationdialogchange'));showMulti()};
async function multiExport(fmt){if(exportingMulti||cards.some(c=>!c.model))return;exportingMulti=true;renderSummary();try{const filename='历届选举独立对比-'+cards.length+'场';if(fmt==='csv'){const rows=[['地图','选举类别','年份','票种','地图层级','范围','地图显示','指定政党','政党','得票数','得票率(%)','席次','有效票','投票率(%)','选举人数','说明']];for(const [i,c]of cards.entries()){const a=config(c),entries=selectedEntries(c);for(const [k,r]of entries){const ps=Object.entries(r?.parties||{});for(const [p,v]of ps.length?ps:[['',{}]])rows.push([i+1,a.office,a.year,a.ballot,a.level,k,metricNames[a.metric],a.party,p,v.votes,v.share,v.seats,r?.valid,r?.profile?.turnout,r?.profile?.registered,r?.reason||''])}}saveFile(new Blob(['\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),filename+'.csv');return}const cols=cards.length===1?1:2,W=cols*620+48,H=90+Math.ceil(cards.length/cols)*650+50;const out=svg('svg',{xmlns:'http://www.w3.org/2000/svg',width:W,height:H,viewBox:'0 0 '+W+' '+H,'font-family':'Microsoft YaHei, PingFang SC, sans-serif'});out.append(svg('rect',{width:W,height:H,fill:'#fff'}));const txt=(str,x,y,size=18)=>{const n=svg('text',{x,y,'font-size':size,fill:'#233d39'});n.textContent=str;out.append(n)};txt('历届选举独立对比',24,42,30);for(const [i,c]of cards.entries()){const x=24+i%cols*620,y=80+Math.floor(i/cols)*650;txt('地图 '+(i+1)+' · '+title(c),x,y+24,21);txt(c.caption.textContent,x,y+53,17);const g=c.graph.cloneNode(true);g.removeAttribute('class');g.setAttribute('x',x);g.setAttribute('y',y+65);g.setAttribute('width',600);g.setAttribute('height',480);g.setAttribute('viewBox',c.box.join(' '));out.append(g);let lx=x,ly=y+565;for(const chip of c.legend.children){const text=chip.textContent,ww=28+text.length*14;if(lx+ww>x+600){lx=x;ly+=23}out.append(svg('rect',{x:lx,y:ly-13,width:12,height:12,fill:chip.firstChild.style.background}));txt(text,lx+17,ly,13);lx+=ww}}txt('各场统计口径独立；历史边界按可对应底图展示。 · 岛屿调色盘',24,H-16,15);const source=new XMLSerializer().serializeToString(out);saveFile(fmt==='svg'?new Blob([source],{type:'image/svg+xml;charset=utf-8'}):await (fmt==='pdf'?root.HistoryExport.pdfBlob(source,W,H):root.HistoryExport.pngBlob(source,W,H)),filename+'.'+fmt)}catch(err){multiStatus.textContent='导出失败：'+err.message}finally{exportingMulti=false;renderSummary()}}

})(typeof window==='undefined'?globalThis:window);
