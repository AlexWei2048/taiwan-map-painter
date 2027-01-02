'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../history-coverage.js'),G=require('../history-legislative.js'),T=require('../history-legislative-turnout.js'),N=require('../candidate-name-normalization.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const base='sources/history-expansion/research/2012-new-taipei-city-legislative-four-ballots-source/',path=base+'evidence.json',proof=require('../'+path),e=require('../reports/coverage-evidence-v2.json'),raw=require('../assets/history-legislative-2012.json'),turn=require('../assets/history-legislative-turnout-2012.json'),id='legislative:2012:regional:新北市:新北市第03选区:1:李乾龙',expected=[id,'李乾龙','1','中国国民党','男',false,false,94634];
const fetcher=async p=>p.includes('history-legislative-2012.json')?{ok:true,json:async()=>structuredClone(raw)}:p.includes('history-legislative-turnout-2012.json')?{ok:true,json:async()=>structuredClone(turn)}:p.includes(path)?{ok:true,json:async()=>structuredClone(proof)}:{ok:false};
const check=(snapshot,opts)=>C.analyze(snapshot,'legislative',norm,opts).counties.flatMap(c=>c.verificationChecks||[]).find(c=>c.kind==='candidate_records'&&c.label==='2012新北十二区域选区候选人正式来源复验');
test('2012 New Taipei D03 ballot 1 preserved exact original glyph under production audit OpenCC; no raw or identity rewrite',async()=>{
 const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),q=proof.counties['新北市'],p=q.regionalDistricts['03'].candidates[0];
 A.deepEqual(p,[id,'李乾龙','李乾龍','1','中国国民党','中國國民黨','男',false,false,94634]);A.equal(q.regionalDistricts['03'].officialOrder[0],'李乾龍');
 const tv=fs.readFileSync(base+q.regionalTaiwanVotes.file),nccu=fs.readFileSync(base+'nccu.html');A.equal(sha(tv),q.regionalTaiwanVotes.sha256);A.equal(sha(nccu),proof.nccu.candidateSha256);
 const localRows=tv.toString('utf8').split(/\r?\n/).map(r=>r.split(',')).filter(r=>r[5]==='新北市第03選區'&&r[6]==='1');A.equal(localRows.length,103);A.ok(localRows.every(r=>r[7]==='李乾龍'&&r[8]==='中國國民黨'));A.equal(localRows.reduce((n,r)=>n+Number(r[9]),0),94634);
 const nccuRow=nccu.toString('utf8').split(/<tr>/i).find(r=>r.includes('&#26446;&#20094;&#40845;'));A.ok(nccuRow&&nccuRow.includes('>01</td>')&&nccuRow.includes('>94634</td>'));
 const c=raw.candidacies.find(x=>x.candidacy_id===id),rows=raw.rows.filter(x=>x.electorate==='regional'&&x.district==='新北市第03选区'&&x.number==='1');
 A.equal(c.candidate_name,'李乾龙');A.equal(c.votes,94634);A.ok(rows.length&&rows.every(x=>x.name==='李乾龙'&&x.candidate==='李乾龙'));A.equal(N.convert('李乾龍',norm),'李乾龙');A.equal(norm('李乾龙'),'李干龙');A.equal(norm('乾燥'),'干燥');
 const s=structuredClone(raw),m=require('../assets/history-legislative-candidates.js')['2012'].candidates;s.candidacies=s.candidacies.map(c=>m[c.candidacy_id]?{...c,gender:m[c.candidacy_id][0],incumbent_at_election:m[c.candidacy_id][1]}:c);const before=JSON.stringify(s),opts=await C.prepareOptions(s,'legislative',{turnout:turn,evidence:e,fetcher});
 const v=check(s,opts);A.ok(v?.passed);A.equal(v.expected.length,46);A.deepEqual(v.actual,v.expected);A.deepEqual(v.actual.find(r=>r[0]===id),expected);
 for(const change of [x=>x.candidate_name='李干龙',x=>x.candidate_name_official='李干龍',x=>x.candidacy_id='other-id',x=>x.contest_id='legislative:2012:regional:新北市:新北市第04选区',x=>x.ballot_number='2',x=>x.votes++,x=>x.gender='女']){
  const wrong=structuredClone(s);change(wrong.candidacies.find(x=>x.candidacy_id===id));const observed=check(wrong,opts);A.equal(observed.passed,false);A.notDeepEqual(observed.expected,observed.actual);
 }
 const different=structuredClone(s);different.candidacies.find(x=>x.contest_id===c.contest_id&&x.candidacy_id!==id).candidate_name='李乾龙';A.equal(check(different,opts).passed,false);
 A.equal(JSON.stringify(s),before);
});
