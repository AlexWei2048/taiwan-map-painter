'use strict';
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..');
const L=require('../history-local.js'),C=require('../history-coverage.js'),G=require('../history-legislative.js');
const convert=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const norm=v=>convert(String(v??'').normalize('NFKC')).replace(/\s+/g,'').replaceAll('臺','台').replaceAll('．','·');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const sourcePath='sources/history-local-original-registers-20261202.json',reportPath='reports/local-original-register-verification-20261202.json';
const countyKey=(v,y)=>C.countyKey(norm(v),Number(y));
function matchCounty(source,ds,cs,office,context={}){
 const contests=new Map(ds.map(d=>[d.contest_id,d]));
 const region=d=>Number.isInteger(d.district_number)?d.district_number:G.districtNumber(d.district_name);
 const district=d=>office==='township'?C.canonicalTown(norm(d.district_name)):region(d);
 const sourceDistrict=r=>office==='township'?C.canonicalTown(norm(r.district)):r.district;
 const key=(e,d,n)=>JSON.stringify([e,d,n]);
 const index=new Map();
 for(const c of cs){const d=contests.get(c.contest_id);if(!d)throw Error('missing contest');const k=key(d.electorate,district(d),Number(c.ballot_number));if(!index.has(k))index.set(k,[]);index.get(k).push(c)}
 const matched=[],unmatched=[],differentWinners=[],adjudications=[],nameAdjudications=[];
 for(const r of source){
  const scoped=index.get(key(r.electorate,sourceDistrict(r),r.number))||[];
  let candidates=scoped.filter(c=>norm(r.name)!==''&&(norm(c.candidate_name)===norm(r.name)||norm(c.candidate_name_official)===norm(r.name)));
  const followup=(c,kind)=>(context.followups||[]).filter(p=>p.kind===kind&&p.year===context.year&&p.office===office&&p.county===context.county&&countyKey(p.sourceCounty,p.year)===context.county&&p.id===c.candidacy_id&&p.row.electorate===r.electorate&&p.row.district===r.district&&p.row.number===r.number&&p.row.name===r.name&&p.row.source===r.source&&p.votes===c.votes);
  const nccuAgrees=(p,c)=>p.nccu.some(n=>n.id===c.candidacy_id&&n.contest===c.contest_id&&n.expected[6]===c.votes&&n.expected[5]===c.elected_official&&Number(n.expected[1])===r.number&&(norm(n.expected[0])===norm(c.candidate_name)||norm(n.expected[0])===norm(c.candidate_name_official)));
  if(!candidates.length&&/[\uE000-\uF8FF]/.test(r.name)){
   candidates=scoped.filter(c=>followup(c,'name').some(p=>nccuAgrees(p,c)));
   if(candidates.length===1)nameAdjudications.push({source:r,id:candidates[0].candidacy_id,proof:followup(candidates[0],'name').find(p=>nccuAgrees(p,candidates[0]))});
  }
  if(Number.isSafeInteger(r.votes))candidates=candidates.filter(c=>c.votes===r.votes);
  if(candidates.length!==1){unmatched.push({...r,matches:candidates.length});continue}
  const c=candidates[0];matched.push(c);
  if(typeof r.elected!=='boolean'||c.elected_official!==r.elected){
   const proof=(context.proofs||[]).find(p=>p.year===context.year&&p.office===office&&p.county===context.county&&p.electorate===r.electorate&&p.district===r.district&&p.number===r.number&&norm(p.name)===norm(r.name)&&p.registerWinner===r.elected&&p.certifiedWinner===c.elected_official&&p.votes===c.votes);
   const corroborated=followup(c,'winner').find(p=>{
    // A documented tally mark may settle an ambiguous register mark. Do not
    // interpret '-' as false; when tally is also ambiguous require explicit NCCU.
    const mark=p.tallyMark,known=['','*','!','＊','！'].includes(mark);
    if(known)return (mark!=='')===c.elected_official;
    return r.elected===null&&nccuAgrees(p,c);
   });
   if(proof||corroborated)adjudications.push({source:r,id:c.candidacy_id,proof:proof||corroborated});else differentWinners.push({source:r,actual:c.elected_official,id:c.candidacy_id});
  }
 }
 const ids=[...new Set(matched.map(c=>c.candidacy_id))].sort(),contestIds=[...new Set(matched.map(c=>c.contest_id))].sort();
 const expectedContests=new Set(source.map(r=>JSON.stringify([r.electorate,sourceDistrict(r)]))).size;
 const extra=cs.filter(c=>!ids.includes(c.candidacy_id)).map(c=>({id:c.candidacy_id,name:c.candidate_name,officialName:c.candidate_name_official,number:c.ballot_number,contest:c.contest_id,elected:c.elected_official}));
 const complete=source.length>0&&!unmatched.length&&!differentWinners.length&&!extra.length&&ids.length===source.length&&ids.length===cs.length&&contestIds.length===ds.length&&expectedContests===ds.length;
 return {complete,expectedContests,actualContests:ds.length,expectedCandidates:source.length,actualCandidates:cs.length,candidateIds:ids,contestIds,unmatched,differentWinners,extra,adjudications,nameAdjudications};
}
async function main(){
 const src=read(sourcePath),evidence=read('reports/coverage-evidence-v2.json');
 const proof=read('sources/history-local-register-adjudications-20261202.json');
 const followupPath='sources/history-local-register-followup-20261202.json';
 const followups=fs.existsSync(path.join(root,followupPath))?read(followupPath).files.flatMap(f=>f.records||[]):[];
 const high=read('sources/history-1994-kaohsiung-indigenous-official-20261201.json');
 const proofs=[...proof.winners,...high.candidates.filter(c=>[1,5].includes(c.ballot_number)).map(c=>({year:1994,office:'council',county:'原高雄市',electorate:'indigenous',district:0,number:c.ballot_number,name:c.official_name,registerWinner:!c.elected,certifiedWinner:c.elected,votes:c.votes,source:high.source,method:'previously visually transcribed certified original return'}))];
 const entries=new Map(evidence.entries.map(e=>[[e.year,e.office,countyKey(e.county,e.year)].join('|'),e])),results=[];
 const fetcher=async p=>({ok:true,json:()=>read(p.split('?')[0])});
 const archived=read('sources/history-1994-taipei-township-original-register-20261202.json');
 const original=archived.pages.flatMap(p=>p.rows);
 if(archived.year!==1994||archived.office!=='township'||original.length!==81||new Set(original.map(r=>r[0])).size!==29||original.filter(r=>r[4]===1).length!==29||original.reduce((n,r)=>n+r[3],0)!==archived.totalValidVotes)throw Error('1994 Taipei township original transcription invariant');
 src.files.push({year:1994,office:'township',electorate:'regional',folder:'1994 Taipei County official township return, pages 1–6',records:original.map(r=>[archived.county,r[0],r[1],r[2],r[4]===1,r[4]===1?'是':'否',r[3]]),candidateSource:{url:archived.sourceUrl},baseSource:{url:archived.sourceUrl}});
 const reviewedPath='sources/history-1994-township-reviewed-registers-20261202.json',reviewed=read(reviewedPath);
 for(const a of reviewed.counties){
  const rows=a.pages.flatMap(p=>p.rows);
  if(rows.length!==a.totalCandidates||new Set(rows.map(r=>r[0])).size!==a.totalContests||rows.filter(r=>r[4]===1).length!==a.totalContests||rows.reduce((n,r)=>n+r[3],0)!==a.totalValidVotes)throw Error('Reviewed 1994 township transcription invariant '+a.county);
  src.files.push({year:1994,office:'township',electorate:'regional',folder:'1994 original reviewed '+a.county,records:rows.map(r=>[a.county,r[0],r[1],r[2],r[4]===1,r[4]===1?'是':'否',r[3]]),candidateSource:{url:a.sourceUrl},baseSource:{url:a.sourceUrl},reviewed:a});
 }
 // Official 1994 Yilan council text extraction, independently matched against the archived return.
 // Blank recommendation cells do not establish independent party verification.
 const yilanPath='sources/history-1994-yilan-council-register-20261202.json';
 if(fs.existsSync(path.join(root,yilanPath))){
  const a=read(yilanPath),rows=a.rows;
  if(a.year!==1994||a.office!=='council'||rows.length!==69||new Set(rows.map(r=>r.district)).size!==10||rows.filter(r=>r.elected).length!==34||rows.reduce((n,r)=>n+r.votes,0)!==216304||rows.filter(r=>r.party===null).length!==24)throw Error('Yilan original register invariant');
  for(const electorate of ['regional','mountain']){
   const selected=rows.filter(r=>(r.district<=8?'regional':'mountain')===electorate);
   src.files.push({year:1994,office:'council',electorate,folder:'1994 Yilan official council register '+electorate,records:selected.map(r=>['宜蘭縣',r.district,r.number,r.name,r.elected,r.elected?'是':'否',r.votes]),candidateSource:{url:a.sourceUrl},baseSource:{url:a.sourceUrl},reviewed:a});
  }
 }
 const groups=new Map();
 for(const f of src.files){const k=[f.year,f.office].join('|');if(!groups.has(k))groups.set(k,[]);groups.get(k).push(f)}
 for(const [k,files] of groups){
  const [year,office]=k.split('|'),y=Number(year);
  if(files.some(f=>f.error)){results.push({year:y,office,error:'Incomplete source file group; skipped',files:files.filter(f=>f.error).map(f=>f.folder)});continue}
  const snapshot=y===2022?L.reconcile2022Council(read('assets/history-2022.json'),read('assets/history-council-districts-2022.json'),norm):await L.loadCycle(y,office,fetcher);
  const electionIds=new Set(snapshot.elections.filter(e=>e.office===office&&Number(e.year)===y).map(e=>e.election_id));
  const all=snapshot.contests.filter(d=>electionIds.has(d.election_id));
  const counties=new Map();
  for(const f of files)for(const r of f.records){const county=countyKey(r[0],y);if(!counties.has(county))counties.set(county,[]);counties.get(county).push({electorate:f.electorate,district:r[1],number:r[2],name:r[3],elected:r[4],rawMark:r[5]??null,votes:r[6]??null,source:f.folder})}
  for(const [county,rows] of counties){
   const ds=all.filter(d=>countyKey(d.county_name,y)===county),dids=new Set(ds.map(d=>d.contest_id)),cs=snapshot.candidacies.filter(c=>dids.has(c.contest_id));
   let scopedProofs=proofs;
   if(y===1998&&office==='council'&&county==='金门县'){
    const k=require('./apply_1998_kinmen_winner_reconciliation.cjs').verify(ds,cs);
    if(k.valid)scopedProofs=[...proofs,{year:1998,office,county,electorate:'regional',district:1,number:26,name:'歐陽彥木',registerWinner:true,certifiedWinner:false,votes:861,source:'https://cabkc.kinmen.gov.tw/uploads/files/202304/ddcac480-e969-4887-89bb-91898049b65e.pdf#page=158',report:'sources/history-1998-kinmen-winner-reconciliation-20261202.json',method:'Full 44-person original register and exact 16-person county chronicle / tally winner match',countyWinnerBallots:k.winners}];
   }
   const r=matchCounty(rows,ds,cs,office,{year:y,county,proofs:scopedProofs,followups}),key=[y,office,county].join('|'),old=entries.get(key)||{};
   const incompatible=old.referenceOnly!==true&&((Number.isSafeInteger(old.expectedCandidates)&&old.expectedCandidates!==r.expectedCandidates)||(Number.isSafeInteger(old.expectedContests)&&old.expectedContests!==r.expectedContests));
   const conflict=old.sourceConflict===true;
   const previouslyVerified=old.rosterVerified===true;
   const eligible=r.complete&&!incompatible&&!conflict;
   results.push({year:y,office,county,eligible,previouslyVerified,incompatible,conflict,...r});
   if(!eligible||previouslyVerified)continue;
   const selected=files.filter(f=>rows.some(row=>row.source===f.folder));
   const links=[...new Set([old.source,...selected.flatMap(f=>[f.candidateSource.url,f.baseSource.url]),...[...r.adjudications,...r.nameAdjudications].flatMap(x=>[x.proof.source,x.proof.tallySource?.url,...(x.proof.nccu||[]).map(n=>n.source)])].filter(Boolean))].join('；');
   entries.set(key,{...old,year:y,office,county,expectedCandidates:r.expectedCandidates,expectedContests:r.expectedContests,candidateIds:r.candidateIds,contestIds:r.contestIds,rosterVerified:true,referenceOnly:false,source:links,rosterVerificationReport:reportPath,note:[old.note,selected.some(f=>f.reviewed)?'原始清册／县志逐人核对选区、号次、姓名、得票及当选；原表党籍空白不视为核实无党籍。':'中选会原始候选人名录公开镜像逐选区、号次、姓名及当选标记核对；并非独立得票、党籍、身份、边界认证。'].filter(Boolean).join('；')});
  }
 }
 const summary={counties:results.filter(r=>r.county).length,matched:results.filter(r=>r.complete).length,newRosters:results.filter(r=>r.eligible&&!r.previouslyVerified).length,newCandidateRecords:results.filter(r=>r.eligible&&!r.previouslyVerified).reduce((n,r)=>n+r.expectedCandidates,0),skippedGroups:results.filter(r=>r.error).length};
 evidence.entries=[...entries.values()];fs.writeFileSync(path.join(root,'reports/coverage-evidence-v2.json'),JSON.stringify(evidence,null,2)+'\n');
 fs.writeFileSync(path.join(root,reportPath),JSON.stringify({schemaVersion:1,source:sourcePath,scope:src.scope,summary,results},null,2)+'\n');
 console.log('LOCAL_ORIGINAL_ROSTERS '+JSON.stringify(summary));
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={matchCounty};
