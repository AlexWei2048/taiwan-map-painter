'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const L=require('../history-local.js'),C=require('../history-coverage.js');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
const norm=x=>String(x??'').replaceAll('臺','台');
test('1998 Jianshi audit retains the original and court count as separate versions',async()=>{
 const p=read('sources/history-1998-jianshi-township-recount-20261204.json');
 const data=await L.loadCycle(1998,'township',async p=>({ok:true,json:async()=>read(p.split('?')[0])}));
 const orig=data.candidacies.filter(c=>c.contest_id===p.contestId).map(c=>[Number(c.ballot_number),c.votes,c.elected_official]);
 assert.deepEqual(orig,[[1,1424,true],[2,935,false],[3,1422,false]]);
 assert.deepEqual(p.courtRevision.ballotVotes,[[1,1422],[2,931],[3,1423]]);
 assert.equal(p.successorEvidence.number,3);assert.equal(p.reproclamationDate,null);
 const byCounty=C.analyze(data,'township',norm,{evidence:read('reports/coverage-evidence-v2.json')});
 const b=byCounty.counties.find(x=>x.county==='新竹县');
 assert.equal(b.sourceConflictDeclared,true);
 assert.equal(b.verificationStatus,'conflict');
 assert.match(b.sourceConflictNote,/江瑞乾1423票.*县志第13届列江瑞乾.*重行公告日期、原件及全乡修订票券统计待查/);
});
