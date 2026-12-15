/* Cross-election history: aggregate one electoral grain at a time. */
(function(root){
'use strict';
const Core=typeof module!=='undefined'&&module.exports?require('./history-core.js'):root.HistoryCore;
const Turnout=typeof module!=='undefined'&&module.exports?require('./history-legislative-turnout.js'):root.HistoryLegislativeTurnout;
const MERGED={'台北县':'新北市','桃园县':'桃园市','台中县':'台中市','台南县':'台南市','高雄县':'高雄市'};
const modern=n=>MERGED[n]||n;
const sum=(rows,key)=>rows.length&&rows.every(r=>Number.isFinite(r[key]))?rows.reduce((s,r)=>s+r[key],0):null;
const percent=(n,d)=>Number.isFinite(n)&&d>0?n/d*100:null;
function partyTrendValue(row,party,group){
 if(!row?.complete)return null;
 if(group)return group.some(p=>Object.hasOwn(row.parties,p))?group.reduce((sum,p)=>sum+(row.parties[p]||0),0):null;
 return Object.hasOwn(row.parties,party)?row.parties[party]:null;
}
// The same verified identities are used for every historical election and ballot.
function partyListTrendKey(name){
 const key=String(name||'').trim().replaceAll('臺','台').replaceAll('灣','湾').replaceAll('時','时').replaceAll('進','进').replaceAll('黨','党');
 return Core.partyIdentity(key);
}
// Fixed presentation list for party-list votes only; older calculation votes exclude independents.
const PARTY_LIST_TREND_ORDER=['中国国民党','民主进步党','亲民党','新党','台湾团结联盟','台湾民众党','时代力量','台湾基进','无党团结联盟'];
const partyListTrendExcluded=name=>/^(?:无党籍|無黨籍|无党派|無黨派|连署|連署|未[经經]政党推荐|未[经經]政黨推薦)/.test(String(name||'').trim().replace(/^[“”「」『』]/,''));
function partyListTrendGroups(rows,retainDemocraticAlliance=false){
 const order=retainDemocraticAlliance?[...PARTY_LIST_TREND_ORDER,'民主联盟']:PARTY_LIST_TREND_ORDER;
 const present=new Set();
 for(const r of rows||[])if(r.complete)for(const [p,v] of Object.entries(r.parties||{}))if(Number.isFinite(v)&&!partyListTrendExcluded(p))present.add(p);
 return {individual:order.filter(p=>present.has(p)),other:[...present].filter(p=>!order.includes(p)).sort((a,b)=>a.localeCompare(b,'zh'))};
}
// Legislative seat charts retain every party with a positive official seat count.
function legislativeSeatTrendParties(rows){
 const totals=new Map();
 for(const r of rows||[])if(r.complete)for(const [p,n] of Object.entries(r.parties||{}))if(Number.isSafeInteger(n)&&n>0)totals.set(p,(totals.get(p)||0)+n);
 return [...totals].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'zh')).map(([p])=>p);
}
// Use the full verified history of the same election category and geographic scope.
// Seats must be official; local vote leaders are never treated as elected seats.
const TREND_PARTY_VOTE_THRESHOLD=5;
function voteShareTrendGroups(rows,voteHistory=rows){
 const peaks=new Map(),totals=new Map(),winners=new Set();
 for(const r of voteHistory||[]){
  if(r.complete)for(const [p,v] of Object.entries(r.parties||{}))if(Number.isFinite(v))peaks.set(p,Math.max(peaks.get(p)??0,v));
  const seats=r.officialSeats||(r.seatComplete===true?r.seats:null);
  for(const [p,n] of Object.entries(seats||{}))if(Number.isSafeInteger(n)&&n>0)winners.add(p);
 }
 for(const r of rows||[])if(r.complete)for(const [p,v] of Object.entries(r.parties||{}))if(Number.isFinite(v))totals.set(p,(totals.get(p)||0)+v);
 const parties=[...totals].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'zh')).map(([p])=>p);
 const separate=p=>(peaks.get(p)??0)>=TREND_PARTY_VOTE_THRESHOLD||winners.has(p)||p==='无党籍';
 return {individual:parties.filter(separate),other:parties.filter(p=>!separate(p))};
}
// Qualify a local party only by a verified winner in a legal contest of this scope.
// A county/town subtotal of a wider election has no independently elected seats.
function localTrendOfficialSeats(snapshot,selection,actualCounty){
 const {office,level='county',focus='',normalize=String}=selection;
 if((office==='president'&&(actualCounty||level==='town'||focus))||(office==='mayor'&&(level==='town'||focus)))return {};
 const ids=electionIds(snapshot,office),norm=v=>normalize(String(v||''));
 const contests=(snapshot.contests||[]).filter(c=>ids.has(c.election_id)&&(!actualCounty||norm(c.county_name)===actualCounty)&&(office!=='township'||!focus||norm(c.district_name)===focus));
 const counts=new Map(),byContest=new Map(),seats=Object.create(null);
 for(const c of contests){counts.set(c.contest_id,(counts.get(c.contest_id)||0)+1);byContest.set(c.contest_id,[])}
 for(const r of snapshot.candidacies||[])if(byContest.has(r.contest_id))byContest.get(r.contest_id).push(r);
 for(const c of contests){const roster=byContest.get(c.contest_id);if(counts.get(c.contest_id)!==1||!Core.seatCoverage([Core.contestSeatBlock(c,roster)],{requireParty:true}).complete)continue;
  for(const r of roster)if(r.elected_official===true){const p=presidentialIndependentKey(keyParty(norm(r.party_name)));seats[p]=(seats[p]||0)+1}
 }
 return seats;
}
// Stable chart labels retain the familiar name across verified official renamings.
function partyTrendLabel(p){
 const identity=Core.partyIdentity(p);
 return ({'台湾绿党':'绿党','台湾SoR无法党':'台湾双语无法党'})[identity]||identity;
}
// Strict headroom, including exact multiples and 100% observations.
function percentAxisMax(values){
 const peak=Math.max(0,...values.filter(Number.isFinite));
 return (Math.floor(peak/10)+1)*10;
}
// A bounded percentage axis zoom. Anchor is a fraction from bottom to top.
function percentZoomRange(range,scale,anchor=.5,ceiling=100){
 const [lo,hi]=range;if(!Number.isFinite(lo)||!Number.isFinite(hi)||hi<=lo||!Number.isFinite(scale)||scale<=0)return [0,60];
 const ratio=Math.max(0,Math.min(1,Number.isFinite(anchor)?anchor:.5)),span=Math.max(2,Math.min(ceiling,(hi-lo)*scale));
 const point=lo+(hi-lo)*ratio,min=Math.max(0,Math.min(ceiling-span,point-span*ratio));
 return [min,min+span];
}
// Pan by percentage points without changing the current zoom span.
function percentPanRange(range,delta,ceiling=100){
 const [lo,hi]=range;if(!Number.isFinite(lo)||!Number.isFinite(hi)||hi<=lo||hi-lo>ceiling||!Number.isFinite(delta))return [0,60];
 const span=hi-lo,min=Math.max(0,Math.min(ceiling-span,lo+delta));
 return [min,min+span];
}
function percentZoomTicks(range){
 const [lo,hi]=range,rough=(hi-lo)/6,order=10**Math.floor(Math.log10(rough)),step=([1,2,2.5,5,10].find(n=>n*order>=rough-1e-9)||10)*order;
 const ticks=[];for(let i=Math.ceil((lo-1e-9)/step);i*step<=hi+1e-9;i++)ticks.push(Number((i*step).toFixed(6)));return ticks;
}
// Presentation-only detail; totals and the original candidate affiliation are immutable.
function candidateTrendEntries(row,keys,context={}){
 if(!row?.complete||!(row.valid>0))return [];
 const selected=Array.isArray(keys)?keys:[keys];
 const entries=selected.flatMap(key=>(row.candidateDetails?.[key]||[]).map(candidate=>{
  return {...candidate,share:percent(candidate.votes,row.valid)};
 })).filter(c=>Number.isFinite(c.votes)&&Number.isFinite(c.share));
 return entries.sort((a,b)=>b.votes-a.votes||a.name.localeCompare(b.name,'zh'));
}
function candidateTrendTooltip(row,key){
 if(!row?.complete||!Object.hasOwn(row.parties,key))return'';
 const entries=row.candidateDetails?.[key]||[],label=row.partyMeta?.[key]?.label||key;
 const lines=entries.slice(0,12).map(r=>r.name+' · '+r.party+' · '+percent(r.votes,row.valid).toFixed(2)+'%');
 if(entries.length>12)lines.push('其余 '+(entries.length-12)+' 位候选人');
 return entries.length===1?lines[0]:label+'合计 · '+row.parties[key].toFixed(2)+'%'+(lines.length?'\n'+lines.join('\n'):'');
}
const knownBool=x=>typeof x==='boolean';
const genderKnown=x=>['男','女','男性','女性'].includes(x);
const female=x=>x==='女'||x==='女性';
const keyParty=p=>Core.partyIdentity(String(p||'政党资料缺失').replaceAll('臺','台').replace(/^無黨籍.*$/,'无党籍').replace(/^无党籍.*$/,'无党籍'));
const electionIds=(s,office)=>new Set((s.elections||[]).filter(e=>e.office===office).map(e=>e.election_id));
// Township chiefs are a single user-facing office covering ordinary township
// chiefs and elected mountain district chiefs. Historic mountain rows use a
// separate ballot tag; excluding it loses all six districts after 2014.
const acceptsElectorate=(office,requested,value)=>requested==='all'||Core.identity(value)===requested||(office==='township'&&requested==='regional'&&Core.identity(value)==='mountain');
function aggregate(snapshot,{office,electorate='regional',county='',town='',unified=true,normalize=String,partySeats=null,turnoutEnrich=null}={}){
 const s=snapshot,year=s.year,ids=electionIds(s,office),cn=n=>normalize(String(n||'')),area=n=>unified?modern(cn(n)):cn(n);
 const identity=Core.identity;
 const accepts=e=>acceptsElectorate(office,electorate,e);
 const sameCounty=n=>!county||area(n)===county;
 const isLeg=office==='legislative',isPres=office==='president',isList=isLeg&&electorate==='party';
 const geographicVotes=!!town||isLeg&&electorate!=='regional'&&!!county;
 const contests=(s.contests||[]).filter(c=>ids.has(c.election_id)&&accepts(c.electorate)&&sameCounty(c.county_name));
 const csIds=new Set(contests.map(c=>c.contest_id));
 const candidacies=(s.candidacies||[]).filter(c=>csIds.has(c.contest_id));
 let records=candidacies.map(c=>({party:keyParty(cn(c.party_name)),votes:c.votes,elected:c.elected_official===true,gender:c.gender,incumbent:c.incumbent_at_election,name:c.candidate_name,number:c.ballot_number}));
 if(geographicVotes){
  const level=town?'town':'county';
  records=(s.rows||[]).filter(r=>r.type===office&&r.level===level&&accepts(r.electorate)&&sameCounty(r.county)&&(!town||cn(r.town)===town))
   .map(r=>({party:keyParty(cn(r.party)),votes:r.votes,elected:false,gender:r.gender,incumbent:r.incumbent,name:r.name,number:r.number}));
  // Township chiefs are elected in the township itself, not a vote breakdown.
  if(office==='township'&&town){
   const selected=contests.filter(c=>cn(c.district_name)===town),chosen=new Set(selected.map(c=>c.contest_id));
   records=candidacies.filter(c=>chosen.has(c.contest_id)).map(c=>({party:keyParty(cn(c.party_name)),votes:c.votes,elected:c.elected_official===true,gender:c.gender,incumbent:c.incumbent_at_election,name:c.candidate_name,number:c.ballot_number}));
   contests.splice(0,contests.length,...selected);
  }
 }
 const localSeat=office==='township'&&!!town,seatAllowed=!isPres&&(!geographicVotes||localSeat)&&(!isList||!county);
 const partial=(office==='council'&&year===1994&&['all','regional'].includes(electorate)&&(!county||county==='金门县'))||
  (office==='mayor'&&year===2018&&town&&county==='台北市');
 const grainTotal=records.reduce((n,r)=>n+(Number(r.votes)||0),0);
 const expected=isPres&&!county&&!town?s.national?.valid_votes:!geographicVotes?sum(contests,'valid_votes'):null;
 const reconciled=!Number.isFinite(expected)||expected===grainTotal;
 const complete=records.length>0&&!partial&&reconciled&&records.every(r=>Number.isFinite(r.votes)&&r.votes>=0);
 const valid=complete?records.reduce((n,r)=>n+r.votes,0):null;
 const parties=Object.create(null);
 if(complete)for(const r of records){
  const p=parties[r.party]||(parties[r.party]={votes:0,seats:seatAllowed?0:null});
  p.votes+=r.votes;if(seatAllowed&&r.elected)p.seats++;
 }
 let seats=seatAllowed&&complete?records.filter(r=>r.elected).length:null;
 if(isList){
  seats=null;
  if(complete&&seatAllowed&&partySeats?.matchesOfficial){
   seats=partySeats.totalAssigned;
   for(const p of Object.values(parties))p.seats=0;
   for(const p of partySeats.parties){const k=keyParty(cn(p.party));if(parties[k])parties[k].seats+=p.seats;else parties[k]={votes:0,seats:p.seats}}
  }else for(const p of Object.values(parties))p.seats=null;
 }
 // National presidential candidate records repeat by county; count each ticket once.
 const people=isPres?[...new Map(records.map(r=>[String(r.number)+'|'+r.name,r])).values()]:records;
 const peopleAllowed=complete&&!isList&&(!geographicVotes||localSeat);
 const electedPeople=people.filter(r=>r.elected);
 const sexKnown=people.filter(r=>genderKnown(r.gender)),sexElected=electedPeople.filter(r=>genderKnown(r.gender));
 const incumbents=people.filter(r=>r.incumbent===true),incKnown=people.filter(r=>knownBool(r.incumbent));
 let registered=null,cast=null,invalid=null;
 if(complete&&(!geographicVotes||localSeat)){
  const profile=isPres&&!county?s.national:null;
  registered=profile?.registered_voters??sum(contests,'registered_voters');
  cast=profile?.ballots_cast??sum(contests,'ballots_cast');
  invalid=profile?.invalid_votes??sum(contests,'invalid_votes');
 }
 if(complete&&isLeg&&turnoutEnrich&&!(isList&&year<2008)){
  const p=turnoutEnrich({validVotes:valid,turnoutGroups:[]},{year,electorate,scope:town?'town':county?'county':'all',county,area:town});
  registered=p.registeredVoters??registered;cast=p.ballotsCast??cast;invalid=p.invalidVotes??invalid;
 }
 if(complete&&town&&!localSeat){
  const profiles=(s.townProfiles||[]).filter(p=>p.office===office&&sameCounty(p.county||p.county_name)&&cn(p.town||p.town_name)===town);
  if(profiles.length&&sum(profiles,'valid_votes')===valid){registered=sum(profiles,'registered_voters');cast=sum(profiles,'ballots_cast');invalid=sum(profiles,'invalid_votes')}
 }
 if(!Number.isFinite(cast)||!Number.isFinite(registered)||cast>registered||cast<valid){registered=null;cast=null;invalid=null}
 if(!Number.isFinite(invalid)||valid+invalid!==cast)invalid=null;
 const actualNames=geographicVotes&&!localSeat?[...new Set((s.rows||[]).filter(r=>r.type===office&&r.level===(town?'town':'county')&&accepts(r.electorate)&&sameCounty(r.county)&&(!town||cn(r.town)===town)).map(r=>cn(r.county)).filter(Boolean))]:[...new Set(contests.map(c=>cn(c.county_name)))];
 const dates=[...new Set(contests.map(c=>c.election_date?.slice(0,4)).filter(Boolean))].sort();
 const partyLeader=metric=>{if(!complete)return null;const a=Object.entries(parties).filter(([,p])=>Number.isFinite(p[metric])).sort((a,b)=>b[1][metric]-a[1][metric]);if(!a.length||!a[0][1][metric])return null;return a.length>1&&a[0][1][metric]===a[1][1][metric]?'并列':a[0][0]};
 return {year,label:county&&dates.length?dates.join('/'):String(year),complete,reason:partial?'当届记录缺失，未将部分数据当作完整结果':!reconciled?'候选人票数与已核验有效票不一致':records.length?'':'本范围没有可核实的当届结果',
  valid,seats,parties,registered,cast,invalid,turnout:percent(cast,registered),validRate:percent(valid,cast),
  candidateCount:peopleAllowed?people.length:null,electedCount:peopleAllowed?electedPeople.length:null,
  femaleCandidate:peopleAllowed?percent(people.filter(r=>female(r.gender)).length,sexKnown.length):null,
  femaleElected:peopleAllowed?percent(electedPeople.filter(r=>female(r.gender)).length,sexElected.length):null,
  genderCoverage:peopleAllowed?percent(sexKnown.length,people.length):null,
  electedGenderCoverage:peopleAllowed?percent(sexElected.length,electedPeople.length):null,
  incumbentRate:peopleAllowed?percent(incumbents.length,incKnown.length):null,
  reelectionRate:peopleAllowed?percent(incumbents.filter(r=>r.elected).length,incumbents.length):null,
  incumbentCoverage:peopleAllowed?percent(incKnown.length,people.length):null,
  seatLeader:partyLeader('seats'),voteLeader:partyLeader('votes'),contests:contests.length,
  actualCounties:actualNames,oldPartyVote:isList&&year<2008};
}
function value(row,party,metric){
 if(!row?.complete)return null;
 const p=row.parties?.[party];
 if(metric==='votes')return p?.votes??0;
 if(metric==='share')return percent(p?.votes??0,row.valid);
 if(metric==='seats')return Number.isFinite(row.seats)?p?.seats??0:null;
 if(metric==='seatShare')return Number.isFinite(row.seats)?percent(p?.seats??0,row.seats):null;
 if(metric==='rank'){
  if(!Number.isFinite(row.seats)||!p?.seats)return null;
  return 1+Object.values(row.parties).filter(x=>x.seats>p.seats).length;
 }
 return null;
}
function difference(a,b,party,metric){const x=value(a,party,metric),y=value(b,party,metric);return Number.isFinite(x)&&Number.isFinite(y)?y-x:null}
// Match the map grain and filter exactly. A trend over leading candidates
// uses each region's top individual, NOT the aggregate of all party nominees.
// Resolve names from the original election records, never from a modern map.
const RENAME_FAMILIES=[['台北县','新北市'],['桃园县','桃园市']];
const MERGE_FAMILIES=[['台中县','台中市'],['台南县','台南市'],['高雄县','高雄市']];
function historicalCountyFamily(county){
 return [...RENAME_FAMILIES,...MERGE_FAMILIES].find(group=>group.includes(county))||[county];
}
function trendChartScopes(rows,county){
 if(!MERGE_FAMILIES.some(group=>group[1]===county))return[{label:'',rows}];
 const [oldCounty,oldCity]=historicalCountyFamily(county);
 const order=[['原'+oldCity,'旧'+oldCity],['原'+oldCounty,'旧'+oldCounty],['合并后'+oldCity,'合并后'+oldCity]];
 const sections=order.map(([label,key])=>({label,rows:rows.filter(r=>r.scopeSeries===key)})).filter(section=>section.rows.length);
 const unmatched=rows.filter(r=>!order.some(([,key])=>r.scopeSeries===key));
 if(unmatched.length)sections.push({label:'未能归属当届县市',rows:unmatched});
 return sections.length>1?sections:[{label:'',rows}];
}
// A county cannot be assigned seats from nationwide indigenous/list ballots.
// For the combined map, its comparable historical series is regional seats.
function trendEffectiveSelection(selection){
 return selection.office==='legislative'&&selection.electorate==='all'&&selection.county?
  {...selection,electorate:'regional'}:selection;
}

