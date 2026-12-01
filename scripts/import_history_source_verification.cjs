'use strict';
// Import only independently matched complete rosters. A matching vote total is
// never used to manufacture an expected roster, identity field or boundary.
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const C=require('../history-coverage.js'),evidence=read('reports/coverage-evidence-v2.json');
const key=e=>[e.year,e.office,C.countyKey(e.county,e.year)].join('|');
const entries=new Map(evidence.entries.map(e=>[key(e),e]));
const checkKey=e=>[e.year,e.office,e.county,e.kind].join('|');
const checks=new Map((evidence.verifiedChecks||[]).map(e=>[checkKey(e),e]));
const presidential=read('reports/presidential-nccu-county-verification-20261201.json');
for(const e of presidential.verifiedChecks)checks.set(checkKey(e),e);
const report=read('reports/nccu-candidate-roster-verification-20261201.json');
let rosters=0,records=0;
for(const r of report.results){
 if(!r.rosterMatches)continue;
 const existing=entries.get(key(r))||{},source=r.sources.join('；');
 const entry={...existing,year:r.year,office:r.office,county:r.county,
  expectedContests:r.contestIds.length,expectedCandidates:r.candidateIds.length,
  contestIds:r.contestIds,candidateIds:r.candidateIds,rosterVerified:true,referenceOnly:false,
  source,rosterVerificationReport:'reports/nccu-candidate-roster-verification-20261201.json',
  note:'政大当届完整县市名录已按县市、选区、姓名及号次逐人匹配。'+
   (r.recordsMatch?'已逐人核对姓名、号次、政党、性别、当届现任、当选及得票。':'候选资料部分字段与该来源存在差异，保留原资料；差异及来源详见逐人核验报告。')+
   '乡镇明细、投票统计及历史边界另行核验。'};
 entries.set(key(r),entry);rosters++;
 if(r.recordsMatch){
  const check={year:r.year,office:r.office,county:r.county,kind:'candidate_records',
   label:'完整名录与七项候选资料逐人核对',expected:r.records.map(x=>[x.id,...x.expected]),source,
   note:'逐人比较姓名、号次、政党、性别、当届现任、当选及得票；不替代乡镇票表、统计及历史边界核验。'};
  checks.set(checkKey(check),check);records++;
 }
}
evidence.entries=[...entries.values()];evidence.verifiedChecks=[...checks.values()];
evidence.verificationUpdated='2026-12-01';
fs.writeFileSync(path.join(root,'reports/coverage-evidence-v2.json'),JSON.stringify(evidence,null,2)+'\n');
console.log(JSON.stringify({rosters,completeRecordChecks:records,presidentialChecks:presidential.verifiedChecks.length}));
