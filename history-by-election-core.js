'use strict';
(function(root,factory){const api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HistoryByElectionCore=api;})(typeof globalThis!=='undefined'?globalThis:this,function factory(){
 const offices=["legislative","mayor","council","township"];
 const isCount=v=>Number.isSafeInteger(v)&&v>=0;
 const year=c=>Number(c.date.slice(0,4));
 const order=(a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id);
 function validate(manifest){
  const errors=[],ids=new Set();
  if(manifest?.schemaVersion!==1||manifest?.nature!=="by-election"||!Array.isArray(manifest?.contests))return ["不兼容的补选数据"];
  for(const c of manifest.contests){
   const issue=m=>errors.push(`${c.id}: ${m}`);
   if(!c.id||ids.has(c.id))issue("重复或缺少场次 ID");ids.add(c.id);
   if(!offices.includes(c.office)||c.nature!=="by-election"||!c.county||!c.district||!Number.isInteger(c.term)||c.term<1||(!(c.status==='catalog-only'&&c.seats===null)&&(!isCount(c.seats)||c.seats<1)))issue("场次基本信息无效");
   if(!/^\d{4}-\d{2}-\d{2}$/.test(c.date)||!Number.isFinite(Date.parse(c.date))||new Date(c.date).toISOString().slice(0,10)!==c.date)issue("投票日期无效");
   if(typeof c.source_url!=="string"||!/^https:\/\/(?:[^/]+\.)?cec\.gov\.tw\//.test(c.source_url))issue("缺少官方来源");
   if(c.status==="catalog-only"){if(c.candidates!==null||c.turnout!==null)issue("仅目录场次不得包含未验证票表");continue}
   if(c.status!=="district-results"){issue("未知结果状态");continue}
   if(!Array.isArray(c.candidates)||!c.candidates.length){issue("缺少候选人票表");continue}
   const nums=new Set();
   for(const r of c.candidates){
    if(!isCount(r.number)||r.number===0||nums.has(r.number)||!r.name||!r.party||!isCount(r.votes)||typeof r.elected!=="boolean")issue("候选人记录无效");
    nums.add(r.number);
   }
   if(c.candidates.filter(r=>r.elected).length!==c.seats)issue("当选人数与补选席次不一致");
   const t=c.turnout;
   if(t!==null){
    if(!t||!["electorate","ballots","valid","invalid"].every(k=>isCount(t[k])))issue("投票统计缺项");
    else {
     if(t.valid+t.invalid!==t.ballots||t.ballots>t.electorate)issue("投票统计不平衡");
     if(c.candidates.reduce((n,r)=>n+r.votes,0)!==t.valid)issue("候选人票数合计与有效票不一致");
    }
   }
   if(c.town_results!==undefined){
    const seen=new Set(),summed=new Map();
    const names=new Map(c.candidates.map(r=>[r.number,r.name]));
    if(!Array.isArray(c.town_results)||!c.town_results.length||!t)issue("乡镇明细无有效汇总");
    else {
     for(const town of c.town_results){
      const rs=town.candidates,st=town.turnout;
      if(!town.name||seen.has(town.name)||!Array.isArray(rs)||rs.length!==names.size||new Set(rs.map(r=>r.number)).size!==names.size||!st||
       !["electorate","ballots","valid","invalid"].every(k=>isCount(st[k]))||st.valid+st.invalid!==st.ballots||st.ballots>st.electorate||
       rs.some(r=>names.get(r.number)!==r.name||!isCount(r.votes))||rs.reduce((n,r)=>n+r.votes,0)!==st.valid){issue("乡镇票表无法对账");continue}
      seen.add(town.name);
      for(const r of rs)summed.set(r.number,(summed.get(r.number)||0)+r.votes);
     }
     if(c.candidates.some(r=>summed.get(r.number)!==r.votes)||["electorate","ballots","valid","invalid"].some(k=>c.town_results.reduce((n,r)=>n+(r.turnout?.[k]||0),0)!==t[k]))issue("乡镇合计与场次票表不一致");
    }
   }
  }
  return errors;
 }
 function years(manifest,office){return [...new Set(manifest.contests.filter(c=>c.office===office).map(year))].sort((a,b)=>b-a)}
 function contestsFor(manifest,office,y){return manifest.contests.filter(c=>c.office===office&&year(c)===Number(y)).sort(order)}
 function latestForMap(contests){
  // Latest only for a given historical district; do not use this list for event totals.
  const seen=new Set();
  return [...contests].sort(order).filter(c=>{const k=JSON.stringify([c.office,c.county,c.electorate,c.district]);if(seen.has(k))return false;seen.add(k);return true});
 }
 function candidateRows(contest){
  if(contest.status!=="district-results")return null;
  const valid=contest.turnout?.valid??contest.candidates.reduce((n,r)=>n+r.votes,0);
  return [...contest.candidates].sort((a,b)=>b.votes-a.votes||a.number-b.number).map(r=>({...r,share:valid>0?r.votes/valid*100:null}));
 }
 function coverage(manifest,office){
  const c=manifest.contests.filter(x=>x.office===office);
  return {catalogCoverage:manifest.catalogCoverage[office]??"unverified",knownContests:c.length,districtResults:c.filter(x=>x.status==="district-results").length,pendingResults:c.filter(x=>x.status==="catalog-only").length};
 }
 function mapStatus(contests,regionKey,catalogComplete=false){
  const c=latestForMap(contests).find(x=>JSON.stringify([x.office,x.county,x.electorate,x.district])===regionKey);
  if(!c)return catalogComplete?"not-held":"unverified";
  return c.status==="district-results"?"results":"missing";
 }
 return {offices,validate,years,contestsFor,latestForMap,candidateRows,coverage,mapStatus};
});