/* Township-chief regular election eligibility is determined by the legal
   geography of the cycle, independently of archive completeness.
   CEC meeting 388: 2009 elections cancelled in the four upgrading counties.
   MOI 2014 Local Government Act revision: six mountain districts elect chiefs.
   1994 archive absence is NOT evidence of no election. */
const TOWNSHIP_NO_CITY=new Set(['台北市','基隆市','新竹市','嘉义市']);
const TOWNSHIP_UPGRADE_2009=new Set(['台北县','台中县','台南县','高雄县']);
const TOWNSHIP_MOUNTAIN_DISTRICTS={'新北市':['乌来区'],'桃园市':['复兴区'],'台中市':['和平区'],'高雄市':['茂林区','桃源区','那玛夏区']};
function townshipElectionScopes(year,county){
 year=Number(year);if(!county)return [''];
 const family=historicalCountyFamily(county);
 if(TOWNSHIP_NO_CITY.has(county))return [];
 if(year<2014){
  const historical=family.length>1?family[0]:county;
  if(year>=2009&&TOWNSHIP_UPGRADE_2009.has(historical))return [];
  return historical.endsWith('县')?[historical]:[];
 }
 const current=family.length>1?family[1]:county;
 return current.endsWith('县')||Object.hasOwn(TOWNSHIP_MOUNTAIN_DISTRICTS,current)?[current]:[];
}
function townshipAreaApplicable(year,county,town){
 if(!townshipElectionScopes(year,county).includes(county))return false;
 if(Number(year)>=2014&&Object.hasOwn(TOWNSHIP_MOUNTAIN_DISTRICTS,county))return TOWNSHIP_MOUNTAIN_DISTRICTS[county].includes(town);
 return true;
}

