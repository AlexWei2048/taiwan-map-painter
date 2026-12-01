'use strict';
function profile(x){return Array.isArray(x)?x.slice(0,4):["registered_voters","ballots_cast","valid_votes","invalid_votes"].map(k=>x?.[k])}

function good(x){return Number.isSafeInteger(x)&&x>=0}

function group(items,key){const m=new Map();for(const x of items){const k=key(x);if(!m.has(k))m.set(k,[]);m.get(k).push(x)}return m}

function townName(x){return String(x||"").trim().replace(/臺/g,"台").replace(/烏[坵丘]/g,"乌丘").replace(/乌坵/g,"乌丘")}

function issue(r,status,fields,note){return {year:r.year,office:r.office,electorate:r.electorate,level:r.level,county:r.county,district:r.district,id:[r.year,r.office,r.electorate,r.level,r.county,r.district,fields].join("|"),name:"",status,fields,source:r.source,note}}

function collect(s,office,{turnout,norm=String,source="",explicitTownScope=()=>null,councilTown={}}={}){
 const year=Number(s.year),records=[],issues=[],names=x=>townName(norm(String(x??""))),record=(electorate,level,county,district,p,extra={})=>({year,office,electorate,level,county:names(county),district:names(district),profile:profile(p),source,...extra});
 const elections=new Map((s.elections||[]).map(e=>[e.election_id,e]));
 const contests=(s.contests||[]).filter(d=>office==="legislative"||!elections.get(d.election_id)?.office||elections.get(d.election_id)?.office===office);
 const rows=(s.rows||[]).filter(r=>office==="legislative"?!!r.electorate:r.type===office||r.office===office||office==="president"&&!r.type&&!r.office);
 const ballots=new Map();
 if(office==="legislative"){
  for(const el of new Set([...Object.keys(turnout?.ballots||{}),...Object.keys(s.geographicProfiles||{})])){
   const a=turnout?.ballots?.[el]||{},b=s.geographicProfiles?.[el]||{};
   const towns={};for(const c of new Set([...Object.keys(a.town||{}),...Object.keys(b.town||{})]))towns[c]={...a.town?.[c],...b.town?.[c]};
   ballots.set(el,{county:{...a.county,...b.county},town:towns});
   for(const [c,p] of Object.entries({...a.county,...b.county}))records.push(record(el,"county",c,"",p));
   for(const [c,ts] of Object.entries(towns))for(const [t,p] of Object.entries(ts))records.push(record(el,"town",c,t,p));
  }
  for(const d of contests.filter(d=>d.electorate==="regional")){
   const scope=explicitTownScope(d,norm);if(!scope?.size)continue;
   records.push(record("regional","district",d.county_name,d.district_name,d,{scope:[...scope].map(names).sort().join("、")}));
  }
 }else{
  for(const d of contests){
   const el=d.electorate||"regional";
   if(office==="council"){
    const scope=explicitTownScope(d,norm);
    if(scope?.size)records.push(record(el,"district",d.county_name,d.district_name,d,{scope:[...scope].map(names).sort().join("、")}));
    const a=councilTown?.[d.contest_id];
    // A district may comprise only part of a town. Never compare its fragment as a whole town.
    if(scope?.size&&Array.isArray(a?.town_profiles)){
     const pp=a.town_profiles;const by=group(pp,p=>names(p.town));
     for(const [t,ps] of by){if(!scope.has(t)&&![...scope].map(names).includes(t))issues.push(issue(record(el,"district",d.county_name,d.district_name,d),"conflict","geographic_scope_mismatch",`档案出现范围外乡镇 ${t}；依据当届完整乡镇选区范围`));if(ps.length>1)issues.push(issue(record(el,"district",d.county_name,d.district_name,d),"conflict","geographic_duplicate_profile",`同选区乡镇 ${t} 出现 ${ps.length} 份统计`));}
    }
   }else if(office==="township"){records.push(record(el,"town",d.county_name,d.district_name,d))}
   else records.push(record(el,"county",d.county_name,"",d));
  }
  if(office==="mayor"||office==="president"){
   for(const p of s.townProfiles||[]){if(p.office&&p.office!==office||p.type&&p.type!==office)continue;records.push(record(p.electorate||"regional","town",p.county,p.town,p))}
  }
 }
 const rg=group(rows.filter(r=>r.level==="town"&&r.county&&r.town),r=>[r.electorate||"regional",names(r.county),names(r.town)].join("|"));
 const cg=group(rows.filter(r=>r.level==="county"&&r.county),r=>[r.electorate||"regional",names(r.county)].join("|"));
 const townGroups=group(records.filter(r=>r.level==="town"),r=>[r.electorate,r.county].join("|"));
 for(const [k,rr] of townGroups){
  const [el,c]=k.split("|"),county=records.find(r=>r.level==="county"&&r.electorate===el&&r.county===c);
  if(!county||!county.profile.every(good)||!rr.every(r=>r.profile.every(good)))continue;
  const nameset=new Set(rr.map(r=>r.district));if(nameset.size!==rr.length)continue;
  // Candidate totals are an independent coverage guard, not proof of geographic correctness.
  const cr=cg.get(k)||[],trs=[...rg.entries()].filter(([key])=>key.startsWith(k+"|"));
  const candidateSum=a=>a.every(r=>good(r.votes))?a.reduce((n,r)=>n+r.votes,0):null;
  const townVotes=candidateSum(trs.flatMap(([,v])=>v)),countyVotes=candidateSum(cr);
  const cover=cr.length>0&&trs.length>0&&trs.every(([key])=>nameset.has(key.split("|")[2]))&&countyVotes===county.profile[2]&&townVotes===countyVotes&&rr.reduce((n,r)=>n+r.profile[2],0)===countyVotes;
  const sum=[0,1,2,3].map(i=>rr.reduce((n,r)=>n+r.profile[i],0));
  if(sum.some((v,i)=>v>county.profile[i])||cover&&sum.some((v,i)=>v!==county.profile[i]))issues.push(issue(county,"conflict","geographic_parent_child_totals",`乡镇四字段合计 ${JSON.stringify(sum)}；县级 ${JSON.stringify(county.profile)}；候选人有效票覆盖对账 ${cover?"通过":"未确认"}。不自动分摊差额。`));
 }
 for(const [k,a] of group(records,r=>[r.electorate,r.level,r.county,r.district].join("|")))if(a.length>1)issues.push(issue(a[0],"conflict","geographic_duplicate_profile",`同地理统计键重复 ${a.length} 次`));
 return {records,issues,townVotes:rg};
}

