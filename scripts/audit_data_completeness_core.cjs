'use strict';
const {auditSourceReview,policyRef}=require('./election_source_review.cjs');
function scan(s,year,kind,source,ctx={}){
 const issues=[],coverage=[],blank=v=>v==null||typeof v==="string"&&!v.trim(),num=v=>Number.isSafeInteger(v)&&v>=0,fields=["registered_voters","ballots_cast","valid_votes","invalid_votes"],sum=a=>a.reduce((x,y)=>x+y,0);
 const group=(a,f)=>{const m=new Map();for(const x of a){const k=f(x);if(!m.has(k))m.set(k,[]);m.get(k).push(x)}return m};
 const add=(c,status,f,note="")=>issues.push({year,office:kind,electorate:"",level:"",county:"",district:"",id:"",name:"",...c,status,fields:Array.isArray(f)?f.join(";"):f,source,note});
 const profile=(c,p,v)=>{const m=fields.filter(k=>!num(p?.[k]));if(m.length)add(c,"missing",m);if(num(p?.valid_votes)&&num(v)&&p.valid_votes!==v)add(c,"conflict","valid_votes",`统计 ${p.valid_votes}; 候选人合计 ${v}`);if(p&&fields.every(k=>num(p[k]))&&(p.ballots_cast!==p.valid_votes+p.invalid_votes||p.ballots_cast>p.registered_voters))add(c,"conflict","turnout_arithmetic")};
 const em=new Map(s.elections.map(e=>[e.election_id,e])),dm=new Map(s.contests.map(d=>[d.contest_id,d])),byD=group(s.candidacies,x=>x.contest_id),dids=new Set(),cids=new Set();
 for(const d of s.contests){const e=em.get(d.election_id),office=e?.office||kind,el=d.electorate||e?.electorate||"regional",c={office,electorate:el,level:"contest",county:d.county_name,district:d.district_name,id:d.contest_id},cs=byD.get(d.contest_id)||[],party=kind==="legislative"&&el==="party";
 if(dids.has(d.contest_id))add(c,"conflict","duplicate_contest_id");dids.add(d.contest_id);if(!e)add(c,"conflict","orphan_election");if(!cs.length)add(c,"missing","candidate_records");
 if(!party&&!num(d.seats))add(c,"missing","seats");if(office==="council"&&!num(d.reserved_seats)){const g=d.reserved_seats_group;const valid=g&&num(g.reserved)&&g.reserved>0&&g.source&&Array.isArray(g.contestIds)&&g.contestIds.includes(d.contest_id)&&g.contestIds.length>1;if(!valid)add(c,"unverified","reserved_seats","须区分未知与不适用");else if(g.verification_status==="pending_original_notice"&&d.contest_id===g.contestIds[0])add({...c,level:"shared_group",id:g.id,district:g.districts.join("、")},"unverified","reserved_seats",g.verification_note);}if(office==="council"&&el==="regional"&&!d.scope_names?.length&&!s.councilDistrictGeometry?.[d.contest_id]){
  const ev=d.scope_evidence,names=d.printed_villages;
  const written=year===1994&&c.county==='新竹市'&&ev?.kind==='verified-historical-legal-text'&&ev.source&&ev.printed_page===895&&ev.scope_treatment==='part_of_administrative_district'&&Array.isArray(names)&&names.length===ev.unit_count&&new Set(names).size===names.length&&names.every(n=>n.endsWith('里'));
  if(written)add(c,"unverified","historical_boundary","市志第895页表5-6列明"+ev.unit_count+"里，尚缺同届里界。");
  else add(c,"missing","district_scope");
 }
 if(!party&&num(d.seats)&&cs.length&&cs.every(x=>typeof x.elected_official==="boolean")&&cs.filter(x=>x.elected_official).length!==d.seats)add(c,"conflict","elected_count_vs_seats",`当选 ${cs.filter(x=>x.elected_official).length}; 名额 ${d.seats}`);
 const v=cs.length&&cs.every(x=>num(x.votes))?sum(cs.map(x=>x.votes)):null;
 if(kind!=="legislative")profile(c,d,v);else if(num(d.valid_votes)&&num(v)&&v!==d.valid_votes)add(c,"conflict","valid_votes",`统计 ${d.valid_votes}; 候选人合计 ${v}`);
 const ns=new Set();for(const x of cs){const cc={...c,level:party?"party":"candidate",id:x.candidacy_id,name:x.candidate_name};if(cids.has(x.candidacy_id))add(cc,"conflict","duplicate_candidate_id");cids.add(x.candidacy_id);
 const f=[];if(blank(x.candidate_name))f.push("name");if(blank(x.party_name)||/缺失|未知|待核/.test(String(x.party_name).trim()))f.push("party");if(!num(x.votes))f.push("votes");if(!party){if(blank(x.ballot_number))f.push("ballot_number");if(!["男","女"].includes(x.gender))f.push("gender");if(typeof x.incumbent_at_election!=="boolean")f.push("incumbent_at_election");if(typeof x.elected_official!=="boolean")f.push("elected");if(kind==="president"){if(blank(x.deputy_name))f.push("deputy_name");if(!["男","女"].includes(x.deputy_gender))f.push("deputy_gender")}}if(year===2002&&x.candidacy_id==="2002-council:云林县:regional:第6选举区:1"&&f.length===1&&f[0]==="name"&&x.votes===0&&x.elected_official===false)add(cc,"not_applicable","name","中选会2014年10月2日答复（院台专字第1030057555号）：候选人登记已撤销，原号次保留；姓名留空非缺漏。https://query.ey.gov.tw/legisweb/html/8_6_22_31.htm");else if(f.length)add(cc,"missing",f);
 if(!party&&!blank(x.ballot_number)){const n=String(Number(x.ballot_number));if(ns.has(n))add(cc,"conflict","duplicate_ballot_number");ns.add(n)}}
 }
 for(const x of s.candidacies)if(!dm.has(x.contest_id))add({level:"candidate",id:x.candidacy_id,name:x.candidate_name},"conflict","orphan_contest");
 for(const [k,ds] of group(s.contests,d=>[em.get(d.election_id)?.office||kind,d.electorate||"regional"].join("|"))){const [office,electorate]=k.split("|");coverage.push({year,office,electorate,contests:ds.length,candidateRecords:sum(ds.map(d=>(byD.get(d.contest_id)||[]).length)),counties:new Set(ds.map(d=>d.county_name)).size,source})}
 const norm=ctx.norm||String,rows=s.rows||[];
 if(kind!=="legislative"){
 const towns=rows.filter(r=>r.level==="town"&&(r.type==="mayor"||kind==="president")),key=r=>[r.type||r.office||kind,norm(r.county),norm(r.town)].join("|"),pm=new Map((s.townProfiles||[]).map(p=>[key(p),p]));
 for(const [k,rs] of group(towns,key)){const [office,county,district]=k.split("|");profile({office,electorate:"regional",level:"town",county,district,id:k},pm.get(k),sum(rs.map(r=>r.votes)))}
 if(year===2018&&kind==='local'){
  const local=towns.filter(r=>r.type==='mayor'&&norm(r.county)==='台北市'), city=rows.filter(r=>r.type==='mayor'&&r.level==='county'&&norm(r.county)==='台北市');
  const byWard=group(local,r=>norm(r.town)), expected=city.map(r=>String(r.number));
  const verified=local.length===60&&byWard.size===12&&city.length===5&&local.every(r=>r.tally_basis==='certified_recount')&&[...byWard.values()].every(rs=>rs.length===5&&new Set(rs.map(r=>String(r.number))).size===5&&expected.every(n=>rs.some(r=>String(r.number)===n)))&&city.every(r=>sum(local.filter(t=>String(t.number)===String(r.number)).map(t=>t.votes))===r.votes);
  if(!verified)add({office:'mayor',county:'台北市',level:'county'},'partial','recount_town_candidate_votes','全市重计结果与12区逐候选人明细尚未完整对账');
 }
 } else {
 for(const el of ["regional","plains","mountain",...(year>=2008?["party"]:[])]){
 const rr=rows.filter(r=>r.electorate===el),geo={};
 for(const level of ["national","county","district","town"]){for(const [k,a] of group(rr.filter(r=>r.level===level),r=>level==="national"?"||":level==="county"?`${r.county}||`:level==="district"?`${r.county}|${r.district}|`:`${r.county}||${r.town}`)){const [county,district,town]=k.split("|"),v=sum(a.map(r=>r.votes));geo[level]=(geo[level]||0)+1;if(county.includes("全部地区")||county.includes("台闽地区")||level==="district"&&el!=="regional")continue;
 const c={office:"legislative",electorate:el,level,county,district:town||district,id:k};let p=null,g=s.geographicProfiles?.[el];let a4=level==="county"?g?.county?.[county]:level==="town"?g?.town?.[county]?.[town]:level==="national"?g?.national:level==="district"?g?.district?.[county]?.[district]:null;if(level==="national"&&year===1992&&["plains","mountain"].includes(el)){const contest=s.contests.find(d=>d.electorate===el);if(contest&&fields.every(k=>Number.isInteger(contest[k])))a4=fields.map(k=>contest[k]);}if(a4)p=Object.fromEntries(fields.map((k,i)=>[k,a4[i]]));
 if(!p&&ctx.turnout){const b=ctx.turnout.enrich({validVotes:v},{year,electorate:el,scope:level==="national"?"all":level,county,area:town,districtNumber:ctx.districtNumber(district),contests:s.contests.filter(d=>d.electorate===el&&d.county_name===county).length});p={registered_voters:b.registeredVoters,ballots_cast:b.ballotsCast,valid_votes:v,invalid_votes:b.invalidVotes}}
 profile(c,p,v);
 }}coverage.push({year,office:kind,electorate:el,geographyGroups:geo,source})}
 if(year===1992){
  const coverage=s.regionalTownCoverage;
  if(!coverage)add({electorate:"regional",level:"year"},"missing","regional_town_returns","区域民代乡镇明细待查");
  else for(const county of coverage.withoutTownReturns)add({electorate:"regional",level:"county",county},"partial","regional_town_returns","政大有县级结果，乡镇票表未公开");
 }
 if(year<2008)add({electorate:"party",level:"year"},"not_applicable","independent_party_turnout","旧制没有独立政党票");
 if(ctx.party){
  const p=ctx.party.build(year,s);
  if(!p.matchesOfficial)add({electorate:"party",level:"national"},"conflict","party_seats");
  let total=0,known=0,overseasTotal=0,overseasKnown=0,withdrawn=0;
  const nominationKeys=new Set();
  for(const q of p.parties){
   for(const n of q.winners||[]){
    const base={office:"legislative",electorate:"party_list_nominee",level:"nominee",district:q.party,id:[year,q.party,"list",n.rank??n.originalRank??n.name].join(":"),name:n.name};
    if(n.disqualified){withdrawn++;continue}
    const key=[q.party,"list",n.name].join("|");
    if(nominationKeys.has(key)){add(base,"conflict","duplicate_nominee");continue}
    nominationKeys.add(key);total++;
    if(["男","女"].includes(n.gender))known++;else add(base,"missing","gender","不分区提名名单尚无逐人性别记录，不从名字或妇保规则推断");
    if(n.rank==null)add({...base,electorate:"party"},"unverified","nomination_rank");
    if(typeof n.incumbent!=="boolean")add(base,"missing","incumbent_at_election","不分区提名候选人当届现任身份待核");
    if(typeof n.elected!=="boolean")add(base,"missing","elected","不分区提名候选人当选标记待核");
   }
   const overseas=new Map();
   for(const n of [...(q.overseasNominees||[]),...(q.overseasWinners||[])]){
    const name=typeof n==="string"?n:n?.name;if(!name)continue;
    if(!overseas.has(name)||typeof n==="object")overseas.set(name,n);
   }
   for(const [name,n] of overseas){
    overseasTotal++;
    const base={office:"legislative",electorate:"overseas_nominee",level:"nominee",district:q.party,id:[year,q.party,"overseas",name].join(":"),name};
    if(["男","女"].includes(q.overseasGender?.[name]||n?.gender))overseasKnown++;else add(base,"missing","gender","侨选提名名单尚无逐人性别记录，不从姓名推断");
    if(typeof q.overseasIncumbent?.[name]!=="boolean")add(base,"missing","incumbent_at_election","侨选提名候选人当届现任身份待核");
    if(!Array.isArray(q.overseasWinners))add(base,"missing","elected","侨选当选名单待核");
   }
  }
  coverage.push({year,office:"legislative",electorate:"party_list_nominee",candidateRecords:total,knownGender:known,withdrawn,source:"history-legislative-party.js"});
  if(year<2008)coverage.push({year,office:"legislative",electorate:"overseas_nominee",candidateRecords:overseasTotal,knownGender:overseasKnown,source:"history-legislative-party.js"});
  const expected=ctx.party.nominationCount(year);
  if(Number.isInteger(expected)&&![total+overseasTotal,total+overseasTotal+withdrawn].includes(expected))add({electorate:"party",level:"national"},"conflict","nominee_roster_coverage",`提名资料总数 ${expected}；当前政党模型内有效名单 ${total+overseasTotal}；另有撤销登记 ${withdrawn}`);
 }
 }
 return {issues,coverage};
}
// Archive-only town breakdowns are an extension of primary contest returns.
// Report absent rows separately, never treat missing breakdowns as zero votes.
function scanCouncilTownCoverage(s,byContest,source){
 const issues=[],coverage=[],ids=new Set(s.elections.filter(e=>e.office==='council').map(e=>e.election_id));
 const contests=s.contests.filter(c=>ids.has(c.election_id)&&String(c.election_date||s.year).slice(0,4)===String(s.year));
 const {explicitTownScope,canonicalTown}=require('../history-coverage.js');
 const norm=v=>String(v??'').trim().replaceAll('臺','台').replaceAll('鄉','乡').replaceAll('鎮','镇').replaceAll('區','区');
 for(const d of contests){
  const a=byContest[d.contest_id],expected=explicitTownScope(d,norm),actual=new Set((a?.rows||[]).map(r=>canonicalTown(norm(r.town))));
  const missing=expected?[...expected].filter(t=>!actual.has(t)):[];
  if(a?.rows?.length&&missing.length)issues.push({year:s.year,office:'council',electorate:d.electorate,level:'contest',county:d.county_name,district:d.district_name,id:d.contest_id,status:'missing',fields:'council_town_returns',source,note:'已知选区范围缺少乡镇明细：'+missing.join('、')});
  else if(!a?.rows?.length)issues.push({
  year:s.year,office:'council',electorate:d.electorate,level:'contest',county:d.county_name,district:d.district_name,id:d.contest_id,name:'',status:'missing',fields:'council_town_returns',source,note:'选区级候选人结果已收录；缺少可核实的乡镇拆分明细（扩展数据，不等于整组选举缺档）'
 });}
 coverage.push({year:s.year,office:'council',electorate:'town_breakdown',contests:contests.length-issues.length,candidateRecords:Object.values(byContest).reduce((n,a)=>n+a.rows.length,0),source,geographyGroups:{expectedContests:contests.length,missingContests:issues.length}});
 return {issues,coverage};
}
function townProfileEvidence(d,archive,town,rows){
 const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'],good=n=>Number.isSafeInteger(n)&&n>=0;
 const pp=(archive.town_profiles||[]).filter(p=>p.town===town),p=pp[0],known={},basis={};
 let conflict=pp.length>1;
 const selected=rows.filter(r=>r.town===town),votes=selected.reduce((n,r)=>n+r.votes,0);
 if(selected.length&&selected.every(r=>good(r.votes))&&good(votes)){known.valid_votes=votes;basis.valid_votes='candidate_return_sum';}else conflict=true;
 const sameTown=archive.geographic_method==='single_town_scope_identity_from_existing_returns'&&d.scope_names?.length===1&&d.scope_names[0]===town&&rows.every(r=>r.town===town)&&good(d.valid_votes)&&d.valid_votes===known.valid_votes;
 const add=(f,v,source)=>{if(!good(v))return;if(f in known&&known[f]!==v){conflict=true;return}known[f]=v;basis[f]=source;};
 if(sameTown)for(const f of fields)add(f,d[f],'same_town_district_return');
 for(const f of fields)add(f,p?.[f],'town_profile');
 const k=known;
 if(good(k.ballots_cast)&&good(k.registered_voters)&&k.ballots_cast>k.registered_voters)conflict=true;
 if(good(k.valid_votes)&&good(k.registered_voters)&&k.valid_votes>k.registered_voters)conflict=true;
 if(good(k.valid_votes)&&good(k.ballots_cast)&&k.valid_votes>k.ballots_cast)conflict=true;
 if(good(k.invalid_votes)&&good(k.ballots_cast)&&k.invalid_votes>k.ballots_cast)conflict=true;
 if(good(k.ballots_cast)&&good(k.valid_votes)&&good(k.invalid_votes)&&k.ballots_cast!==k.valid_votes+k.invalid_votes)conflict=true;
 return {known,basis,missing:fields.filter(f=>!(f in known)),conflict,fullProfile:!!p&&fields.every(f=>good(p[f]))&&!conflict};
}
function scanCouncilTownProfiles(s,byContest,source){
 const issues=[],coverage=[],ids=new Set(s.elections.filter(e=>e.office==='council').map(e=>e.election_id));
 const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
 const good=n=>Number.isSafeInteger(n)&&n>=0;
 let expected=0,complete=0,completeContests=0,partial=0;
 const knownTownFieldCounts=Object.fromEntries(fields.map(f=>[f,0]));
 for(const d of s.contests.filter(c=>ids.has(c.election_id)&&String(c.election_date||s.year).slice(0,4)===String(s.year))){
  const archive=byContest[d.contest_id];if(!archive?.rows?.length)continue;
  const totals=new Map();for(const r of archive.rows)totals.set(r.town,(totals.get(r.town)||0)+r.votes);
  let ok=true;
  for(const [town,votes] of totals){
   expected++;const {known,basis,missing,conflict,fullProfile}=townProfileEvidence(d,archive,town,archive.rows);
   if(!conflict)for(const f of Object.keys(known))knownTownFieldCounts[f]++;
   if(fullProfile){complete++;continue}
   if(!conflict&&Object.keys(known).length)partial++;
   ok=false;issues.push({year:s.year,office:'council',electorate:d.electorate,level:'town',county:d.county_name,district:d.district_name,id:d.contest_id,name:town,status:conflict?'conflict':Object.keys(known).length?'partial':'missing',fields:conflict?'council_town_statistics_reconciliation':'council_town_statistics',source,note:conflict?'乡镇投票统计重复或票数不一致':'已有可对账字段：'+Object.keys(known).map(f=>f+'='+known[f]+' ('+basis[f]+')').join('、')+'；待补字段：'+(missing.join('、')||'无')+'；仍需完整原始统计表核验'});
  }
  const pp=archive.town_profiles||[];
  if(pp.some(p=>!totals.has(p.town))){ok=false;issues.push({year:s.year,office:'council',electorate:d.electorate,level:'contest',county:d.county_name,district:d.district_name,id:d.contest_id,status:'conflict',fields:'council_town_statistics_reconciliation',source,note:'存在未匹配候选人票表的乡镇投票统计'});}
  if(ok&&fields.every(k=>good(d[k]))&&fields.some(k=>pp.reduce((n,p)=>n+p[k],0)!==d[k])){ok=false;issues.push({year:s.year,office:'council',electorate:d.electorate,level:'contest',county:d.county_name,district:d.district_name,id:d.contest_id,status:'conflict',fields:'council_town_statistics_reconciliation',source,note:'乡镇四字段合计与选区统计不符'});}
  if(ok)completeContests++;
 }
 coverage.push({year:s.year,office:'council',electorate:'town_statistics',contests:completeContests,source,geographyGroups:{expectedTownProfiles:expected,completeTownProfiles:complete,incompleteTownProfiles:expected-complete,partialTownProfiles:partial,knownTownFieldCounts}});
 return {issues,coverage};
}
function scan1994TownshipQueue(archive,queue){
 const count=archive.counties.reduce((n,c)=>n+c.districts.length,0);
 const key=(county,town)=>county+'|'+town;
 const existing=new Set(archive.counties.flatMap(c=>c.districts.map(d=>key(c.county,d.town))));
 const keys=queue.tasks.map(t=>key(t.county,t.town));
 if(existing.size!==count||count!==queue.with_candidate_returns||queue.expected!==count+keys.length||queue.missing_complete_candidate_returns!==keys.length||new Set(keys).size!==keys.length||keys.some(k=>existing.has(k)))throw Error('1994乡镇逐区待补清单与原始档案不一致，请先更新参照名录');
 return {issues:queue.tasks.map(t=>({year:1994,office:'township',electorate:'regional',level:'town',county:t.county,district:t.town,id:key(t.county,t.town),name:'',status:'partial',fields:'candidate_results',source:'reports/1994-township-backfill-queue.json',note:'参照名录待当届公告核定；已有证据：'+t.known.join('、')+'；待补完整票表，不能视为整个选区毫无资料。'})),coverage:[{year:1994,office:'township',electorate:'provisional_roster',contests:count,source:'reports/1994-township-backfill-queue.json',geographyGroups:{provisionalExpectedContests:queue.expected,missingCompleteReturns:keys.length}}]};
}
function scanRoster(s,source){
 const issues=[],coverage=[],add=(c,status,fields,note="")=>issues.push({year:2026,office:"local",electorate:"",level:"",county:"",district:"",id:"",name:"",...c,status,fields,source,note}),ids=new Set(),ds=new Map(s.districts.map(d=>[d.id,d])),byD=new Map();
 for(const x of s.candidates){const c={office:x.type,level:"candidate",county:x.county,district:x.district,id:x.id,name:x.name};if(ids.has(x.id))add(c,"conflict","duplicate_candidate_id");ids.add(x.id);if(!ds.has(x.districtId))add(c,"conflict","orphan_contest");const a=byD.get(x.districtId)||[];a.push(x);byD.set(x.districtId,a);const f=["name","number","party"].filter(k=>x[k]==null||x[k]==="");if(!["男","女"].includes(x.gender))f.push("gender");if(f.length)add(c,"missing",f.join(";"));if(!x.officialFinalRoster?.sourceUrl)add(c,"unverified","official_roster_evidence");if(x.numberVerification!=="official")add(c,"unverified","official_ballot_evidence")}
 for(const d of s.districts){const c={office:d.type,level:"contest",county:d.county,district:d.name,id:d.id},a=byD.get(d.id)||[];if(a.length!==d.candidateIds.length||a.some(x=>!d.candidateIds.includes(x.id)))add(c,"conflict","candidate_links");if(new Set(a.map(x=>x.number)).size!==a.length)add(c,"conflict","duplicate_ballot_number");if(!d.mapRegionId)add(c,"missing","map_region_id");if(d.womenReserved==null)add(c,"unverified","reserved_seats")}
 for(const [office,n] of Object.entries({mayor:[22,81],council:[221,1493],township:[204,475]})){const d=s.districts.filter(x=>x.type===office).length,c=s.candidates.filter(x=>x.type===office).length;coverage.push({year:2026,office,contests:d,candidateRecords:c,source});if(d!==n[0]||c!==n[1])add({office,level:"year"},"conflict","roster_totals",`expected ${n}; actual ${d},${c}`)}
 return {issues,coverage};
}
function extra(archive,kinmen,availability,queue){
 const issues=[],add=(year,office,county,district,status,fields,source,note="",level="county")=>issues.push({year,office,electorate:"",level,county,district,id:"",name:"",status,fields,source,note});
 const full=new Set(["臺北縣","高雄縣","新竹縣","連江縣","宜蘭縣"]);
 if(!queue)for(const county of ["臺北縣","宜蘭縣","桃園縣","新竹縣","苗栗縣","臺中縣","彰化縣","南投縣","雲林縣","嘉義縣","臺南縣","高雄縣","屏東縣","臺東縣","花蓮縣","澎湖縣","金門縣","連江縣"])if(!full.has(county))add(1994,"township",county,"","partial","candidate_results","sources/history-1994-township.json",`${archive.counties.filter(c=>c.county===county).reduce((a,c)=>a+c.contest_count,0)}区已有结果；待查当届完整行政区名录`);
 add(1994,"council","金門縣","","partial",["candidate_results","turnout",...(Number.isInteger(kinmen.reserved_seats)?[]:["reserved_seats"])].join(";"),"sources/history-1994-kinmen-partial.json",`${kinmen.candidate_count}参选；${kinmen.elected_count}当选；其他候选人部分资料${kinmen.other_candidates.length}人`);
 add(1992,"legislative","连江县","","unverified","regional_town_candidate_transposition","assets/history-legislative-1992-local.json","原报塘岐、后沃两名候选人票数对调为唯一单组对账修复，待原始票表复核","county");
 add(1992,"legislative","","","partial","local_turnout_residual","assets/history-legislative-1992-local.json","山地地方与全区有效票已一致，选举人数差27、投票人数及无效票差15；平地统计差额仍待定位","national");
 for(const y of [1996,2000])add(y,"president","台南市","中区、西区","unverified","historical_boundary","history-presidential.js","采用合并后轮廓","town");
 add(1992,"legislative","","","unverified","historical_boundary","history-legislative.js","金门和连江有当届范围依据，27区所用几何仍为近似轮廓","map");
 if(availability.status!=="published")add(2026,"local","","",availability.status==="awaiting_results"?"not_yet_available":"unscanned","official_results","assets/history-2026-availability.json","选举结果未发布或须另行扫描","year");
 const precise=queue?scan1994TownshipQueue(archive,queue):{issues:[],coverage:[]};
 return {issues:[...issues,...precise.issues],coverage:precise.coverage};
}
// Export evidence findings separately from actual missing fields. The all-area
// checks already include county checks, so do not emit them a second time.
function scanVerification(result,year,office,source){
 const issues=[],all=result.all||{};
 for(const v of all.verificationChecks||[]){
  if(v.sourceReview){const r=auditSourceReview(v.sourceReview,v.actual);if(r.status!=='verified')issues.push({year,office,electorate:v.electorate||'',level:'evidence',county:v.county||'',district:'',id:v.kind,name:v.label,status:r.status,fields:'external_evidence',source:v.source||source,note:'新版来源裁定 '+JSON.stringify(r)+'；站内 '+JSON.stringify(v.actual??null)});continue;}
  if(!v.passed)issues.push({year,office,electorate:v.electorate||'',level:'evidence',county:v.county||'',district:'',id:v.kind,name:v.label,status:v.actual==null?'unverified':'conflict',fields:'external_evidence',source:v.source||source,note:'外部依据 '+JSON.stringify(v.expected)+'；站内 '+JSON.stringify(v.actual??null)+'；'+(v.note||'')});
 }
 for(const b of [all,...(result.counties||[])]){
  if(b.sourceConflictDeclared)issues.push({year,office,level:'evidence',county:b.county,id:'declared-source-conflict',status:'conflict',fields:'source_conflict',source:b.sourceReference||source,note:b.sourceConflictNote});
  if(b.rosterDifferences)for(const [k,a] of Object.entries(b.rosterDifferences))if(a?.length)issues.push({year,office,level:'evidence',county:b.county,id:k,status:b.rosterVerified===false&&b.verificationStatus==='conflict'?'conflict':'unverified',fields:'roster_identity_difference',source:b.sourceReference||source,note:k+'：'+a.join('、')});
 }
 return {issues,coverage:[]};
}
// Classification is a separate axis from the legacy conflict status. Mixed or
// unclassified source discrepancies remain core-review blockers until narrowed.
function classifyConflict(x){
 if(x.status!=='conflict')return '';
 const fields=String(x.fields||'').split(';');
 const supplementary=new Set(['gender','incumbent_at_election','minority_incumbent','deputy_gender','turnout_arithmetic','registered_voters','ballots_cast','invalid_votes','turnout','town_turnout','council_town_statistics_reconciliation','historical_boundary','geographic_duplicate_profile','geographic_scope_mismatch']);
 if(fields.length&&fields.every(f=>supplementary.has(f)))return 'ancillary';
 if(x.fields==='source_conflict'){
  // Reviewed source-specific cases; never classify from a generic note substring alone.
  if(x.year===1990&&x.office==='council'&&x.county==='南投县'&&x.note.startsWith('1990当选性别汇总'))return 'ancillary';
  if(x.year===1990&&x.office==='township'&&x.county==='南投县'&&x.district==='鹿谷乡'&&x.note.startsWith('鹿谷原表10949实投'))return 'ancillary';
  if(x.year===1991&&x.office==='national-assembly'&&x.county==='云林县'&&x.note.startsWith('云林当选公告与登记公报性别异文'))return 'ancillary';
  if(x.year===1994&&x.office==='provincial-council'&&['原台中市','原台南县','原台南市','嘉义市','屏东县'].includes(x.county)&&/未裁定的原始非现任标记冲突 [1-9]/.test(x.note)&&!x.note.includes('未裁定：'))return 'ancillary';
  if(x.year===1996&&x.office==='national-assembly'&&x.level==='county'&&!['原台南县','原台南市','新北市／台北县','新竹市','彰化县'].includes(x.county)&&/现任数镜像/.test(x.note))return 'ancillary';
  if(x.year===1998&&x.office==='council'&&x.county==='新竹县'&&x.note.includes('仅宝山乡选举人数留空'))return 'ancillary';
 }
 return 'core';
}
function render(reports,revision){
 const issues=reports.flatMap(r=>r.issues),coverage=reports.flatMap(r=>r.coverage),errors=reports.flatMap(r=>r.errors||[]);
 issues.sort((a,b)=>a.year-b.year||[a.office,a.electorate,a.level,a.county,a.district,a.id,a.status,a.fields].join("|").localeCompare([b.office,b.electorate,b.level,b.county,b.district,b.id,b.status,b.fields].join("|")));
 const counts={},fieldCounts={};for(const x of issues){counts[x.status]=(counts[x.status]||0)+1;if(["missing","partial","unverified","conflict"].includes(x.status))for(const f of x.fields.split(";"))fieldCounts[f]=(fieldCounts[f]||0)+1}
 const conflictBreakdown={core:0,ancillary:0};
 for(const x of issues){x.conflictScope=classifyConflict(x);if(x.conflictScope)conflictBreakdown[x.conflictScope]++;}
 const columns=["year","office","electorate","level","county","district","id","name","status","fields","source","note","conflictScope"],rows=issues.map(x=>columns.map(k=>x[k]??""));
 const j={schemaVersion:1,revision,sourceVerification:policyRef(),counts,conflictBreakdown,fieldCounts,coverage,errors,columns,issues:rows,geographicCorrespondence:reports.find(r=>r.summary?.comparableTriples!==undefined)?.summary||null,limitations:["选举人男女分项不属于产品必需数据；仅审计候选人（含副职、不分区、侨选）的逐人性别，后台已核实选举人性别资料保留但不计缺口。","扫描现有记录，不等于外部原始名册全量核对。","地图边界仅列已知问题及范围缺项，未运行所有浏览器地图。","2026已发布的暂定计票结果照常检查；未发布的正式确认及旧制独立政党票不计为缺失。","候选记录按选区计数，重复参选组合不等于独立自然人数。","未重新查阅所有官方原件；未扫描错误独立记录。","议员乡镇候选人得票及乡镇投票统计分开扫描，均不等同选区级候选人票表缺档；金门部分票表仍另列。","1994乡镇市区长逐乡镇待补清单详见 reports/1994-township-backfill-queue.json；319区为相邻届次参照名录，仍待当届公告核定。"]};
 const q=x=>'"'+String(x??"").replaceAll('"','""')+'"';
 const csv="\ufeff"+columns.map(q).join(",")+"\n"+rows.map(a=>a.map(q).join(",")).join("\n")+"\n";
 const md=["# 数据完整性审计","",`数据基准：\`${revision}\`。行数为任务记录数，非缺失候选人总数。`,"","## 状态","",...Object.entries(counts).map(([k,v])=>`- ${k}: ${v}`),"","## 未裁定数据冲突","","- 数据冲突："+(conflictBreakdown.core+conflictBreakdown.ancillary),"","原始异文留档，已裁定项不应继续作为活跃冲突。三源无固定排序；一致默认采信，部分缺失或冲突按证据裁定，均无记录主动外查，证据不足保留待核。","","## 字段","",...Object.entries(fieldCounts).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`- ${k}: ${v}`),"","## 年度覆盖","","| 年份 | 类别 | 票种 | 选区 | 候选记录 | 地理统计组 |","|---|---|---|---:|---:|---|",...coverage.map(c=>`| ${c.year} | ${c.office} | ${c.electorate||"—"} | ${c.contests??"—"} | ${c.candidateRecords??"—"} | ${JSON.stringify(c.geographyGroups||{})} |`),"","## 扫描错误",...errors.map(e=>`- ${e}`),...(errors.length?[]:["无。"]),"","## 限制",...j.limitations.map(s=>"- "+s),"","## 复现","`python scripts/audit_data_completeness.py`（需 Node.js；不修改原始数据）。",""].join("\n");
 return {json:JSON.stringify(j)+"\n",csv,md};
}
module.exports={classifyConflict,townProfileEvidence,scan,scanRoster,scanCouncilTownCoverage,scanCouncilTownProfiles,scan1994TownshipQueue,extra,scanVerification,render};
