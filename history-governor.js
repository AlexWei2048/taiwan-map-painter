'use strict';
/* 1994 governor: data validation and shared geometry adapter. Integration branch: reuse historical map and legal contest data. */
(function(root){
const api=(function createGovernorAPI(root){
 'use strict';
 const OFFICE='governor',YEARS=Object.freeze([1994]),URL='assets/history-governor-1994.json?v=20261205-town-map-v1';
 const FIELDS=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
 const EXCLUDED=new Set(['台北市','高雄市','金门县','连江县']);
 const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
 const safe=n=>Number.isSafeInteger(n)&&n>=0;
 const key=(c,t='')=>[c,t].join('|');
 function validate(d){
  const e=[];
  if(!d||d.schemaVersion!==2||d.office!==OFFICE||d.year!==1994){return ['省长选举快照版本、类别或年份错误']}
  if(!Array.isArray(d.elections)||d.elections.length!==1||d.elections[0].office!==OFFICE||d.elections[0].election_date!=='1994-12-03')e.push('选举目录错误');
  if(!Array.isArray(d.contests)||d.contests.length!==1||d.contests[0].seats!==1||d.contests[0].county_name!=='台湾省')e.push('必须为一个全省法定选区、一个席次');
  const ca=d.candidacies||[],counties=d.countyProfiles||[],towns=d.townProfiles||[],rows=d.rows||[],national=d.national;
  if(ca.length!==5||counties.length!==21||towns.length!==336||rows.length!==1785||!national){e.push('候选人或地域覆盖数不符');return e}
  const ids=new Map(ca.map(x=>[x.ballot_number,x]));
  if(ids.size!==5||[1,2,3,4,5].some(x=>!ids.has(String(x)))||ca.some(x=>x.contest_id!==d.contests[0]?.contest_id||!safe(x.votes)||typeof x.elected_official!=='boolean'||!x.candidate_name||!x.party_name||!['男','女'].includes(x.gender)||typeof x.incumbent_at_election!=='boolean'))e.push('候选人字段不完整');
  const winners=ca.filter(x=>x.elected_official);
  if(winners.length!==1||national.winner!==winners[0]?.candidate_name||sum(ca,x=>x.votes)!==national.valid_votes)e.push('全省当选结果或有效票不符');
  const ns=national.candidate_totals||[];
  if(ns.length!==5||new Set(ns.map(x=>x.number)).size!==5||ns.some(x=>{const c=ids.get(x.number);return !c||x.votes!==c.votes||x.name!==c.candidate_name||x.party!==c.party_name||x.elected!==c.elected_official}))e.push('全省候选人明细不符');
  const cp=new Map(counties.map(x=>[x.county,x])),tp=new Map(towns.map(x=>[key(x.county,x.town),x]));
  if(cp.size!==21||tp.size!==336||counties.some(x=>EXCLUDED.has(x.county))||towns.some(x=>!cp.has(x.county)||!x.town))e.push('地域重复或超出当届省辖范围');
  const groups=new Map();
  for(const r of rows){
   const c=ids.get(r.number),k=key(r.county,r.town);
   if(!c||r.type!==OFFICE||r.electorate!=='regional'||!['county','town'].includes(r.level)||!safe(r.votes)||r.name!==c.candidate_name||r.party!==c.party_name||r.elected!==c.elected_official||r.candidacy_id!==c.candidacy_id||r.contest_id!==c.contest_id||r.level==='county'&&(!cp.has(r.county)||r.town)||r.level==='town'&&!tp.has(k)){e.push('地区候选人记录错误：'+k);continue}
   const a=groups.get(k)||new Map();if(a.has(r.number))e.push('地区候选人重复：'+k);a.set(r.number,r.votes);groups.set(k,a);
  }
  function checkProfile(x,k){if(FIELDS.some(f=>!safe(x[f]))||x.valid_votes+x.invalid_votes!==x.ballots_cast||x.ballots_cast>x.registered_voters)e.push('统计数不符：'+k)}
  function checkGroup(x,k){checkProfile(x,k);const a=groups.get(k);if(!a||a.size!==5||sum([...a.values()],v=>v)!==x.valid_votes)e.push('得票与统计不符：'+k)}
  for(const t of towns)checkGroup(t,key(t.county,t.town));
  for(const c of counties){
   const k=key(c.county);checkGroup(c,k);
   const children=towns.filter(t=>t.county===c.county);
   for(const f of FIELDS)if(sum(children,t=>t[f])!==c[f])e.push('乡镇统计与县市不符：'+c.county+' '+f);
   for(const no of ids.keys())if(sum(children,t=>groups.get(key(t.county,t.town))?.get(no)??-1)!==groups.get(k)?.get(no))e.push('乡镇得票与县市不符：'+c.county+' '+no);
  }
  checkProfile(national,'台湾省');
  for(const f of FIELDS)if(sum(counties,c=>c[f])!==national[f]||d.contests[0]?.[f]!==national[f])e.push('县市统计与全省不符：'+f);
  for(const [no,c] of ids)if(sum(counties,x=>groups.get(key(x.county))?.get(no)??-1)!==c.votes)e.push('县市得票与全省不符：'+no);
  return e;
 }
 let pending=null;
 async function load(year=1994,fetcher=root.fetch){
  if(Number(year)!==1994)throw Error('不支持的省长选举年份');
  if(!pending)pending=(async()=>{const r=await fetcher(URL,{cache:'default'});if(!r.ok)throw Error('省长选举资料 HTTP '+r.status);const d=await r.json();const e=validate(d);if(e.length)throw Error(e[0]);return d})().catch(e=>{pending=null;throw e});
  return pending;
 }
 // Reuse the same historical map builder as the presidential election.
 // Reporting counties are supplied only to the geometry routine; never become electoral contests.
 function geometry(shard,map,normalize=x=>x,mergePaths=a=>a.join(' '),shared=root.HistoryPresidential){
  const errors=validate(shard);if(errors.length)throw Error(errors[0]);
  if(!shared?.geometry)throw Error('历史地图组件尚未载入');
  const g=shared.geometry({...shard,contests:shard.countyProfiles.map(x=>({county_name:normalize(x.county)})),rows:shard.rows.map(x=>({...x,county:normalize(x.county),town:normalize(x.town)}))},map,normalize,mergePaths);
  const rename=f=>({...f,id:String(f.id).replace(/^president:/,'governor:'),historicalOffice:OFFICE});
  if(g.counties.length!==21||g.towns.length!==335||g.counties.some(x=>EXCLUDED.has(normalize(x.county)))||g.missing?.length||g.merges?.length!==1)throw Error('省长选举历史地图范围不完整');
  return {...g,counties:g.counties.map(rename),towns:g.towns.map(rename)};
 }
 return {OFFICE,YEARS,validate,load,geometry,clearPending:()=>{pending=null}};
})(root);
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HistoryGovernor=api;
})(typeof globalThis!=='undefined'?globalThis:this);