function historicalCountyScopes(snapshot,selection){
 const {county='',office,normalize=String}=selection;
 if(!county)return [''];
 if(office==='township')return townshipElectionScopes(snapshot.year,county);
 const family=historicalCountyFamily(county);
 if(family.length===1)return [county];
 const norm=v=>normalize(String(v||''));
 const ids=electionIds(snapshot,office);
 // County membership is based on this office, not another election in the
 // same two-year batch. Prefer original contests; vote-only records can also
 // establish a geographic name (e.g. party-list or indigenous local tallies).
 const present=new Set([
  ...(snapshot.contests||[]).filter(c=>ids.has(c.election_id)).map(c=>norm(c.county_name)),
  ...(snapshot.rows||[]).filter(r=>r.type===office).map(r=>norm(r.county))
 ]);
 const available=family.filter(n=>present.has(n));
 return available.length?available:[county];
}
// Dates must be derived from this office's original contests, not the
// shared local-election cycle (which also contains a different office).
// General-election dates for legislative archives whose original entity records omit the date.
// https://taiwan-database.net/LL-M05.htm (Legislative periods, election dates)
const LEGISLATIVE_ELECTION_DATES={1992:'1992-12-19',1995:'1995-12-02',1998:'1998-12-05',2001:'2001-12-01',2004:'2004-12-11',2008:'2008-01-12',2012:'2012-01-14',2016:'2016-01-16',2020:'2020-01-11',2024:'2024-01-13'};
function electionDates(snapshot,office,county='',normalize=String){
 const elections=new Map((snapshot.elections||[]).filter(e=>e.office===office).map(e=>[e.election_id,e]));
 const contests=(snapshot.contests||[]).filter(c=>elections.has(c.election_id)&&(!county||normalize(String(c.county_name||''))===county));
 const date=d=>/^\d{4}-\d{2}-\d{2}$/.test(d||'')?d:null;
 const dates=contests.map(c=>date(c.election_date)||date(elections.get(c.election_id)?.election_date));
 if(!county&&!contests.length)for(const e of elections.values())dates.push(date(e.election_date));
 if(office==='legislative'&&elections.size&&(contests.length||!county))return [...new Set(dates.map(d=>d||LEGISLATIVE_ELECTION_DATES[snapshot.year]).filter(Boolean))].sort();
 return [...new Set(dates.filter(Boolean))].sort();
}
function partyParticipationValue(row,party,group){
 if(!row?.complete||!Array.isArray(row.participatingParties))return null;
 const participants=new Set(row.participatingParties);
 const present=p=>participants.has(p)||Object.hasOwn(row.parties||{},p);
 if(group){if(!group.some(present))return null;return group.reduce((sum,p)=>sum+(row.parties?.[p]||0),0)}
 if(!present(party))return null;
 return row.parties?.[party]??0;
}
function historicalScopeRows(snapshot,selection,anchor){
 const {county='',office,normalize=String}=selection;
 const family=historicalCountyFamily(county),merged=MERGE_FAMILIES.some(g=>g.includes(county));
 const scopes=historicalCountyScopes(snapshot,selection);
 return scopes.map(actualCounty=>{
  const result=mapTrend(snapshot,{...selection,county:actualCounty,anchorCounty:county},anchor);
  const actualDates=electionDates(snapshot,office,actualCounty,normalize),dates=[...new Set(actualDates.map(d=>d.slice(0,4)))];
  if(dates.length)result.label=dates.join('/');
  result.dates=actualDates;result.cycle=snapshot.year;
  result.county=actualCounty;
  // Different pre-merger county and city are separate comparison units.
  // Do not join vote trends across their merger as if the boundaries stayed fixed.
  const oldPair=merged&&(scopes.length>1||actualCounty===family[0]||Number(dates[0]||snapshot.year)<2010);
  result.scopeSeries=merged?(oldPair?'旧'+actualCounty:'合并后'+actualCounty):family[0];
  result.scopeLabel=family.length>1?actualCounty:'';
  return result;
 });
}
// Compare the displayed geographic grain with the original legal returns.
// County subtotals of national ballots must close per candidate/party, not just
// in aggregate. Older calculation votes can omit nonparticipating parties.
function legislativeVoteEvidence(snapshot,ballot,county,focus,rows,normalize=String){
 const fail=reason=>({complete:false,reason,valid:null}),ok=valid=>({complete:true,reason:'',valid});
 const vote=n=>Number.isSafeInteger(n)&&n>=0;
 const norm=v=>normalize(String(v??'')).trim(),party=p=>Core.partyIdentity(Core.historicalParty(p,normalize));
 const num=v=>/^\d+$/.test(norm(v))?String(Number(v)):norm(v);
 const ids=electionIds(snapshot,'legislative'),all=(snapshot.contests||[]).filter(c=>ids.has(c.election_id)&&Core.identity(c.electorate)===ballot);
 const rosterKey=r=>JSON.stringify([norm(r.district),num(r.number),norm(r.name),party(r.party)]);
 const partyKey=r=>norm(r.party||r.name);
 const old=Number(snapshot.year)<2008,rawKey=ballot==='party'?partyKey:rosterKey;
 function map(list,key){
  const out=new Map();
  for(const r of list){const k=key(r);if(!k||!vote(r.votes)||party(r.party||r.name)==='政党资料缺失'||out.has(k))return null;out.set(k,r.votes)}
  return out;
 }
 const same=(a,b)=>a&&b&&a.size===b.size&&[...a].every(([k,v])=>b.get(k)===v);
 const shown=map(rows,rawKey);
 if(!shown||!rows.length)return fail('得票记录缺失、重复或推荐政党待核');
 const sum=m=>[...m.values()].reduce((n,v)=>n+v,0);
 // A county or district profile is independent of the displayed candidate
 // rows. Do not use a whole-county denominator for one of several districts,
 // nor an ordinary voter profile for pre-2008 calculated list votes.
 const checkedLocal=(valid,district='',wholeCounty=false)=>{
  if(!county||ballot==='party'&&old)return ok(valid);
  const profiles=snapshot.geographicProfiles?.[ballot];
  const records=district?[profiles?.district?.[county]?.[district]]:[profiles?.county?.[county]];
  const values=[...records.map(r=>r?.[2]),...(Turnout?.voteDenominators?.(snapshot.year,ballot,county,district)||[])];
  if(district&&wholeCounty)values.push(profiles?.county?.[county]?.[2],...(Turnout?.voteDenominators?.(snapshot.year,ballot,county)||[]));
  return values.some(n=>Number.isSafeInteger(n)&&n>=0&&n!==valid)?fail('地方独立有效票统计与得票记录不一致'):ok(valid);
 };
 const direct=(cs,list)=>{
  const wantedIds=new Set(cs.map(c=>c.contest_id)),records=(snapshot.candidacies||[]).filter(c=>wantedIds.has(c.contest_id)),byId=new Map(cs.map(c=>[c.contest_id,c]));
  const evidence=directContestVotes(cs,records,normalize);
  if(!evidence.complete)return fail('正式选区有效票与候选人票表未逐区对账');
  const source=map(records.map(r=>({district:byId.get(r.contest_id).district_name,number:r.ballot_number,name:r.candidate_name,party:r.party_name,votes:r.votes})),rosterKey);
  return same(source,list)?ok(evidence.valid):fail('展示票表与正式候选人记录不一致');
 };
 if(ballot==='regional'||!county&&ballot!=='party'){
  const cs=all.filter(c=>(!county||norm(c.county_name)===county)&&(!focus||Core.districtNumber(c.district_name)===Core.districtNumber(focus)));
  if(!county){const year=Number(snapshot.year),quotas=year===1992?[119,3,3]:year===1995?[122,3,3]:[1998,2001,2004].includes(year)?[168,4,4]:[2008,2012,2016,2020,2024].includes(year)?[73,3,3]:null,expected=quotas?.[['regional','plains','mountain'].indexOf(ballot)];
   if(!Number.isSafeInteger(expected)||cs.some(c=>!Number.isSafeInteger(c.seats)||c.seats<=0)||cs.reduce((n,c)=>n+c.seats,0)!==expected)return fail('当届法定选区目录尚未核全');
  }
  const evidence=direct(cs,shown);
  if(!evidence.complete)return evidence;
  const number=focus?String(Core.districtNumber(focus)||''):'';
  // A focus without a recognized number cannot use a whole-county total.
  if(focus&&!number)return evidence;
  return checkedLocal(evidence.valid,number,!!focus&&all.filter(c=>norm(c.county_name)===county).length===1);
 }
 const nationalRows=(snapshot.rows||[]).filter(r=>r.type==='legislative'&&r.electorate===ballot&&r.level==='national');
 const national=map(nationalRows,rawKey);
 if(!national||!national.size)return fail('全国票表缺失或重复');
 if(ballot==='party'){
  if(all.length!==1||!vote(all[0].valid_votes)||sum(national)!==all[0].valid_votes)return fail('名单票与当届有效票未对账');
  if(!old&&nationalRows.some(r=>partyListTrendExcluded(party(r.party||r.name))))return fail('独立政党票不得混入无党籍计算票');
 }else{
  const evidence=direct(all,national);
  if(!evidence.complete)return evidence;
 }
 if(!county)return same(shown,national)?ok(sum(national)):fail('全国展示票表与原票表不一致');
 const countyRows=(snapshot.rows||[]).filter(r=>r.type==='legislative'&&r.electorate===ballot&&r.level==='county');
 const groups=new Map(),rollup=new Map();
 for(const r of countyRows){const name=norm(r.county),k=rawKey(r);if(!name||!national.has(k)||!vote(r.votes))return fail('地方票表与全国名录未匹配');
  if(!groups.has(name))groups.set(name,new Set());const set=groups.get(name);if(set.has(k))return fail('地方票表存在重复记录');set.add(k);rollup.set(k,(rollup.get(k)||0)+r.votes);
 }
 if(!same(rollup,national))return fail('县市汇总与全国逐项票数未对账');
 if((ballot!=='party'||!old)&&shown.size!==national.size)return fail('地方候选人或政党名录不完整');
 // Match the requested county itself as well as the national roll-up.
 const local=map(countyRows.filter(r=>norm(r.county)===county),rawKey);
 if(!same(local,shown))return fail('展示票表与当届县市记录不一致');
 return checkedLocal(sum(shown));
}
// Party shares come from one ballot and one geographic grain. The combined
// national view uses the party-list allocation vote, never adds four ballots.
function legislativeVoteShares(snapshot,selection,anchor){
 const county=selection.county||'',year=Number(snapshot.year),ballot=selection.electorate==='all'?'party':selection.electorate;
 const norm=v=>selection.normalize?selection.normalize(String(v||'')):String(v||'');
 const family=historicalCountyFamily(county),merged=MERGE_FAMILIES.some(g=>g.includes(county));
 return historicalCountyScopes(snapshot,{...selection,office:'legislative'}).map(actualCounty=>{
  const dates=electionDates(snapshot,'legislative',actualCounty,selection.normalize||String),years=[...new Set(dates.map(d=>d.slice(0,4)))];
  const oldPair=merged&&(family.length>1&&actualCounty===family[0]||year<2010);
  const base={year,label:years.join('/')||String(year),dates,county:actualCounty,scopeLabel:family.length>1?actualCounty:'',
   scopeSeries:merged?(oldPair?'旧'+actualCounty:'合并后'+actualCounty):family[0],oldPartyVote:ballot==='party'&&year<2008};
  const empty=reason=>({...base,complete:false,reason,parties:{},votes:{},valid:null});
  const focus=ballot==='regional'?selection.focus||'':'';
  if(focus&&anchor){const check=mapTrend(snapshot,{...selection,county:actualCounty,anchorCounty:county,electorate:'regional',metric:'party'},anchor);if(!check.complete)return empty(check.reason)}
  const level=!county?'national':focus?'district':'county';
  const rows=(snapshot.rows||[]).filter(r=>r.type==='legislative'&&r.electorate===ballot&&r.level===level&&
   (!actualCounty||norm(r.county)===actualCounty)&&(!focus||Core.districtNumber(r.district)===Core.districtNumber(focus)));
  if(!rows.length)return empty('该票种当前范围没有可核实的得票记录');
  const evidence=legislativeVoteEvidence(snapshot,ballot,actualCounty,focus,rows,norm);
  if(!evidence.complete)return empty(evidence.reason);
  const rawValid=evidence.valid;
  if(!rawValid)return empty('该票种有效票为零');
  const votes=Object.create(null);let excludedVotes=0;
  for(const r of rows){
   const raw=keyParty(norm(r.party)),party=ballot==='party'?partyListTrendKey(raw):raw;
   if(base.oldPartyVote&&partyListTrendExcluded(party)){excludedVotes+=r.votes;continue}
   votes[party]=(votes[party]||0)+r.votes;
  }
  const valid=rawValid-excludedVotes;
  if(!valid)return {...empty('扣除无党籍后政党得票总数为零'),rawValid,excludedVotes};
  const parties=Object.fromEntries(Object.entries(votes).map(([p,v])=>[p,v/valid*100]));
  return {...base,complete:true,reason:'',parties,votes,valid,rawValid,excludedVotes};
 });
}
// Ballot inventory transcribed separately from CEC source snapshots (1998–2018),
 // 2022 official district metadata, and the 2026 published result archive.
 // 2005/06 and 2009/10 use the combined election cycle. 1994 is incomplete.
 const COUNCIL_BALLOT_INVENTORY={
  "1998": {
    "plains": "台东县 台中县 台北县 基隆市 屏东县 桃园县 花莲县 苗栗县 高雄县",
    "mountain": "南投县 台东县 台中县 台北县 嘉义县 宜兰县 屏东县 新竹县 桃园县 花莲县 苗栗县 高雄县",
    "regional": "云林县 南投县 台东县 台中县 台中市 台北县 台北市 台南县 台南市 嘉义县 嘉义市 基隆市 宜兰县 屏东县 彰化县 新竹县 新竹市 桃园县 澎湖县 花莲县 苗栗县 连江县 金门县 高雄县 高雄市"
  },
  "2002": {
    "plains": "台东县 台中县 台中市 台北县 基隆市 屏东县 彰化县 桃园县 花莲县 苗栗县 高雄县",
    "mountain": "南投县 台东县 台中县 台北县 嘉义县 宜兰县 屏东县 新竹县 桃园县 花莲县 苗栗县 高雄县",
    "regional": "云林县 南投县 台东县 台中县 台中市 台北县 台北市 台南县 台南市 嘉义县 嘉义市 基隆市 宜兰县 屏东县 彰化县 新竹县 新竹市 桃园县 澎湖县 花莲县 苗栗县 连江县 金门县 高雄县 高雄市"
  },
  "2006": {
    "plains": "台东县 台中县 台中市 台北县 基隆市 屏东县 彰化县 新竹县 桃园县 花莲县 苗栗县 高雄县",
    "mountain": "南投县 台东县 台中县 台北县 嘉义县 宜兰县 屏东县 新竹县 桃园县 花莲县 苗栗县 高雄县",
    "regional": "云林县 南投县 台东县 台中县 台中市 台北县 台北市 台南县 台南市 嘉义县 嘉义市 基隆市 宜兰县 屏东县 彰化县 新竹县 新竹市 桃园县 澎湖县 花莲县 苗栗县 连江县 金门县 高雄县 高雄市"
  },
  "2010": {
    "plains": "台东县 台中市 台北市 台南市 基隆市 宜兰县 屏东县 彰化县 新北市 新竹县 桃园县 花莲县 苗栗县 高雄市",
    "mountain": "南投县 台东县 台中市 台北市 台南市 嘉义县 宜兰县 屏东县 新北市 新竹县 桃园县 花莲县 苗栗县 高雄市",
    "regional": "云林县 南投县 台东县 台中市 台北市 台南市 嘉义县 嘉义市 基隆市 宜兰县 屏东县 彰化县 新北市 新竹县 新竹市 桃园县 澎湖县 花莲县 苗栗县 连江县 金门县 高雄市"
  },
  "2014": {
    "plains": "南投县 台东县 台中市 台北市 台南市 基隆市 宜兰县 屏东县 彰化县 新北市 新竹县 新竹市 桃园市 花莲县 苗栗县 高雄市",
    "mountain": "南投县 台东县 台中市 台北市 台南市 嘉义县 宜兰县 屏东县 新北市 新竹县 桃园市 花莲县 苗栗县 高雄市",
    "regional": "云林县 南投县 台东县 台中市 台北市 台南市 嘉义县 嘉义市 基隆市 宜兰县 屏东县 彰化县 新北市 新竹县 新竹市 桃园市 澎湖县 花莲县 苗栗县 连江县 金门县 高雄市"
  },
  "2018": {
    "plains": "南投县 台东县 台中市 台北市 台南市 基隆市 宜兰县 屏东县 彰化县 新北市 新竹县 新竹市 桃园市 花莲县 苗栗县 高雄市",
    "mountain": "南投县 台东县 台中市 台北市 台南市 嘉义县 宜兰县 屏东县 新北市 新竹县 桃园市 花莲县 苗栗县 高雄市",
    "regional": "云林县 南投县 台东县 台中市 台北市 台南市 嘉义县 嘉义市 基隆市 宜兰县 屏东县 彰化县 新北市 新竹县 新竹市 桃园市 澎湖县 花莲县 苗栗县 连江县 金门县 高雄市"
  },
  "2022": {
    "plains": "南投县 台东县 台中市 台北市 台南市 基隆市 宜兰县 屏东县 彰化县 新北市 新竹县 新竹市 桃园市 花莲县 苗栗县 高雄市",
    "mountain": "南投县 台东县 台中市 台北市 台南市 嘉义县 宜兰县 屏东县 新北市 新竹县 桃园市 花莲县 苗栗县 高雄市",
    "regional": "云林县 南投县 台东县 台中市 台北市 台南市 嘉义县 嘉义市 基隆市 宜兰县 屏东县 彰化县 新北市 新竹县 新竹市 桃园市 澎湖县 花莲县 苗栗县 连江县 金门县 高雄市"
  },
  "2026": {
    "plains": "云林县 南投县 台东县 台中市 台北市 台南市 基隆市 宜兰县 屏东县 彰化县 新北市 新竹县 新竹市 桃园市 花莲县 苗栗县 高雄市",
    "mountain": "云林县 基隆市 彰化县 新竹市 南投县 台东县 台中市 台北市 台南市 嘉义县 宜兰县 屏东县 新北市 新竹县 桃园市 花莲县 苗栗县 高雄市",
    "regional": "云林县 南投县 台东县 台中市 台北市 台南市 嘉义县 嘉义市 基隆市 宜兰县 屏东县 彰化县 新北市 新竹县 新竹市 桃园市 澎湖县 花莲县 苗栗县 连江县 金门县 高雄市"
  }
};
 const ballotStatus=(status,reason)=>({status,reason});
 function councilBallotStatus(snapshot,county,electorate,normalize=String){
  const year=Number(snapshot.year),ids=electionIds(snapshot,'council'),norm=v=>normalize(String(v||''));
  const all=(snapshot.contests||[]).filter(c=>ids.has(c.election_id));
  const local=all.filter(c=>!county||norm(c.county_name)===county);
  const has=(cs,b)=>cs.some(c=>Core.identity(c.electorate)===b);
  const matches=local.filter(c=>electorate==='all'||Core.identity(c.electorate)===electorate);
  const oldPooled=year<=2006&&['台北市','高雄市'].includes(county);
  if(!matches.length&&oldPooled&&['plains','mountain'].includes(electorate))return ballotStatus('na','当届少数民族议员合并选举，未分设平地与山地选区');
  if(!matches.length&&electorate==='indigenous'&&year>=2010&&year<=2026)return ballotStatus('na','当届已改用平地、山地分类选区，或未设置少数民族席次');
  if(year===1994){
   if((!county||county==='金门县')&&['all','regional'].includes(electorate))return ballotStatus('missing','1994年县市议员原始得票尚不完整；金门16席候选人完整票表缺失');
   if(['mountain','regional'].includes(electorate)&&(!county||['桃园县','新竹县','苗栗县','高雄县'].includes(county)))return ballotStatus('unknown','1994年山地席次分类待原始选区公告核实（中选会统计30席，现有档案仅明确标注23席）');
   if(!matches.length&&county==='金门县'&&['plains','mountain','indigenous'].includes(electorate))return ballotStatus('na','1994年金门仅设五个区域议员选区');
   if(!matches.length)return ballotStatus('unknown','1994年当届选区设置或原始票表待核实');
   return null;
  }
  const inventory=COUNCIL_BALLOT_INVENTORY[year];
  if(inventory){
   const expected=b=>b==='indigenous'?(year<=2006?['台北市','高雄市']:[]):(inventory[b]||'').split(' ').filter(Boolean);
   const checks=electorate==='all'?['regional','plains','mountain','indigenous']:['regional','plains','mountain','indigenous'].includes(electorate)?[electorate]:[];
   for(const b of checks){
    const wanted=expected(b).filter(n=>!county||n===county);
    const absent=wanted.filter(n=>!has(all.filter(c=>norm(c.county_name)===n),b));
    if(absent.length)return ballotStatus('missing','当届有该类别选区，本站尚缺对应结果：'+absent.join('、'));
   }
   if(!matches.length&&checks.length&&county&&local.length&&!expected(electorate).includes(county))return ballotStatus('na','当届未设置该类别议员选区（按当届选区档案核对）');
  }
  if(!matches.length)return ballotStatus('unknown','当届选区设置或档案覆盖待核实');
  return null;
 }
