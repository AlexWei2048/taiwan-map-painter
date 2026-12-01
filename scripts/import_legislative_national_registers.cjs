'use strict';
// Independent national ballot records plus already-verified regional rosters.
// No votes, seats, names, or party affiliations are changed by this importer.
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..');
const G=require('../history-legislative.js'),C=require('../history-coverage.js');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const convert=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const norm=v=>convert(String(v??'').normalize('NFKC')).replace(/\s+/g,'').replaceAll('臺','台').replace(/[‧．·・]/g,'·');
const party=v=>{const s=norm(v);return /^(无|无党籍|无党籍及未经政党推荐)$/.test(s)?'无党籍':s};
const sameIds=(a,b)=>a.length===b.length&&new Set(a).size===a.length&&new Set(b).size===b.length&&a.every(x=>b.includes(x));
const sourcePath='sources/history-legislative-national-registers-20261202.json',reportPath='reports/legislative-national-register-verification-20261202.json';
const knownCorrections=read('sources/history-legislative-name-corrections.json').corrections;
function matchesName(raw,c,year,electorate){
 if(norm(raw.name)===norm(c.candidate_name)||norm(raw.name)===norm(c.candidate_name_official))return true;
 return knownCorrections.some(p=>p.year===year&&p.electorate===electorate&&Number(p.ballot_number)===raw.number&&p.votes===c.votes&&norm(p.old_name)===norm(raw.name)&&norm(p.name)===norm(c.candidate_name));
}
function nationalPeople(f,ds,cs,year){
 const errors=[],ids=[];
 if(ds.length!==1||!f?.records?.length)return {ok:false,errors:['missing/ambiguous national contest/source']};
 for(const r of f.records){
  const matches=cs.filter(c=>Number(c.ballot_number)===r.number&&matchesName(r,c,year,f.electorate));
  const won=['*','!','＊','！'].includes(r.mark),known=['','*','!','＊','！'].includes(r.mark);
  if(matches.length!==1||!known||matches[0].elected_official!==won){errors.push({source:r,matches:matches.map(c=>({id:c.candidacy_id,name:c.candidate_name,elected:c.elected_official,votes:c.votes}))});continue;}
  ids.push(matches[0].candidacy_id);
 }
 return {ok:!errors.length&&sameIds(ids,cs.map(c=>c.candidacy_id)),ids,contestIds:ds.map(d=>d.contest_id),errors,expected:f.records.length,actual:cs.length,extra:cs.filter(c=>!ids.includes(c.candidacy_id)).map(c=>[c.ballot_number,c.candidate_name,c.elected_official])};
}
function nationalParty(f,ds,cs,expectedVotes){
 const errors=[],ids=[];
 if(ds.length!==1||!f?.records?.length||!Array.isArray(expectedVotes))return {ok:false,errors:['missing original party register or independent vote report']};
 for(const r of f.records){
  const matches=cs.filter(c=>party(r.name)===party(c.party_name));
  const votes=expectedVotes.filter(v=>party(v.party)===party(r.name));
  if(matches.length!==1||votes.length!==1||votes[0].expected!==matches[0].votes){errors.push({source:r,matches:matches.map(c=>[c.party_name,c.votes]),votes});continue}
  ids.push(matches[0].candidacy_id);
 }
 return {ok:!errors.length&&sameIds(ids,cs.map(c=>c.candidacy_id))&&f.records.length===expectedVotes.length,ids,contestIds:ds.map(d=>d.contest_id),errors,expected:f.records.length,actual:cs.length,extra:cs.filter(c=>!ids.includes(c.candidacy_id)).map(c=>[c.party_name,c.votes])};
}
// Derive pre-2008 party group identities from all original recommendation codes
// only after they match every candidate in the already verified direct contests.
// Reconcile the synthetic calculation totals, never call them an independent ballot.
function legacyParty(files,ds,cs,allDirect,allContests,year){
 const expected=new Map(),errors=[],used=new Set();
 for(const f of files)for(const r of f.records||[]){
  const matches=allDirect.filter(c=>{
   const d=allContests.get(c.contest_id);
   if(d?.electorate!==f.electorate||Number(c.ballot_number)!==r.number)return false;
   if(f.electorate==='regional'){
    if(C.countyKey(norm(d.county_name),year)!==C.countyKey(norm(r.county),year))return false;
    if((G.districtNumber(d.district_name)||1)!==r.district)return false;
   }
   return matchesName(r,c,year,f.electorate)&&party(r.party)===party(c.party_name);
  });
  if(matches.length!==1||used.has(matches[0]?.candidacy_id)){errors.push({source:r,electorate:f.electorate,matches:matches.length});continue}
  const c=matches[0];used.add(c.candidacy_id);const k=party(r.party);expected.set(k,(expected.get(k)||0)+c.votes);
 }
 const ids=[];
 for(const [p,v] of expected){const m=cs.filter(c=>party(c.party_name)===p&&c.votes===v);if(m.length!==1)errors.push({party:p,votes:v,matches:m.length});else ids.push(m[0].candidacy_id)}
 return {ok:ds.length===1&&!errors.length&&used.size===allDirect.length&&sameIds(ids,cs.map(c=>c.candidacy_id)),ids,contestIds:ds.map(d=>d.contest_id),expected:expected.size,actual:cs.length,errors,extra:cs.filter(c=>!ids.includes(c.candidacy_id)).map(c=>[c.party_name,c.votes])};
}
async function main(){
 const src=read(sourcePath),regional=read('reports/legislative-original-register-verification-20261202.json'),evidence=read('reports/coverage-evidence-v2.json'),voteAudit=read('reports/legislative-2008-2024-aggregate-audit-20261201.json');
 const entries=new Map(evidence.entries.map(e=>[[e.year,e.office,C.countyKey(norm(e.county),e.year)].join('|'),e])),results=[];
 const fetcher=async p=>({ok:true,json:()=>read(p.split('?')[0])});
 for(const year of [...new Set(src.files.map(f=>f.year))]){
  const files=src.files.filter(f=>f.year===year),s=await G.load(year,fetcher);
  const ds=s.contests.filter(d=>d.election_id?.startsWith('legislative:')||d.electorate),cs=s.candidacies.filter(c=>ds.some(d=>d.contest_id===c.contest_id));
  const byEl=el=>ds.filter(d=>d.electorate===el),people=el=>{const set=new Set(byEl(el).map(d=>d.contest_id));return cs.filter(c=>set.has(c.contest_id))};
  const r=regional.results.filter(r=>r.year===year),regionalProof=r.flatMap(r=>r.candidateIds||[]),regionalContests=r.flatMap(r=>r.contestIds||[]);
  const regOK=r.length>0&&r.every(r=>r.eligible)&&sameIds(regionalProof,people('regional').map(c=>c.candidacy_id))&&sameIds(regionalContests,byEl('regional').map(d=>d.contest_id));
  const plains=nationalPeople(files.find(f=>f.electorate==='plains'),byEl('plains'),people('plains'),year),mountain=nationalPeople(files.find(f=>f.electorate==='mountain'),byEl('mountain'),people('mountain'),year);
  const pp=year>=2008?nationalParty(files.find(f=>f.electorate==='party'),byEl('party'),people('party'),voteAudit.results.find(x=>x.year===year)?.partyNational):legacyParty(files,byEl('party'),people('party'),cs.filter(c=>!people('party').includes(c)),new Map(ds.map(d=>[d.contest_id,d])),year);
  const ids=[...regionalProof,...(plains.ids||[]),...(mountain.ids||[]),...(pp.ids||[])].sort(),contests=[...regionalContests,...(plains.contestIds||[]),...(mountain.contestIds||[]),...(pp.contestIds||[])].sort();
  const key=[year,'legislative','全部地区'].join('|'),old=entries.get(key)||{};
  const exact=regOK&&plains.ok&&mountain.ok&&pp.ok&&files.every(f=>!f.error)&&sameIds(ids,cs.map(c=>c.candidacy_id))&&sameIds(contests,ds.map(d=>d.contest_id));
  const compatible=!old.sourceConflict&&(old.referenceOnly===true||((!Number.isInteger(old.expectedCandidates)||old.expectedCandidates===ids.length)&&(!Number.isInteger(old.expectedContests)||old.expectedContests===contests.length)&&(!old.candidateIds||sameIds(old.candidateIds,ids))&&(!old.contestIds||sameIds(old.contestIds,contests))));
  results.push({year,exact,compatible,regional:regOK,plains,mountain,party:pp,expectedCandidates:ids.length,expectedContests:contests.length});
  if(!exact||!compatible||old.rosterVerified===true)continue;
  const links=[...new Set([old.source,...files.flatMap(f=>[f.source?.url,f.partySource?.url,f.baseSource?.url]),...r.flatMap(x=>x.voteAdjudications?.map(a=>a.proof.officialSource)||[]),...(voteAudit.results.find(x=>x.year===year)?.sourceUrls||[])].filter(Boolean))].join('；');
  entries.set(key,{...old,year,office:'legislative',county:'全部地区',expectedContests:contests.length,expectedCandidates:ids.length,candidateIds:ids,contestIds:contests,rosterVerified:true,referenceOnly:false,source:links,rosterVerificationReport:reportPath,note:[old.note,'区域名录已逐县核验；平地、山地少数民族按原始名录核对姓名、号次及当选标记；'+(year>=2008?'政党票按原始政党名录与政大全区逐党票数核验。':'旧制政党计算票由原始推荐政党名录与候选人得票逐项复算，不是独立政党票。')+'不替代历史边界、身份及乡镇统计核验。'].filter(Boolean).join('；')});
 }
 evidence.entries=[...entries.values()];fs.writeFileSync(path.join(root,'reports/coverage-evidence-v2.json'),JSON.stringify(evidence,null,2)+'\n');
 fs.writeFileSync(path.join(root,reportPath),JSON.stringify({schemaVersion:1,source:sourcePath,results},null,2)+'\n');
 console.log('LEGISLATIVE_NATIONAL_ROSTERS '+JSON.stringify(results.map(r=>({year:r.year,exact:r.exact,compatible:r.compatible,regional:r.regional,plains:r.plains.ok,mountain:r.mountain.ok,party:r.party.ok,candidates:r.expectedCandidates,errors:[...r.plains.errors,...r.mountain.errors,...r.party.errors].slice(0,5)}))));
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={nationalPeople,nationalParty,sameIds};
