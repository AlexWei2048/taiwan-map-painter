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
 return {OFFICE,YEARS,validate,load,levels,clearPending:()=>{pending=null}};
})(root);
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HistoryProvincialCouncil=api;
})(typeof globalThis!=='undefined'?globalThis:this);
