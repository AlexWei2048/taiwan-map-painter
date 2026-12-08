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
function matchCounty(source,contests,candidates,context={}){
 const sourceDistricts=new Set(source.map(r=>r[1]));
 const districtOf=d=>G.districtNumber(d.district_name)||(contests.length===1&&sourceDistricts.size===1&&sourceDistricts.has(1)?1:0);
 const ds=new Map(contests.map(d=>[d.contest_id,d]));
 const actual=candidates.map(c=>{
  const d=ds.get(c.contest_id);
  return {id:c.candidacy_id,contest:c.contest_id,district:d?districtOf(d):0,number:Number(c.ballot_number),name:norm(c.candidate_name),elected:c.elected_official,votes:c.votes};
 });
 const signature=(d,n,name)=>JSON.stringify([d,n,norm(name)]);
 const index=new Map();
 for(const a of actual){const k=signature(a.district,a.number,a.name);if(!index.has(k))index.set(k,[]);index.get(k).push(a)}
 const mapped=[],unmatched=[],electedDifferences=[],voteDifferences=[],nameAliases=[],voteAdjudications=[];
 for(const r of source){
  let a=index.get(signature(r[1],r[2],r[3]))||[];
  // One documented historical orthographic correction; never fuzzy-match names.
  if(!a.length&&context.year===2004&&context.county==='新北市／台北县'&&r[1]===2&&r[2]===2&&norm(r[3])==='刘ㄧ德'&&r[4]===false){
   const rule=context.corrections?.find(x=>x.year===2004&&x.electorate==='regional'&&x.old_name==='刘ㄧ德'&&x.name==='刘一德'&&x.votes===27691&&Number(x.ballot_number)===2);
   if(rule){a=(index.get(signature(2,2,rule.name))||[]).filter(x=>x.votes===rule.votes&&x.elected===false);if(a.length===1)nameAliases.push({source:r,actual:a[0],rule});}
  }
  if(!a.length&&context.year===1992&&context.county==='台北市'&&r[1]===1&&r[2]===5&&norm(r[3])==='王建火宣'&&r[4]===true&&r[5]===129019){
   const rule=context.corrections?.find(x=>x.year===1992&&x.electorate==='regional'&&x.old_name==='王建火宣'&&x.name==='王建煊'&&x.votes===129019&&Number(x.ballot_number)===5);
   if(rule){a=(index.get(signature(1,5,rule.name))||[]).filter(x=>x.votes===129019&&x.elected===true);if(a.length===1)nameAliases.push({source:r,actual:a[0],rule});}
  }
  if(a.length!==1){unmatched.push({source:r,matches:a.length});continue}
  mapped.push(a[0]);if(Number.isSafeInteger(r[5])&&a[0].votes!==r[5]){
   const p=context.voteCorrection;
   if(context.year===1992&&context.county==='原高雄县'&&r[1]===1&&r[2]===8&&norm(r[3])==='陈锡璞'&&p?.county==='高雄县'&&p.ballot===8&&p.name==='陈锡璞'&&r[5]===p.previousVotes&&a[0].votes===p.certifiedVotes&&p.officialSha256==='56ed42641c2a5432cf092526b37d02d463b0a39a0b6b7a792d5bde151fb7a6c8')voteAdjudications.push({source:r,actual:a[0],proof:p});
   else voteDifferences.push({source:r,actual:a[0]});
  }if(a[0].elected!==r[4])electedDifferences.push({source:r,actual:a[0]});
 }
 const contestIds=[...new Set(mapped.map(r=>r.contest))].sort(),candidateIds=[...new Set(mapped.map(r=>r.id))].sort();
 const extras=actual.filter(a=>!candidateIds.includes(a.id));
 const complete=source.length>0&&!unmatched.length&&!electedDifferences.length&&!voteDifferences.length&&!extras.length&&
   mapped.every(a=>a.id&&a.district>0)&&candidateIds.length===source.length&&candidateIds.length===actual.length&&contestIds.length===contests.length&&sourceDistricts.size===contests.length;
 return {complete,expectedCandidates:source.length,actualCandidates:actual.length,expectedContests:sourceDistricts.size,actualContests:contests.length,contestIds,candidateIds,unmatched,electedDifferences,voteDifferences,nameAliases,voteAdjudications,extras};
}
// A county-level roster can be verified even when a separate geographic
// return remains disputed. Only the documented 1992 Lienchiang case qualifies.
function rosterConflictIsGeographic(year,county,evidence){
 return year===1992&&county==='连江县'&&evidence.sourceConflict===true&&
   evidence.conflictNote==='原始票表尚待复核：候选人票数对调及统计差额。';
}
async function main(){
 const source=read(sourcePath),evidence=read('reports/coverage-evidence-v2.json');
 const extra='sources/history-legislative-1992-nccu-original-register-20261202.json';
 if(fs.existsSync(path.join(root,extra)))Object.assign(source.years,read(extra).years);
 const corrections=read('sources/history-legislative-name-corrections.json');
 const voteCorrection=read('assets/history-legislative-1992-local.json').ballots.regional.candidateCorrection;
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
   const r=matchCounty(rows,ds,cs,{year:y,county,corrections:Array.isArray(corrections)?corrections:corrections.corrections,voteCorrection}),key=[y,'legislative',county].join('|'),old=entries.get(key)||{};
   const incompatible=old.referenceOnly!==true&&((Number.isSafeInteger(old.expectedCandidates)&&old.expectedCandidates!==r.expectedCandidates)||(Number.isSafeInteger(old.expectedContests)&&old.expectedContests!==r.expectedContests));
   const sourceConflict=old.sourceConflict===true;
   const conflictingIds=old.rosterVerified===true&&(!Array.isArray(old.candidateIds)||!Array.isArray(old.contestIds)||JSON.stringify([...old.candidateIds].sort())!==JSON.stringify(r.candidateIds)||JSON.stringify([...old.contestIds].sort())!==JSON.stringify(r.contestIds));
   const geographicConflictOnly=rosterConflictIsGeographic(y,county,old);
   const eligible=r.complete&&!incompatible&&(!sourceConflict||geographicConflictOnly)&&!conflictingIds;
   results.push({year:y,county,...r,incompatible,sourceConflict,conflictingIds,eligible,...(geographicConflictOnly?{geographicConflictOnly:true}:{})});
   if(!eligible||old.rosterVerified===true)continue;
   const links=[...new Set([old.source,s.candidateSource,s.baseSource,...r.voteAdjudications.map(x=>x.proof.officialSource)].filter(Boolean))].join('；');
   entries.set(key,{...old,year:y,office:'legislative',county,expectedCandidates:r.expectedCandidates,expectedContests:r.expectedContests,candidateIds:r.candidateIds,contestIds:r.contestIds,rosterVerified:true,referenceOnly:false,source:links,rosterVerificationReport:reportPath,note:[old.note,y===1992?'政大原始区域民代逐人查询表按县市、选区、号次、姓名、票数及当选标记逐人核对；不等于独立底层来源或党籍、身份、历史边界认证。':'中选会原始区域候选人名录公开镜像按当届县市、选区、号次、姓名及当选标记逐人匹配；此项不等于逐人票数、党籍、身份或历史边界独立认证。'].filter(Boolean).join('；')});
  }
 }
 const report={schemaVersion:1,source:sourcePath,additionalSource:fs.existsSync(path.join(root,extra))?extra:null,scope:source.scope,results,summary:{counties:results.length,matched:results.filter(r=>r.complete).length,eligible:results.filter(r=>r.eligible).length,candidates:results.reduce((n,r)=>n+r.expectedCandidates,0),matchedCandidates:results.filter(r=>r.eligible).reduce((n,r)=>n+r.expectedCandidates,0)}};
 evidence.entries=[...entries.values()];
 fs.writeFileSync(path.join(root,'reports/coverage-evidence-v2.json'),JSON.stringify(evidence,null,2)+'\n');
 fs.writeFileSync(path.join(root,reportPath),JSON.stringify(report,null,2)+'\n');
 console.log('LEGISLATIVE_ORIGINAL_ROSTERS '+JSON.stringify(report.summary));
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={matchCounty,rosterConflictIsGeographic};
