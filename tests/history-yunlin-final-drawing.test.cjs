'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const L=require('../history-local.js'),C=require('../history-coverage.js');
const convert=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const norm=s=>convert(String(s??'').normalize('NFKC')).replaceAll('臺','台');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
const evidencePath='sources/history-1994-yunlin-district6-recount-20261202.json';
test('1994 Yunlin district 6 clearly separates the first return and final drawing',async()=>{
 const proof=read(evidencePath);
 const final=proof.finalReproclamation;
 assert.deepEqual([final.electionYear,final.proclaimed,final.winner.name,final.winner.recountVotes,final.other.name,final.other.recountVotes],
  [1994,'1998-02-13','許振明',6448,'徐忠徹',6448]);
 assert.equal(final.completeAmendedReturnObtained,false);
 assert.match(proof.sources[final.winnerSourceIndex].url,/#page=12$/);
 const snapshot=await L.loadCycle(1994,'council',async p=>({ok:true,json:async()=>read(p.split('?')[0])}));
 const original=snapshot.candidacies.filter(x=>x.contest_id===final.contestId);
 assert.deepEqual(original.filter(x=>[4,10].includes(Number(x.ballot_number))).map(x=>[Number(x.ballot_number),x.votes,x.elected_official]).sort((a,b)=>a[0]-b[0]),
  [[4,6448,false],[10,6449,true]]);
 assert.equal(original.reduce((s,x)=>s+x.votes,0),snapshot.contests.find(x=>x.contest_id===final.contestId).valid_votes);
 assert.equal(original.filter(x=>x.elected_official).length,7);
 const evidence=read('reports/coverage-evidence-v2.json');
 const county=C.analyze(snapshot,'council',norm,{evidence}).counties.find(x=>x.county==='云林县');
 assert.equal(county.sourceConflictDeclared,true,'the complete revised returns are still lacking');
 assert.equal(county.rosterVerified,false);
 assert.match(county.sourceConflictNote,/初次开票公告.*许振明抽签取得末席.*1998-02-13.*全区修订票表/);
 assert.doesNotMatch(county.sourceConflictNote,/尚缺最终抽签/);
 const checks=county.verificationChecks.filter(x=>x.report===evidencePath);
 assert.equal(checks.length,2);
 assert.ok(checks.every(x=>x.passed));
});
