'use strict';
/* 1994 provincial council: validated data adapter; not registered in public UI yet. */
(function(root){
const api=(function createAPI(root){
 const OFFICE='provincial-council', YEARS=Object.freeze([1994]), URL='assets/history-provincial-council-1994.json?v=20261205-schema2';
 const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'], safe=n=>Number.isSafeInteger(n)&&n>=0, sum=(a,f)=>a.reduce((n,x)=>n+f(x),0), key=(c,t)=>JSON.stringify([c,t]);
 function validate(d){
  const e=[], fail=s=>e.push(s);
  if(!d||d.schemaVersion!==2||d.office!==OFFICE||d.year!==1994)return ['省议员资料版本、类别或年份错误'];
  const {elections,contests,candidacies,rows,townProfiles}=d;
  if(![elections,contests,candidacies,rows,townProfiles].every(Array.isArray))return ['缺少必要数据表'];
  const expected={regional:[21,166,75],plains:[2,5,2],mountain:[1,5,2]};
  const em=new Map(elections.map(x=>[x.election_id,x])),cm=new Map(contests.map(x=>[x.contest_id,x])),am=new Map(candidacies.map(x=>[x.candidacy_id,x]));
  if(em.size!==3||elections.length!==3||elections.some(x=>x.office!==OFFICE||x.year!==1994||x.election_date!=='1994-12-03'||!Object.hasOwn(expected,x.electorate))||new Set(elections.map(x=>x.electorate)).size!==3)fail('选举目录错误');
  if(cm.size!==24||contests.length!==24||am.size!==176||candidacies.length!==176||rows.length!==3344||townProfiles.length!==336)fail('数据覆盖数错误');
  const checkStats=(p,k)=>{if(fields.some(f=>!safe(p[f]))||p.valid_votes+p.invalid_votes!==p.ballots_cast||p.ballots_cast>p.registered_voters)fail('投票统计错误：'+k)};
  const groups=new Map(),districtRows=new Map(),townRows=new Map(),towns=new Map();
  for(const c of contests){
   const el=em.get(c.election_id);
   if(!el||el.electorate!==c.electorate||c.election_date!=='1994-12-03'||!safe(c.seats)||c.seats===0||!c.county_name||!c.district_name)fail('选区字段错误：'+c.contest_id);
   checkStats(c,c.contest_id);
  }
  for(const a of candidacies){
   const c=cm.get(a.contest_id), g=groups.get(a.contest_id)||[];
   if(!c||!a.candidate_name||!a.party_name||!a.ballot_number||!safe(a.votes)||!['男','女'].includes(a.gender)||typeof a.incumbent_at_election!=='boolean'||typeof a.elected_official!=='boolean'||!Number.isFinite(a.vote_share)||!c.valid_votes||Math.abs(a.vote_share-a.votes/c.valid_votes*100)>1e-6||g.some(b=>b.ballot_number===a.ballot_number))fail('候选人字段错误：'+a.candidacy_id);
   g.push(a);groups.set(a.contest_id,g);
  }
  for(const p of townProfiles){
   const c=cm.get(p.contest_id),k=key(p.contest_id,p.town);
   if(!c||c.electorate!=='regional'||p.electorate!=='regional'||p.office!==OFFICE||p.year!==1994||p.county!==c.county_name||p.district!==c.district_name||!p.town||towns.has(k))fail('乡镇范围错误：'+k);
   checkStats(p,k);towns.set(k,p);
  }
  for(const r of rows){
   const c=cm.get(r.contest_id),a=am.get(r.candidacy_id),k=key(r.contest_id,r.town);
   if(!c||!a||a.contest_id!==r.contest_id||r.type!==OFFICE||r.electorate!==c.electorate||r.county!==c.county_name||r.district!==c.district_name||r.number!==a.ballot_number||r.name!==a.candidate_name||r.party!==a.party_name||r.gender!==a.gender||r.incumbent!==a.incumbent_at_election||r.elected!==a.elected_official||!safe(r.votes)){fail('得票记录错误：'+r.candidacy_id);continue}
   if(r.level==='district'&&!r.town){if(districtRows.has(a.candidacy_id)||r.votes!==a.votes)fail('选区票错误：'+a.candidacy_id);districtRows.set(a.candidacy_id,r.votes)}
   else if(r.level==='town'&&towns.has(k)&&c.electorate==='regional'){const g=townRows.get(k)||new Map();if(g.has(a.candidacy_id))fail('重复乡镇票：'+k);g.set(a.candidacy_id,r.votes);townRows.set(k,g)}
   else fail('无依据的地方得票：'+k);
  }
  for(const c of contests){
   const g=groups.get(c.contest_id)||[], ps=townProfiles.filter(p=>p.contest_id===c.contest_id);
   if(sum(g,a=>a.votes)!==c.valid_votes||g.filter(a=>a.elected_official).length!==c.seats||g.some(a=>!districtRows.has(a.candidacy_id)))fail('选区有效票或席次错误：'+c.contest_id);
   if(c.electorate==='regional'){
    if(!ps.length||fields.some(f=>sum(ps,p=>p[f])!==c[f]))fail('乡镇统计未闭合：'+c.contest_id);
    for(const p of ps){const rs=townRows.get(key(c.contest_id,p.town));if(!rs||rs.size!==g.length||g.some(a=>!rs.has(a.candidacy_id))||sum([...rs.values()],v=>v)!==p.valid_votes)fail('乡镇票未闭合：'+p.town)}
    for(const a of g)if(sum(ps,p=>townRows.get(key(c.contest_id,p.town))?.get(a.candidacy_id)??-1)!==a.votes)fail('候选人逐级票未闭合：'+a.candidacy_id);
   }else if(ps.length)fail('少数民族乡镇数据未获证实');
  }
  for(const [type,[nc,na,ns]] of Object.entries(expected)){const cs=contests.filter(c=>c.electorate===type);if(cs.length!==nc||sum(cs,c=>groups.get(c.contest_id)?.length||0)!==na||sum(cs,c=>c.seats)!==ns)fail('票种覆盖错误：'+type)}
  return e;
 }
 let pending=null;
 async function load(year=1994,fetcher=root.fetch){
  if(Number(year)!==1994)throw Error('不支持的省议员选举年份');
  if(!pending)pending=(async()=>{const r=await fetcher(URL,{cache:'default'});if(!r.ok)throw Error('省议员资料 HTTP '+r.status);const d=await r.json();const e=validate(d);if(e.length)throw Error(e[0]);return d})().catch(e=>{pending=null;throw e});
  return pending;
 }
 function levels(electorate='regional'){return electorate==='regional'?[['district','选举区'],['county','县市'],['town','乡镇市区']]:[]}
function geometry(d,map,normalize=x=>x,mergePaths=a=>a.join(' '),shared=root.HistoryPresidential,electorate='regional'){
 if(electorate!=='regional')throw Error('少数民族选区边界尚未核实，不提供地图');
 const errors=validate(d);if(errors.length)throw Error(errors[0]);
 if(!shared?.geometry)throw Error('历史地图组件尚未载入');
 const contests=d.contests.filter(c=>c.electorate==='regional'), rows=d.rows.filter(r=>r.electorate==='regional').map(r=>({...r,county:normalize(r.county),town:normalize(r.town)}));
 const byCounty=new Map(contests.map(c=>[normalize(c.county_name),c]));
 const g=shared.geometry({...d,contests:contests.map(c=>({...c,county_name:normalize(c.county_name)})),rows},map,normalize,mergePaths);
 if(g.counties.length!==21||g.towns.length!==335||g.missing?.length||g.merges?.length!==1||new Set(g.counties.map(f=>f.county)).size!==21||g.counties.some(f=>!byCounty.has(f.county))||new Set(g.towns.map(f=>f.sourceId)).size!==335||g.towns.some(f=>!byCounty.has(f.county)))throw Error('省议员历史地图范围不完整');
 const rename=(f,level)=>({...f,id:String(f.id).replace(/^president:/,OFFICE+':'),historicalOffice:OFFICE,electorate:'regional',level,contestId:byCounty.get(f.county).contest_id});
 const counties=g.counties.map(f=>rename(f,'county')),towns=g.towns.map(f=>rename(f,'town'));
 return {...g,counties,towns,districts:counties.map(f=>({...f,id:f.id+':district',level:'district',districtName:f.county}))};
}
function townResult(d,county,town,normalize=x=>x){
 const merged=normalize(county)==='台南市'&&normalize(town)==='中区、西区（合并）';
 const names=merged?['中区','西区']:[normalize(town)];
 const c=d.contests.find(c=>c.electorate==='regional'&&normalize(c.county_name)===normalize(county));
 if(!c)return null;
 const profiles=d.townProfiles.filter(p=>p.contest_id===c.contest_id&&names.includes(normalize(p.town)));
 if(profiles.length!==names.length)return null;
 const stats=Object.fromEntries(fields.map(f=>[f,sum(profiles,p=>p[f])]));
 const votes=new Map();
 for(const r of d.rows)if(r.level==='town'&&r.contest_id===c.contest_id&&names.includes(normalize(r.town)))votes.set(r.candidacy_id,(votes.get(r.candidacy_id)||0)+r.votes);
 const candidates=d.candidacies.filter(a=>a.contest_id===c.contest_id).map(a=>({...a,contest_votes:a.votes,contest_vote_share:a.vote_share,votes:votes.get(a.candidacy_id),vote_share:stats.valid_votes?votes.get(a.candidacy_id)/stats.valid_votes*100:0})).sort((a,b)=>b.votes-a.votes||Number(a.ballot_number)-Number(b.ballot_number));
 if(candidates.some(a=>!safe(a.votes))||sum(candidates,a=>a.votes)!==stats.valid_votes)throw Error('乡镇得票不完整');
 return {county:normalize(county),town:normalize(town),contestId:c.contest_id,statistics:stats,candidates,legalSeats:c.seats,seatScope:'contest',merged,localSeatAllocation:null};
}
function coverage(d){
 const errors=validate(d);if(errors.length)throw Error(errors[0]);
 return ['regional','plains','mountain'].map(electorate=>{const cs=d.contests.filter(c=>c.electorate===electorate),ids=new Set(cs.map(c=>c.contest_id));return {electorate,contests:cs.length,candidates:d.candidacies.filter(a=>ids.has(a.contest_id)).length,seats:sum(cs,c=>c.seats),townProfiles:d.townProfiles.filter(p=>ids.has(p.contest_id)).length,validVotes:sum(cs,c=>c.valid_votes),status:electorate==='regional'?'core':'partial',missing:electorate==='regional'?[]:['分县市及乡镇得票与投票统计','当届少数民族选区边界','独立来源复核']};});
}
 return {OFFICE,YEARS,validate,load,levels,geometry,townResult,coverage,clearPending:()=>{pending=null}};
})(root);
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HistoryProvincialCouncil=api;
})(typeof globalThis!=='undefined'?globalThis:this);
