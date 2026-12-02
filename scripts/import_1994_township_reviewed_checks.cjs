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
   const c=m[0],adjudicated=party===null&&f.county==='宜蘭縣'&&p.pdfPage===1&&p.rows.some(row=>row[5]!==null)&&c.party_recommendation_evidence?.interpretation==='official_mixed_page_blank_means_no_party_recommendation',partyExpected=adjudicated?'无党籍':party===null?null:party==='無'?'无党籍':norm(party);
   if(party===null)blank.push({id:c.candidacy_id,name:c.candidate_name,currentParty:c.party_name});
   const expected=partyExpected===null?votes:[partyExpected,gender,votes,elected===1];
   const actual=partyExpected===null?c.votes:[c.party_name,c.gender,c.votes,c.elected_official];
   if(JSON.stringify(expected)!==JSON.stringify(actual)){failures.push({row:r,actual});continue;}
   // Name-only legacy check API: add checks only for names unique within county.
   if(cs.filter(x=>norm(x.candidate_name)===norm(name)).length!==1){failures.push({row:r,reason:'nonunique name for legacy check'});continue;}
   check.push({year:1994,office:'township',county:f.county,kind:(partyExpected===null?'candidate_votes:':'candidate_record:')+c.candidate_name,electorate:'regional',expected,source:f.sourceUrl+'#page='+p.pdfPage,report,label:town+' '+number+'号 '+c.candidate_name+'：原始清册'+(partyExpected===null?'得票核对（党籍原表空白）':'政党、性别、票数、当选核对'),contest_id:c.contest_id,note:f.note});
  }
  ev.verifiedChecks.push(...check);
  results.push({county:f.county,source:f.sourceUrl,expectedCandidates:f.totalCandidates,expectedContests:f.totalContests,actualCandidates:cs.length,actualContests:ds.length,checked:check.length,blankParty:blank,failures,observedCountyNames:[...new Set(all.map(d=>d.county_name))]});
 }
 fs.writeFileSync(path.join(root,'reports/coverage-evidence-v2.json'),JSON.stringify(ev,null,2)+'\n');
 fs.writeFileSync(path.join(root,report),JSON.stringify({source,results},null,2)+'\n');
 console.log('REVIEWED_TOWNSHIP '+JSON.stringify(results.map(r=>({...r,blankParty:r.blankParty.length}))));
}
main().catch(e=>{console.error(e);process.exitCode=1});
