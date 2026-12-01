'use strict';
// Import independently transcribed returns. Never copy expected fields from the live snapshot.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),L=require('../history-local.js'),C=require('../history-coverage.js');
const convert=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const norm=s=>convert(String(s??'').normalize('NFKC')).replaceAll('臺','台');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const fetcher=async p=>({ok:true,json:async()=>read(p.split('?')[0])});
const aliases={'吴参宝':'吴叁宝','庄干槿':'庄乾槿'}; // Explicitly retained in the original Taipei transcription report.
const identity=s=>aliases[norm(s)]||norm(s);
const party=s=>!s||s==='無'||norm(s).startsWith('无党籍')?'无党籍':norm(s);
async function importChecks(){
 const evidence=read('reports/coverage-evidence-v2.json'),snapshot=await L.loadCycle(1994,'council',fetcher);
 const reports=['reports/1994-taipei-council-official-results-crosscheck-20261201.json','reports/1994-kaohsiung-council-official-results-crosscheck-20261201.json','reports/1994-hsinchu-council-gazette-crosscheck-20261201.json'];
 let records=0;
 for(const file of reports){
  const source=read(file),county=norm(source.county),ds=snapshot.contests.filter(d=>d.election_id==='1994-council-counties'&&d.county_name===county);
  const cs=snapshot.candidacies.filter(c=>ds.some(d=>d.contest_id===c.contest_id));
  assert.equal(ds.length,source.totals.contests);assert.equal(cs.length,source.totals.candidates);
  const matched=[],checks=[];
  for(const district of source.records){
   const d=ds.find(d=>d.district_number===district.district);assert.ok(d);
   const candidates=cs.filter(c=>c.contest_id===d.contest_id);assert.equal(candidates.length,district.candidates.length);
   for(const [number,name,votes,p,gender,elected] of district.candidates){
    const c=candidates.find(c=>Number(c.ballot_number)===number);assert.ok(c);
    assert.equal(identity(source.nameVariants?.[name]||name),c.candidate_name,county+' '+district.district+' '+number);
    const expected=[party(p),gender,votes,elected];
    assert.deepEqual([c.party_name,c.gender,c.votes,c.elected_official],expected);
    matched.push(c.candidacy_id);
    checks.push({year:1994,office:'council',county,kind:'candidate_record:'+c.candidate_name,
     label:'第'+district.district+'区 '+number+'号 '+norm(name)+'：'+(source.sourceLabel||'原始清册')+'党籍／性别／得票／当选',
     expected,source:source.sourceUrl+'#page='+(district.candidatePdfPages?.[String(number)]||district.pdfPages[0]),report:file,
     originalName:name,ballotNumber:number,contest_id:d.contest_id,
     note:(source.sourceLabel||'独立原件转录')+'，按县市、选区、号次和姓名匹配；现任身份、乡镇明细和历史边界另行核验。'+(source.nameVariants?.[name]||identity(name)!==norm(name)?'姓名异文按原报告保留，未改原档。':'')});
   }
  }
  assert.equal(new Set(matched).size,source.totals.candidates);
  assert.equal(source.records.flatMap(d=>d.candidates).filter(c=>c[5]).length,source.totals.elected);
  assert.equal(source.records.flatMap(d=>d.candidates).reduce((n,c)=>n+c[2],0),source.totals.votes);
  const key=e=>e.year===1994&&e.office==='council'&&C.countyKey(norm(e.county),1994)===C.countyKey(county,1994);
  const old=evidence.entries.find(key)||{};
  const entry={...old,year:1994,office:'council',county,expectedContests:source.totals.contests,expectedCandidates:source.totals.candidates,
   contestIds:ds.map(d=>d.contest_id),candidateIds:matched,rosterVerified:true,referenceOnly:false,sourceVerified:true,
   source:source.sourceUrl,rosterVerificationReport:file,
   note:(source.sourceLabel||'当届官方原始清册')+'已按选区、号次、姓名匹配全部'+matched.length+'人；党籍、性别、得票及当选逐项核对。原表无现任栏；乡镇票表和历史边界仍独立检查。'};
  evidence.entries=evidence.entries.filter(e=>!key(e));evidence.entries.push(entry);
  // Re-running replaces only this report's checks; all other evidence survives.
  evidence.verifiedChecks=evidence.verifiedChecks.filter(e=>e.report!==file);
  evidence.verifiedChecks.push(...checks);records+=checks.length;
 }
 const result=C.analyze(snapshot,'council',norm,{evidence});
 for(const file of reports){
  const checks=result.all.verificationChecks.filter(c=>c.report===file);
  assert.equal(checks.length,read(file).totals.candidates);
  assert.ok(checks.every(c=>c.passed),JSON.stringify(checks.filter(c=>!c.passed)));
 }
 evidence.verificationUpdated='2026-12-01';
 fs.writeFileSync(path.join(root,'reports/coverage-evidence-v2.json'),JSON.stringify(evidence,null,2)+'\n');
 console.log(JSON.stringify({sourceTables:reports.length,independentlyMatchedCandidates:records}));
}
if(require.main===module)importChecks().catch(e=>{console.error(e);process.exitCode=1});
module.exports={importChecks};