function seriesKey(r){
 // Preserve old county/city names and avoid comparing changed county jurisdictions.
 const c=r.county,era=/^(台中市|台南市|高雄市)$/.test(c)?(r.year<2010?"old":"merged"):"";
 const county=c==="台北县"||c==="新北市"?"新北":c==="桃园县"||c==="桃园市"?"桃园":c;
 // Only these documented whole-area rename pairs are normalized; no arbitrary suffix stripping.
 const t=({树林镇:"树林",树林市:"树林",树林区:"树林",汐止镇:"汐止",汐止市:"汐止",汐止区:"汐止",芦洲乡:"芦洲",芦洲市:"芦洲",芦洲区:"芦洲"})[r.district]||r.district;
 return [r.office,r.electorate,r.level,county,era,r.level==="district"?r.scope:r.level==="town"?t:""].join("|");
}

function temporal(records){
 const issues=[],flags=[];let triples=0;
 const groups=group(records.filter(r=>good(r.profile[0])&&(r.level!=="district"||r.scope)),seriesKey);
 for(const a of groups.values()){
  const by=group(a,r=>r.year),years=[...by.keys()].sort((a,b)=>a-b);
  for(let i=1;i<years.length-1;i++){
   const [p,y,n]=years.slice(i-1,i+2);if(y-p>5||n-y>5||[p,y,n].some(z=>by.get(z).length!==1))continue;
   const [x,b,z]=[p,y,n].map(yr=>by.get(yr)[0]),[u,v,w]=[x,b,z].map(r=>r.profile[0]);
   if(Math.min(u,v,w)<30||Math.max(u,w)/Math.min(u,w)>=1.5)continue;
   triples++;const expected=Math.exp((Math.log(u)*(n-y)+Math.log(w)*(y-p))/(n-p)),ratio=v/expected;
   if(ratio>1.45||ratio<1/1.45){flags.push({r:b,before:u,after:w});issues.push(issue(b,"unverified","geographic_electorate_temporal_anomaly",`同范围历届人数 ${p}年 ${u}；${y}年 ${v}；${n}年 ${w}；中间值/参考趋势 ${ratio.toFixed(3)}。须查当届范围、人口与原始票表，不据趋势改值。`))}
  }
 }
 for(const a of flags){const candidates=flags.filter(b=>b!==a&&a.r.year===b.r.year&&a.r.office===b.r.office&&a.r.electorate===b.r.electorate&&a.r.level===b.r.level&&a.r.county===b.r.county&&Math.abs(Math.log(a.r.profile[0]/Math.sqrt(b.before*b.after)))<.22&&Math.abs(Math.log(b.r.profile[0]/Math.sqrt(a.before*a.after)))<.22);if(candidates.length)issues.push(issue(a.r,"unverified","geographic_possible_row_swap",`疑似与 ${candidates.map(b=>b.r.district).join("、")} 错位；必须对照当届独立候选人明细。`))}
 return {issues,triples,series:groups.size};
}

