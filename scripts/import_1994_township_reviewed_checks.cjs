'use strict';
// Independent page-transcribed register checks. Only reviewed mixed official pages authorize blank-to-independent.
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..');
const L=require('../history-local.js'),C=require('../history-coverage.js');
const convert=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const norm=v=>convert(String(v??'').normalize('NFKC')).replaceAll('臺','台').trim();
const county=v=>C.countyKey(norm(v),1994);
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const source='sources/history-1994-township-reviewed-registers-20261202.json',report='reports/1994-township-reviewed-register-verification-20261202.json';
async function main(){
 const a=read(source),ev=read('reports/coverage-evidence-v2.json'),fetcher=async p=>({ok:true,json:async()=>read(p.split('?')[0])}),snapshot=await L.loadCycle(1994,'township',fetcher),ids=new Set(snapshot.elections.filter(e=>e.office==='township').map(e=>e.election_id)),results=[];
 const all=snapshot.contests.filter(d=>ids.has(d.election_id));
 ev.verifiedChecks=ev.verifiedChecks.filter(x=>x.report!==report);
 for(const f of a.counties){
  const ds=all.filter(d=>county(d.county_name)===county(f.county)),cs=snapshot.candidacies.filter(c=>ds.some(d=>d.contest_id===c.contest_id)),check=[],failures=[],blank=[];
  for(const p of f.pages)for(const r of p.rows){
   const [town,number,name,votes,elected,party,gender]=r;
   const d=ds.filter(d=>C.canonicalTown(norm(d.district_name))===C.canonicalTown(norm(town)));
   const m=cs.filter(c=>d.length===1&&c.contest_id===d[0].contest_id&&Number(c.ballot_number)===number&&norm(c.candidate_name)===norm(name));
   if(m.length!==1||m[0].votes!==votes||m[0].elected_official!==(elected===1)){failures.push({row:r,actual:m.map(c=>[c.candidacy_id,c.votes,c.elected_official])});continue;}
   const c=m[0],mixedOfficialPage=party===null&&p.rows.some(row=>row[5]!==null&&row[5]!=='無'&&row[5]!=='無黨籍')&&((f.county==='宜蘭縣'&&p.pdfPage===1&&c.party_recommendation_evidence?.interpretation==='official_mixed_page_blank_means_no_party_recommendation')||(f.county==='高雄縣'&&f.sourceUrl==='https://web.cec.gov.tw/api/file/76759c27-9c79-446a-9cd1-f8f50e658e06.pdf'&&f.sourceSha256==='4205b6f4fb54dd1537eb08ca40c58dce7a7a87a3aaf42c4f3fa7448f9de39f30'&&[1,2,3].includes(p.pdfPage))),partyExpected=mixedOfficialPage?'无党籍':party===null?null:party==='無'?'无党籍':norm(party);
   if(party===null)blank.push({id:c.candidacy_id,name:c.candidate_name,currentParty:c.party_name});
   const expected=partyExpected===null?votes:[partyExpected,gender,votes,elected===1];
   const actual=partyExpected===null?c.votes:[c.party_name,c.gender,c.votes,c.elected_official];
   if(JSON.stringify(expected)!==JSON.stringify(actual)){failures.push({row:r,actual});continue;}
   // Name-only legacy check API: add checks only for names unique within county.
   if(cs.filter(x=>norm(x.candidate_name)===norm(name)).length!==1){failures.push({row:r,reason:'nonunique name for legacy check'});continue;}
   check.push({year:1994,office:'township',county:f.county,kind:(partyExpected===null?'candidate_votes:':'candidate_record:')+c.candidate_name,electorate:'regional',expected,source:f.sourceUrl+'#page='+p.pdfPage,report,label:town+' '+number+'号 '+c.candidate_name+'：原始清册'+(partyExpected===null?'得票核对（党籍原表空白）':'政党、性别、票数、当选核对'),contest_id:c.contest_id,note:f.note,...(mixedOfficialPage?{printedParty:null,partyInterpretation:'official_mixed_page_blank_means_no_party_recommendation'}:{})});
  }
  ev.verifiedChecks.push(...check);
  if(['高雄縣','宜蘭縣'].includes(f.county)){const entry=ev.entries.find(x=>x.year===1994&&x.office==='township'&&county(x.county)===county(f.county));if(!entry)throw Error('Missing coverage entry '+f.county);entry.note=entry.note.replace('原表党籍空白不视为核实无党籍。','当届官方混合页空白推荐政党经原图核实，按无党籍记载；无完整原件或无法辨识的空白仍保留未知。');}
  results.push({county:f.county,source:f.sourceUrl,expectedCandidates:f.totalCandidates,expectedContests:f.totalContests,actualCandidates:cs.length,actualContests:ds.length,checked:check.length,blankParty:blank,failures,observedCountyNames:[...new Set(all.map(d=>d.county_name))]});
 }
 fs.writeFileSync(path.join(root,'reports/coverage-evidence-v2.json'),JSON.stringify(ev,null,2)+'\n');
 fs.writeFileSync(path.join(root,report),JSON.stringify({source,results},null,2)+'\n');
 console.log('REVIEWED_TOWNSHIP '+JSON.stringify(results.map(r=>({...r,blankParty:r.blankParty.length}))));
}
main().catch(e=>{console.error(e);process.exitCode=1});
