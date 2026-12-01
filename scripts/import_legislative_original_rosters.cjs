'use strict';
// Compare a separately retrieved original CEC candidate register to the
// effective runtime data. Never alter any election field or infer a roster
// from stored records, matching counts or vote aggregates.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const C=require('../history-coverage.js'),G=require('../history-legislative.js');
const convert=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const norm=v=>convert(String(v??'').normalize('NFKC')).replace(/\s+/g,'').replaceAll('臺','台').replaceAll('．','·');
const countyKey=(v,y)=>C.countyKey(norm(v),Number(y));
const sourcePath='sources/history-legislative-original-registers-20261202.json';
const reportPath='reports/legislative-original-register-verification-20261202.json';
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
function matchCounty(source,contests,candidates){
 const sourceDistricts=new Set(source.map(r=>r[1]));
 const districtOf=d=>G.districtNumber(d.district_name)||(contests.length===1&&sourceDistricts.size===1&&sourceDistricts.has(1)?1:0);
 const ds=new Map(contests.map(d=>[d.contest_id,d]));
 const actual=candidates.map(c=>{
  const d=ds.get(c.contest_id);
  return {id:c.candidacy_id,contest:c.contest_id,district:d?districtOf(d):0,number:Number(c.ballot_number),name:norm(c.candidate_name),elected:c.elected_official};
 });
 const signature=(d,n,name)=>JSON.stringify([d,n,norm(name)]);
 const index=new Map();
 for(const a of actual){const k=signature(a.district,a.number,a.name);if(!index.has(k))index.set(k,[]);index.get(k).push(a)}
 const mapped=[],unmatched=[],electedDifferences=[];
 for(const r of source){
  const a=index.get(signature(r[1],r[2],r[3]))||[];
  if(a.length!==1){unmatched.push({source:r,matches:a.length});continue}
  mapped.push(a[0]);if(a[0].elected!==r[4])electedDifferences.push({source:r,actual:a[0]});
 }
 const contestIds=[...new Set(mapped.map(r=>r.contest))].sort(),candidateIds=[...new Set(mapped.map(r=>r.id))].sort();
 const extras=actual.filter(a=>!candidateIds.includes(a.id));
 const complete=source.length>0&&!unmatched.length&&!electedDifferences.length&&!extras.length&&
   mapped.every(a=>a.id&&a.district>0)&&candidateIds.length===source.length&&candidateIds.length===actual.length&&contestIds.length===contests.length&&sourceDistricts.size===contests.length;
 return {complete,expectedCandidates:source.length,actualCandidates:actual.length,expectedContests:sourceDistricts.size,actualContests:contests.length,contestIds,candidateIds,unmatched,electedDifferences,extras};
}
async function main(){
 const source=read(sourcePath),evidence=read('reports/coverage-evidence-v2.json');
 const entries=new Map(evidence.entries.map(e=>[[e.year,e.office,countyKey(e.county,e.year)].join('|'),e]));
 const results=[];
 const fetcher=async p=>({ok:true,json:()=>read(p.split('?')[0])});
 for(const [year,s] of Object.entries(source.years)){
  const y=Number(year),snapshot=await G.load(y,fetcher),regional=snapshot.contests.filter(d=>d.electorate==='regional');
  const groups=new Map();
  for(const r of s.records){const k=countyKey(r[0],y);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)}
  if(groups.size!==s.countyCount)throw Error('Source county collision '+y);
  for(const [county,rows] of groups){
   const ds=regional.filter(d=>countyKey(d.county_name,y)===county),ids=new Set(ds.map(d=>d.contest_id));
   const cs=snapshot.candidacies.filter(c=>ids.has(c.contest_id));
   const r=matchCounty(rows,ds,cs),key=[y,'legislative',county].join('|'),old=entries.get(key)||{};
   const incompatible=old.referenceOnly!==true&&((Number.isSafeInteger(old.expectedCandidates)&&old.expectedCandidates!==r.expectedCandidates)||(Number.isSafeInteger(old.expectedContests)&&old.expectedContests!==r.expectedContests));
   const sourceConflict=old.sourceConflict===true;
   const conflictingIds=old.rosterVerified===true&&(!Array.isArray(old.candidateIds)||!Array.isArray(old.contestIds)||JSON.stringify([...old.candidateIds].sort())!==JSON.stringify(r.candidateIds)||JSON.stringify([...old.contestIds].sort())!==JSON.stringify(r.contestIds));
   const eligible=r.complete&&!incompatible&&!sourceConflict&&!conflictingIds;
   results.push({year:y,county,...r,incompatible,sourceConflict,conflictingIds,eligible});
   if(!eligible||old.rosterVerified===true)continue;
   const links=[...new Set([old.source,s.candidateSource,s.baseSource].filter(Boolean))].join('；');
   entries.set(key,{...old,year:y,office:'legislative',county,expectedCandidates:r.expectedCandidates,expectedContests:r.expectedContests,candidateIds:r.candidateIds,contestIds:r.contestIds,rosterVerified:true,referenceOnly:false,source:links,rosterVerificationReport:reportPath,note:[old.note,'中选会原始区域候选人名录公开镜像按当届县市、选区、号次、姓名及当选标记逐人匹配；此项不等于逐人票数、党籍、身份或历史边界独立认证。'].filter(Boolean).join('；')});
  }
 }
 const report={schemaVersion:1,source:sourcePath,scope:source.scope,results,summary:{counties:results.length,matched:results.filter(r=>r.complete).length,eligible:results.filter(r=>r.eligible).length,candidates:results.reduce((n,r)=>n+r.expectedCandidates,0),matchedCandidates:results.filter(r=>r.eligible).reduce((n,r)=>n+r.expectedCandidates,0)}};
 evidence.entries=[...entries.values()];
 fs.writeFileSync(path.join(root,'reports/coverage-evidence-v2.json'),JSON.stringify(evidence,null,2)+'\n');
 fs.writeFileSync(path.join(root,reportPath),JSON.stringify(report,null,2)+'\n');
 console.log('LEGISLATIVE_ORIGINAL_ROSTERS '+JSON.stringify(report.summary));
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={matchCounty};