function externalEvidence(records,report){
 const issues=[],matches=[];const lookup=(el,t)=>records.find(r=>r.year===2004&&r.office==="legislative"&&r.electorate===el&&r.level==="town"&&r.county==="台北市"&&r.district===t);
 for(const [dest,sourceWrong,old,proposed,plain] of report?.taipei?.records||[]){
  const r=lookup("mountain",dest),p=lookup("plains",dest);
  const src="reports/historical-electorate-source-reconciliation-20261201.json";
  if(r){const expected=proposed[2];if(r.profile[2]!==expected)issues.push(issue({...r,source:src},"conflict","geographic_external_vote_fingerprint",`政大逐候选人票数和得票率匹配至 ${dest} 的有效票为 ${expected}；现值 ${r.profile[2]}；原错位标签 ${sourceWrong}。完整投票统计与候选人明细须同步核验。`));else matches.push({year:2004,county:r.county,district:dest,electorate:"mountain",field:"valid_votes",status:"matches_external_vote_fingerprint",source:src})}
  if(p&&p.profile[2]!==plain[2])issues.push(issue({...p,source:src},"unverified","geographic_possible_source_row_permutation",`山地错位规律提示平地 ${dest} 可能对应 ${sourceWrong}；候选人原始明细尚待独立验证，不自动重排。`))
 }
 return {issues,matches};
}

function verifiedTemporal(records,evidence){
 const matches=[],key=r=>[r.year,r.office,r.electorate,r.level,r.county,r.district].join('|');
 for(const p of evidence?.verifiedTemporalProfiles||[]){
  if(!/^https:\/\/vote\.nccu\.edu\.tw\/cec\//.test(p.source||'')||!/^[a-f0-9]{64}$/.test(p.sha256||'')||!Array.isArray(p.profile)||p.profile.length!==4||!p.profile.every(good)||p.profile[0]<p.profile[1]||p.profile[1]!==p.profile[2]+p.profile[3])continue;
  const found=records.filter(r=>key(r)===key(p));
  if(found.length!==1||JSON.stringify(found[0].profile)!==JSON.stringify(p.profile)||p.level==='district'&&(!p.scope||p.scope!==found[0].scope))continue;
  matches.push({...p,status:'matches_external_profile',field:'registered_voters'});
 }
 return {matches,keys:new Set(matches.map(key))};
}
function summarize(results,evidence){const records=results.flatMap(r=>r.records),t=temporal(records),e=externalEvidence(records,evidence),v=verifiedTemporal(records,evidence),issues=[...results.flatMap(r=>r.issues),...t.issues.filter(r=>r.fields!=='geographic_electorate_temporal_anomaly'||!v.keys.has([r.year,r.office,r.electorate,r.level,r.county,r.district].join('|'))),...e.issues];return {issues,coverage:[],summary:{records:records.length,series:t.series,comparableTriples:t.triples,scannedScopes:[...group(records,r=>[r.office,r.year,r.county].join('|'))].map(([k,v])=>{const [office,year,county]=k.split('|');return {office,year:Number(year),county,records:v.length}}),counts:Object.fromEntries([...group(issues,r=>r.fields)].map(([k,v])=>[k,v.length])),externalMatches:[...e.matches,...v.matches],limitations:["历史选区以完整乡镇范围匹配而非号次；部分乡镇及改界不自动连接。","时间阈值仅初筛；当届具名原表四字段及地理键完全匹配后，转为原表确认的历届变化；数据或范围改变须重新核验。","县乡汇总一致不证明地理归属正确。","外部证据目前只涵盖已登记案例，不代表全站原件逐行核验。","只报告问题，不写入或推算任何选举结果。"]}}}
module.exports={collect,temporal,externalEvidence,summarize,seriesKey};