function councilBallotRows(snapshot,selection){
 const {county='',electorate='all',normalize=String}=selection;
 const family=historicalCountyFamily(county),merged=MERGE_FAMILIES.some(g=>g.includes(county));
 return historicalCountyScopes(snapshot,{...selection,office:'council'}).map(actualCounty=>{
  const dates=electionDates(snapshot,'council',actualCounty,normalize),years=[...new Set(dates.map(d=>d.slice(0,4)))];
  const oldPair=merged&&(family.length>1&&actualCounty===family[0]||snapshot.year<2010);
  const base={year:snapshot.year,label:years.join('/')||String(snapshot.year),dates,county:actualCounty,scopeLabel:family.length>1?actualCounty:'',scopeSeries:merged?(oldPair?'旧'+actualCounty:'合并后'+actualCounty):family[0]};
  const coverage=councilBallotStatus(snapshot,actualCounty,electorate,normalize);
  if(coverage)return{...base,electorate,complete:false,seatComplete:false,status:coverage.status,reason:coverage.reason,seatReason:coverage.reason,seats:{},parties:{},valid:null};
  const ids=electionIds(snapshot,'council');
  const selected=(snapshot.contests||[]).filter(c=>ids.has(c.election_id)&&(!actualCounty||normalize(String(c.county_name||''))===actualCounty)&&(electorate==='all'||Core.identity(c.electorate)===electorate));
  const selectedIds=new Set(selected.map(c=>c.contest_id)),byContest=new Map(selected.map(c=>[c.contest_id,[]]));
  const records=(snapshot.candidacies||[]).filter(c=>selectedIds.has(c.contest_id));
  for(const c of records)byContest.get(c.contest_id).push(c);
  // Independently verify elected seats and candidate vote totals.
  const party=p=>Core.partyIdentity(Core.historicalParty(p,normalize));
  const seatCheck=Core.seatCoverage(selected.map(c=>Core.contestSeatBlock(c,byContest.get(c.contest_id))),{requireParty:true});
  const seatComplete=selectedIds.size===selected.length&&seatCheck.complete&&records.filter(c=>c.elected_official===true).every(c=>party(c.party_name)!=='政党资料缺失');
  const seats=Object.create(null),parties=Object.create(null);
  if(seatComplete)for(const c of records){const k=party(c.party_name);if(k!=='政党资料缺失')seats[k]=(seats[k]||0)+Number(c.elected_official===true)}
  const voteCheck=directContestVotes(selected,records,normalize),complete=voteCheck.complete&&voteCheck.valid>0;
  if(complete)for(const c of records){const k=party(c.party_name);parties[k]=(parties[k]||0)+c.votes}
  if(complete)for(const k of Object.keys(parties))parties[k]=parties[k]/voteCheck.valid*100;
  return{...base,electorate,complete,seatComplete,reason:complete?'':voteCheck.complete?'该票种有效票为零':'正式选区有效票、候选人票表或推荐政党未逐区对账',seatReason:seatComplete?'':'正式当选人数、身份、推荐政党或选区名额未能对账',seats,parties,valid:complete?voteCheck.valid:null};
 });
}
// Adapt the same row to the seat chart, parliament detail and CSV.
function councilSeatRow(r){
 const complete=r.seatComplete??r.complete;
 return {...r,complete,reason:r.seatReason??r.reason,parties:complete?r.seats:{}};
}
// NCCU https://vote.nccu.edu.tw/cec/D2018635.PDF publishes the 2018 Taipei
// district party totals. Its 12 rows reconcile exactly with the five candidate
// columns in the CEC election-day county table 5-1:
// https://web.cec.gov.tw/upload/file/2018-12-03/37318f85-8abe-4eb3-aade-98eb7f7879a8/7f52f9371d90a38a0280bee4e7a3cd3f.pdf
// The citywide archive separately
// preserves the later court recount and must not be replaced by these rows.
const TAIPEI_2018_TOWN_VOTES=Object.fromEntries([
 ['松山区',428,46381,17387,42356,420],['信义区',502,53955,19934,47762,512],
 ['大安区',585,72325,23651,60939,662],['中山区',476,46746,23483,50604,491],
 ['中正区',370,33897,12633,33752,378],['大同区',266,20763,16896,31679,339],
 ['万华区',427,38666,21400,43411,464],['文山区',707,68586,18985,56479,713],
 ['南港区',287,26282,10830,28896,325],['内湖区',548,61566,21746,65599,639],
 ['士林区',522,55954,33110,63247,651],['北投区',499,52445,24586,56096,578]
].map(([town,...votes])=>[town,votes]));
function trendCandidateRows(snapshot,office,grain,county,focus,norm){
 const rows=(snapshot.rows||[]).filter(r=>r.type===office&&r.level===grain&&(!county||norm(r.county)===county)&&(!focus||grain==='town'&&norm(r.town)===focus));
 if(office!=='mayor'||grain!=='town'||snapshot.year!==2018)return rows;
 return rows.map(r=>{
  if(norm(r.county)!=='台北市')return r;
  const votes=TAIPEI_2018_TOWN_VOTES[norm(r.town)]?.[Number(r.number)-1];
  return Number.isInteger(votes)?{...r,votes}: {...r,votes:null};
 });
}
function localVoteEvidence(shard,conf,normalize=String){
 const norm=v=>normalize(String(v??''));
 const office=conf.office,town=office==='township'||conf.level==='town',key=(c,t)=>norm(c)+'|'+(town?norm(t):'');
 const ids=new Set((shard.elections||[]).filter(e=>e.office===office).map(e=>e.election_id));
 const contests=new Map(),profiles=new Map(),candidates=new Map();
 const add=(m,k,r)=>{if(!m.has(k))m.set(k,[]);m.get(k).push(r)};
 for(const c of shard.contests||[])if(ids.has(c.election_id))add(contests,key(c.county_name,office==='township'?c.district_name:''),c);
 for(const c of shard.candidacies||[])add(candidates,c.contest_id,c);
 if(town&&office!=='township')for(const r of shard.townProfiles||[])if(r.office===office)add(profiles,key(r.county||r.county_name,r.town||r.town_name),r);
 const rowId=r=>JSON.stringify([String(r.number??r.ballot_number??''),norm(r.name??r.candidate_name)]);
 const vote=v=>Number.isSafeInteger(v)&&v>=0;
 return (county,area,rows)=>{
  const local=contests.get(key(county,office==='township'?area:''))||[],c=local.length===1?local[0]:null;
  const roster=c?candidates.get(c.contest_id)||[]:[];
  const got=new Set(rows.map(rowId)),wanted=new Set(roster.map(rowId));
  const unique=got.size===rows.length,rosterOK=unique&&roster.length>0&&wanted.size===roster.length&&got.size===wanted.size&&[...got].every(k=>wanted.has(k));
  const source=town&&office!=='township'?profiles.get(key(county,area))||[]:local;
  const expected=source.length===1&&vote(source[0].valid_votes)?source[0].valid_votes:null;
  const total=unique&&rows.length&&rows.every(r=>vote(r.votes))?rows.reduce((n,r)=>n+r.votes,0):null;
  // T.trendCandidateRows deliberately uses the documented election-day 2018
  // Taipei district table, not the later city/county recount. Its fixed five
  // columns must match the candidate roster; never mix a recount denominator.
  const electionDay=office==='mayor'&&town&&Number(shard.year)===2018&&county==='台北市'&&rows.length===5&&rosterOK&&source.length===1&&source[0].tally_basis==='certified_recount';
  const valid=total!==null&&rosterOK&&(electionDay||expected===total)?total:null;
  const winners=c?.seats===1&&roster.every(r=>typeof r.elected_official==='boolean')?roster.filter(r=>r.elected_official):[];
  const winner=winners.length===1?rowId(winners[0]):null;
  return {valid,winner,electionDay,rosterOK,total,expected};
 };
}
// Validate a geographic aggregate before computing a complete historical trend.
function localTrendCoverage(snapshot,{office,grain,county='',focus='',normalize=String},rows){
 if(!['mayor','president','township'].includes(office))return '';
 const norm=v=>normalize(String(v??'')),town=grain==='town';
 const ids=electionIds(snapshot,office),elections=(snapshot.elections||[]).filter(e=>ids.has(e.election_id));
 const relevant=(snapshot.contests||[]).filter(c=>ids.has(c.election_id)&&(!county||norm(c.county_name)===county)&&(!focus||office!=='township'||norm(c.district_name)===focus));
 const key=(c,t)=>JSON.stringify([norm(c),town?norm(t):'']);
 const groups=new Map();
 for(const r of rows){const k=key(r.county,r.town);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)}
 if(!relevant.length||!groups.size)return '缺少同范围选区或候选人名录';
 if(office==='township'&&!focus&&elections.some(e=>e.coverage==='partial')){
  const partialCounties=new Set((snapshot.partialTownshipReturns||[]).map(r=>norm(r.county)));
  if(!county||partialCounties.has(county)||!elections.some(e=>(e.counties||[]).some(c=>norm(c)===county)))return '当届乡镇市区长档案仅部分收录，不能计算完整范围趋势';
 }
 if(office==='township'||!town){
  const expected=new Set(relevant.map(c=>key(c.county_name,office==='township'?c.district_name:'')));
  if(expected.size!==relevant.length||expected.size!==groups.size||[...expected].some(k=>!groups.has(k)))return '当届选区票表缺失或重复';
 }
 const evidence=localVoteEvidence(snapshot,{office,level:town?'town':'county'},normalize),totals=new Map();
 for(const [k,rs] of groups){
  const [c,t]=JSON.parse(k),check=evidence(c,t,rs);
  if(!check.rosterOK||!Number.isSafeInteger(check.total))return '候选人名录或票数未能对账';
  if(check.valid===null&&(!town||office==='township'||focus||check.expected!==null))return '同范围有效票未能对账';
  totals.set(c,(totals.get(c)||0)+check.total);
 }
 if(town&&office!=='township'){
  const profiles=(snapshot.townProfiles||[]).filter(r=>r.office===office&&(!county||norm(r.county||r.county_name)===county)&&(!focus||norm(r.town||r.town_name)===focus));
  if(profiles.some(r=>!groups.has(key(r.county||r.county_name,r.town||r.town_name))))return '当届乡镇市区票表缺失';
  if(!focus)for(const c of relevant){
   const name=norm(c.county_name),actual=totals.get(name);
   const day=office==='mayor'&&Number(snapshot.year)===2018&&name==='台北市';
   const expected=day?Object.values(TAIPEI_2018_TOWN_VOTES).flat().reduce((a,v)=>a+v,0):c.valid_votes;
   if(!Number.isSafeInteger(expected)||actual!==expected)return '乡镇市区票数与县市有效票未能对账';
  }
 }
 return '';
}
// Normalize independent party presentation after raw or cached aggregation. Preserve v1 archive summaries.
function presidentialIndependentKey(p){
 return /^(?:无党籍|無黨籍|连署|連署)(?:[（(].*[）)])?$/.test(String(p||'').trim())?'无党籍':p;
}
function mergePresidentialIndependents(row){
 if(!row?.complete)return row;
 const parties=Object.create(null),votes=Object.create(null),partyMeta=Object.create(null),candidateDetails=Object.create(null);
 for(const [p,v] of Object.entries(row.parties||{})){const k=presidentialIndependentKey(p);parties[k]=(parties[k]||0)+v;partyMeta[k]=k==='无党籍'?{party:k,label:k}:row.partyMeta?.[p]||{party:k,label:k};}
 for(const [p,v] of Object.entries(row.votes||{})){const k=presidentialIndependentKey(p);votes[k]=(votes[k]||0)+v;}
 for(const [p,entries] of Object.entries(row.candidateDetails||{})){const k=presidentialIndependentKey(p);(candidateDetails[k]||(candidateDetails[k]=[])).push(...entries.map(r=>({...r,party:presidentialIndependentKey(r.party)})));}
 for(const entries of Object.values(candidateDetails))entries.sort((a,b)=>b.votes-a.votes||a.name.localeCompare(b.name,'zh'));
 return {...row,parties,votes,partyMeta,candidateDetails,...(Array.isArray(row.participatingParties)?{participatingParties:[...new Set(row.participatingParties.map(presidentialIndependentKey))]}:{}),...(row.seats?{seats:Object.entries(row.seats).reduce((acc,[p,v])=>{const k=presidentialIndependentKey(p);acc[k]=(acc[k]||0)+v;return acc},Object.create(null))}:{})};
}
function localPartyVoteShares(snapshot,selection){
 const {office,county='',level='county',focus='',normalize=String}=selection;
 const grain=office==='township'||level==='town'?'town':'county';
 const norm=v=>normalize(String(v||''));
 const family=historicalCountyFamily(county),merged=MERGE_FAMILIES.some(g=>g.includes(county));
 return historicalCountyScopes(snapshot,selection).map(actualCounty=>{
  const dates=electionDates(snapshot,office,actualCounty,normalize),years=[...new Set(dates.map(d=>d.slice(0,4)))];
  const oldPair=merged&&(family.length>1&&actualCounty===family[0]||snapshot.year<2010);
  const base={year:snapshot.year,label:years.join('/')||String(snapshot.year),dates,county:actualCounty,scopeLabel:family.length>1?actualCounty:'',scopeSeries:merged?(oldPair?'旧'+actualCounty:'合并后'+actualCounty):family[0]};
  const empty=reason=>({...base,complete:false,reason,parties:{},votes:{},valid:null});
  const rows=trendCandidateRows(snapshot,office,grain,actualCounty,focus,norm);
  if(!rows.length)return empty('当前范围没有可核实的得票记录');
  if(rows.some(r=>!Number.isFinite(r.votes)||r.votes<0))return empty('得票资料不完整');
  const coverage=localTrendCoverage(snapshot,{office,grain,county:actualCounty,focus,normalize},rows);if(coverage)return empty(coverage);
  const valid=rows.reduce((n,r)=>n+r.votes,0);
  if(!valid)return empty('有效票为零');
  const votes=Object.create(null),partyMeta=Object.create(null),candidateGroups=Object.create(null);
  for(const r of rows){
   const party=keyParty(norm(r.party)),name=norm(r.name)||'姓名未载';
   const key=party,label=party==='连署'?'无党籍（连署）':party;
   votes[key]=(votes[key]||0)+r.votes;partyMeta[key]={party,label};
   const candidates=candidateGroups[key]||(candidateGroups[key]=new Map()),identity=[office==='president'?'':norm(r.county),office==='township'?norm(r.town):'',String(r.number||''),name].join('|');
   const candidate=candidates.get(identity)||{name,party:party==='连署'?'无党籍（连署）':party,votes:0};
   candidate.votes+=r.votes;candidates.set(identity,candidate);
  }
  const parties=Object.fromEntries(Object.entries(votes).map(([p,v])=>[p,v/valid*100]));
  const candidateDetails=Object.fromEntries(Object.entries(candidateGroups).map(([p,group])=>[p,[...group.values()].sort((a,b)=>b.votes-a.votes||a.name.localeCompare(b.name,'zh'))]));
  return{...base,complete:true,reason:'',parties,votes,valid,partyMeta,candidateDetails};
 });
}
function mapTrend(snapshot,selection,anchor){
 const {office,electorate='regional',county='',anchorCounty=county,level='county',focus='',metric='party',candidateScope='top',candidate=null,party='',normalize=String}=selection;
 const norm=v=>normalize(String(v||''));
 const partyName=v=>keyParty(norm(v||'政党资料缺失'));
 const isLeg=office==='legislative',isList=isLeg&&electorate==='party';
 const grain=office==='council'||isLeg&&electorate==='regional'?'district':office==='township'||level==='town'?'town':'county';
 const candidateMetric=metric==='share'||metric==='votes';
 const leading=office==='president'||isLeg&&electorate!=='regional'||office==='mayor'&&grain==='town';
 const identity=Core.identity;
 const year=snapshot.year;
 const dates=(snapshot.elections||[]).filter(e=>e.office===office).map(e=>String(e.year||year));
 const ids=electionIds(snapshot,office);
 const localDates=(snapshot.contests||[]).filter(c=>ids.has(c.election_id)&&norm(c.county_name)===county&&acceptsElectorate(office,electorate,c.electorate)).map(c=>c.election_date?.slice(0,4)).filter(Boolean);
 const displayYear=county&&localDates.length?[...new Set(localDates)].sort().join('/'):String(year);
 const empty=reason=>({year,label:displayYear,complete:false,reason,parties:{},participatingParties:[],values:{},valid:null,areas:0});
 if(isLeg&&electorate==='all')return empty('全部类型没有共同的县市席次口径，请分别选择票种');
 if(office==='council'&&year===1994&&(!county||county==='金门县'))return empty('当届议员完整得票资料缺档');
 if(focus&&grain==='district'&&anchor&&(year!==anchor.year||county!==anchorCounty)){
  // District number alone is never a cross-year geographic identifier.
  const getSignature=(s,area)=>{
   const idx=Core.legislativeScopeIndex(s.rows,norm),id=area+'|'+(Core.districtNumber(focus)||'0'),towns=[...(idx.districts.get(id)||[])].sort();
   if(!towns.length||towns.some(t=>(idx.owners.get(area+'|'+t)?.size||0)>1))return null;
   return towns.join('|');
  };
  const a=getSignature(anchor,anchorCounty),b=getSignature(snapshot,county);
  if(!a||!b||a!==b)return empty('选区历届范围不能确认一致');
 }
 const candidateCountyMatches=r=>!candidate?.county||office==='president'||norm(r.county)===norm(candidate.county)||RENAME_FAMILIES.some(g=>g.includes(norm(r.county))&&g.includes(norm(candidate.county)));
 let rows=(office==='mayor'&&grain==='town'?trendCandidateRows(snapshot,office,grain,county,focus,norm):snapshot.rows||[]).filter(r=>r.type===office&&r.level===grain&&acceptsElectorate(office,electorate,r.electorate)&&(!county||norm(r.county)===county)&&(!focus||(grain==='town'?norm(r.town)===focus:grain==='district'?Core.districtNumber(r.district)===Core.districtNumber(focus):true)));
 // 1992 has national-only indigenous returns. Use the actual national
 // electoral district only for an all-area selection, never invent local votes.
 if(!rows.length&&isLeg&&year===1992&&!county&&!focus&&['plains','mountain'].includes(electorate)&&grain==='county')
  rows=(snapshot.rows||[]).filter(r=>r.type===office&&identity(r.electorate)===electorate&&r.level==='national');
 if(!rows.length)return empty('所选范围无可核实的当届记录');
 if(rows.some(r=>!Number.isFinite(r.votes)||r.votes<0))return empty('得票资料不完整');
 const coverage=localTrendCoverage(snapshot,{office,grain,county,focus,normalize},rows);if(coverage)return empty(coverage);
 const participatingParties=[...new Set(rows.map(r=>partyName(r.party)).filter(p=>p&&!/缺失|未知|待核/.test(p)))].sort((a,b)=>a.localeCompare(b,'zh-CN'));
 const groups=new Map();
 for(const r of rows){
  const id=[norm(r.county),identity(r.electorate),grain==='district'?Core.districtNumber(r.district)||norm(r.district):grain==='town'?norm(r.town):''].join('|');
  if(!groups.has(id))groups.set(id,[]);groups.get(id).push(r);
 }
 const selected={};const add=(key,n)=>{if(!Object.hasOwn(selected,key))Object.defineProperty(selected,key,{value:0,writable:true,enumerable:true});selected[key]+=n};
 let valid=0,selectedVotes=0,selectedFound=false;
 for(const list of groups.values()){
  const total=list.reduce((n,r)=>n+r.votes,0);valid+=total;
  const ranked=[...list].sort((a,b)=>b.votes-a.votes);
  if(candidateMetric){
   if(candidateScope==='candidate'){
    const found=ranked.filter(r=>candidate&&(isList?partyName(r.party)===partyName(candidate.party):norm(r.name)===norm(candidate.name)&&partyName(r.party)===partyName(candidate.party)&&candidateCountyMatches(r)&&(!['council','legislative'].includes(office)||!candidate.district||Core.districtNumber(r.district)===Core.districtNumber(candidate.district))&&(!(office==='township')||!candidate.town||norm(r.town)===norm(candidate.town))));
    if(found.length===1){selectedVotes+=found[0].votes;selectedFound=true}
   }else if(ranked.length){selectedVotes+=ranked[0].votes;selectedFound=true}
  }else if(leading&&metric==='party'){
   if(ranked.length){const first=ranked[0],tie=ranked[1]?.votes===first.votes;add(tie?'并列':partyName(first.party),1)}
  }else for(const r of ranked.filter(r=>r.elected===true||r.elected==='true'))add(partyName(r.party),1);
 }
 // Whole-scope candidate share is weighted by the valid vote of the selected
 // geographic grain, not the mean of percentages in unequal-sized areas.
 if(candidateMetric&&candidateScope==='candidate'&&candidate&&!isList){
  // A named candidate may be absent from some areas or an entire election.
  // For regional candidates, use only the contest(s) where the candidate is
  // recorded, rather than unrelated districts' votes in the denominator.
  let candidateValid=0;
  for(const list of groups.values())if(list.some(r=>norm(r.name)===norm(candidate.name)&&partyName(r.party)===partyName(candidate.party)&&candidateCountyMatches(r)&&(!['council','legislative'].includes(office)||!candidate.district||Core.districtNumber(r.district)===Core.districtNumber(candidate.district))&&(office!=='township'||!candidate.town||norm(r.town)===norm(candidate.town))))candidateValid+=list.reduce((n,r)=>n+r.votes,0);
  valid=candidateValid;
 }
 if(candidateMetric){
  const v=selectedFound?(metric==='share'?percent(selectedVotes,valid):selectedVotes):null;
  return {year,label:displayYear,complete:Number.isFinite(v),reason:Number.isFinite(v)?'':'本届无匹配的指定候选人或政党',parties:{},participatingParties,values:{value:v},valid,areas:groups.size};
 }
 if(metric==='seats')return {year,label:displayYear,complete:true,reason:'',parties:selected,participatingParties,values:{value:participatingParties.includes(partyName(party))?(selected[partyName(party)]||0):null},valid,areas:groups.size};
 return {year,label:displayYear,complete:true,reason:'',parties:selected,participatingParties,values:{},valid,areas:groups.size};
}
// Compare original elected seats, not later replacements or party switches.
// Full legislative totals: https://www.ly.gov.tw/EngPages/List.aspx?nodeid=338
const {LEGISLATIVE_TOTALS,allLegislativeSeats}=Core;
function integerTicks(max){
 const target=Math.max(1,Math.ceil(max/4)),magnitude=10**Math.floor(Math.log10(target));
 const step=Math.max(1,([1,2,5,10].find(n=>n*magnitude>=target)||10)*magnitude);
 const end=Math.max(step,Math.ceil(max/step)*step);
 return Array.from({length:end/step+1},(_,i)=>i*step);
}
// Evenly spaced concentric semicircular rows; exactly one mark per seat.
// Positions are sorted left-to-right by polar angle so parties form wedges.
const parliamentPoints=Core.parliamentPoints,parliamentOrder=Core.parliamentOrder;
// Mark the boundary after the minimum majority of seats counted from left.
// Equal angular positions can occur on different concentric rows.
function majorityBoundary(points){
 const total=points.length;if(!total)return null;
 const seats=Math.floor(total/2)+1;
 const angle=seats===total?0:(points[seats-1].angle+points[seats].angle)/2;
 return {seats,angle};
}
// Validate votes independently of seats. Never net errors across districts,
// deduplicate away source conflicts, or use candidate sums as official totals.
function directContestVotes(contests,records,normalize=String){
 const fail={complete:false,valid:null},valid=v=>Number.isSafeInteger(v)&&v>=0;
 const ids=new Set(contests.map(c=>c.contest_id));
 if(!contests.length||ids.size!==contests.length||ids.has(undefined)||ids.has(null)||ids.has(''))return fail;
 const byContest=new Map(contests.map(c=>[c.contest_id,[]])),seen=new Set();
 for(const r of records){
  if(!byContest.has(r.contest_id)||!valid(r.votes)||Core.historicalParty(r.party_name,normalize)==='政党资料缺失')return fail;
  const name=normalize(String(r.candidate_name??'')).trim(),number=String(r.ballot_number??'').trim();
  const ballot=/^\d+$/.test(number)?String(Number(number)):number;
  const identity=JSON.stringify([r.contest_id,ballot?'number':'name',ballot||name]),id=r.candidacy_id;
  if(!name||seen.has(identity)||id&&seen.has('id:'+id))return fail;
  seen.add(identity);if(id)seen.add('id:'+id);byContest.get(r.contest_id).push(r);
 }
 let total=0;
 for(const c of contests){const rows=byContest.get(c.contest_id);if(!rows.length||!valid(c.valid_votes)||rows.reduce((n,r)=>n+r.votes,0)!==c.valid_votes)return fail;total+=c.valid_votes}
 return {complete:Number.isSafeInteger(total),valid:Number.isSafeInteger(total)?total:null};
}
// National list rows use the recorded ballot total, including independents in
// old-system calculation votes. The displayed party denominator excludes them.
function legislativePartyVotes(snapshot,model,normalize=String){
 const fail={complete:false,valid:null},valid=v=>Number.isSafeInteger(v)&&v>=0;
 const ids=electionIds(snapshot,'legislative'),contests=(snapshot.contests||[]).filter(c=>ids.has(c.election_id)&&Core.identity(c.electorate)==='party');
 if(contests.length!==1||!valid(contests[0].valid_votes))return fail;
 const rows=(snapshot.rows||[]).filter(r=>r.type==='legislative'&&r.electorate==='party'&&r.level==='national');
 const key=p=>Core.partyIdentity(Core.historicalParty(p,normalize)),source=new Map(),seen=new Set(),old=Number(snapshot.year)<2008;
 if(!rows.length||model?.old!==old)return fail;
 let total=0;
 for(const r of rows){const k=key(r.party||r.name);if(!valid(r.votes)||k==='政党资料缺失'||seen.has(k))return fail;seen.add(k);total+=r.votes;
  if(partyListTrendExcluded(k)){if(!old)return fail;continue}source.set(k,r.votes)}
 if(total!==contests[0].valid_votes||!source.size||!Array.isArray(model.parties)||model.parties.length!==source.size)return fail;
 const modelKeys=new Set();
 for(const p of model.parties){const k=key(p.party);if(modelKeys.has(k)||!source.has(k)||source.get(k)!==p.votes)return fail;modelKeys.add(k)}
 const sum=[...source.values()].reduce((n,v)=>n+v,0);
 return sum>0&&model.total===sum?{complete:true,valid:sum}:fail;
}
// National seats are independently verified; missing allocation must not become zero.
function legislativeBallotSeats(snapshot,ballot,listModel=null,normalize=String){
 const year=Number(snapshot.year),direct=year===1992?[119,3,3]:year===1995?[122,3,3]:[1998,2001,2004].includes(year)?[168,4,4]:[2008,2012,2016,2020,2024].includes(year)?[73,3,3]:null;
 const base={year,label:String(year),parties:{},values:{},total:null};
 const fail=reason=>({...base,complete:false,reason});
 if(!direct||!['regional','plains','mountain','party'].includes(ballot))return fail('该票种法定席次待核');
 const expected=ballot==='party'?Core.LEGISLATIVE_TOTALS[year]-direct.reduce((a,b)=>a+b,0):direct[['regional','plains','mountain'].indexOf(ballot)];
 const parties=Object.create(null),key=p=>Core.partyIdentity(Core.historicalParty(p,normalize));
 const add=(p,n)=>{const k=key(p);parties[k]=(parties[k]||0)+n};
 if(ballot==='party'){
  const rows=listModel?.parties||[];
  if(!listModel?.matchesOfficial||listModel.totalAssigned!==expected||!rows.length||rows.some(r=>!Number.isSafeInteger(r.seats)||r.seats<0||key(r.party)==='政党资料缺失')||new Set(rows.map(r=>key(r.party))).size!==rows.length||rows.reduce((n,r)=>n+r.seats,0)!==expected)return fail('不分区及侨选席次未通过官方核对');
  for(const r of rows)add(r.party,r.seats);
 }else{
  const ids=electionIds(snapshot,'legislative'),contests=(snapshot.contests||[]).filter(c=>ids.has(c.election_id)&&Core.identity(c.electorate)===ballot),byContest=new Map();
  if(!contests.length||new Set(contests.map(c=>c.contest_id)).size!==contests.length)return fail('选区名录缺失或重复');
  for(const c of contests)byContest.set(c.contest_id,[]);
  for(const r of snapshot.candidacies||[])if(byContest.has(r.contest_id))byContest.get(r.contest_id).push(r);
  const cover=Core.seatCoverage(contests.map(c=>Core.contestSeatBlock(c,byContest.get(c.contest_id))),{requireParty:true});
  if(!cover.complete||cover.expected!==expected)return fail('法定席次、当选记录或推荐政党尚未逐区对账');
  for(const rows of byContest.values())for(const r of rows){if(key(r.party_name)==='政党资料缺失'){if(r.elected_official)return fail('当选政党待核');continue}add(r.party_name,r.elected_official===true?1:0)}
 }
 return {...base,complete:true,reason:'',parties,total:expected};
}
// Reuse validated legislative trends across redraws; focused districts remain anchor-specific.
function createLegislativeTrendCache({normalize=String,buildList,maxScopes=64}={}){
 let cache=new WeakMap(),lists=new WeakMap();
 function list(s){if(!lists.has(s))lists.set(s,buildList(s.year,s));return lists.get(s)}
 function calculate(s,conf,anchor){
  const ballot=conf.electorate,national=!conf.county,selection={...conf,office:'legislative',normalize};
  const allSeats=ballot==='all'&&national,official=national&&['plains','mountain','party'].includes(ballot);
  let seats=[];
  if(national||ballot==='all'||ballot==='regional'){
   seats=allSeats?[allLegislativeSeats(s,list(s),normalize)]:official?
    [legislativeBallotSeats(s,ballot,ballot==='party'?list(s):null,normalize)]:
    historicalScopeRows(s,{...trendEffectiveSelection(selection),electorate:ballot==='all'?'regional':ballot,metric:'party'},anchor);
   if(allSeats||official)seats=seats.map(r=>({...r,dates:electionDates(s,'legislative','',normalize)}));
  }
  return{seats,votes:legislativeVoteShares(s,selection,anchor)};
 }
 function read(s,conf,anchor){
  if(conf.focus)return calculate(s,conf,anchor);
  let entries=cache.get(s);if(!entries){entries=new Map();cache.set(s,entries)}
  const key=JSON.stringify([conf.county||'',conf.electorate,conf.level]);
  if(entries.has(key)){const value=entries.get(key);entries.delete(key);entries.set(key,value);return value}
  const result=calculate(s,conf,anchor);entries.set(key,result);
  if(entries.size>maxScopes)entries.delete(entries.keys().next().value);
  return result;
 }
 return{read,clear(){cache=new WeakMap();lists=new WeakMap()}};
}
// Human-readable ballot labels in trend CSV; distinguish old calculation votes from independent party ballots.
function trendCsvBallotLabel(office,ballot,year,metric,county=''){
 if(office==='legislative'&&['all','party'].includes(ballot)){
  if(metric==='得票率')return year<2008?'旧制席次计算票':'不分区政党票';
  if(ballot==='all')return county?'区域民代':'全部民代类型';
  return year<2008?'不分区及侨选':'不分区民代';
 }
 if(office==='council'&&ballot==='all')return '全部议员';
 return ({regional:office==='council'?'区域议员':office==='legislative'?'区域民代':'候选人票',plains:'平地少数民族',mountain:'山地少数民族',indigenous:'少数民族（合设）',minority:'少数民族'})[ballot]||ballot;
}
const api={candidateTrendEntries,voteShareTrendGroups,localTrendOfficialSeats,TREND_PARTY_VOTE_THRESHOLD,partyTrendLabel,trendCsvBallotLabel,legislativeVoteEvidence,directContestVotes,legislativePartyVotes,legislativeBallotSeats,localVoteEvidence,localTrendCoverage,townshipElectionScopes,townshipAreaApplicable,trendCandidateRows,percentAxisMax,mergePresidentialIndependents,percentPanRange,percentZoomRange,percentZoomTicks,legislativeSeatTrendParties,partyListTrendKey,partyListTrendGroups,partyListTrendExcluded,PARTY_LIST_TREND_ORDER,createLegislativeTrendCache,summaryAlgorithmVersion:4,councilBallotStatus,councilSeatRow,aggregate,value,difference,modern,percent,partyTrendValue,candidateTrendTooltip,mapTrend,allLegislativeSeats,integerTicks,parliamentPoints,parliamentOrder,majorityBoundary,historicalCountyFamily,historicalCountyScopes,trendChartScopes,historicalScopeRows,partyParticipationValue,legislativeVoteShares,councilBallotRows,localPartyVoteShares,electionDates,trendEffectiveSelection,LEGISLATIVE_TOTALS};
if(typeof module!=='undefined'&&module.exports){module.exports=api;return}
root.HistoryTrends=api;
})(typeof window==='undefined'?{}:window);
