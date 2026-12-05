'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),A=require('../history-special-by-election.js'),H=require('../history-coverage.js');
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p),'utf8'))});
test('special provincial by-elections preserve incomplete stats and cross-county scope',async()=>{
 const r=await A.load('provincial-council',H,fetcher);assert.equal(r.length,2);
 const y=r.find(x=>x.year===1998),s=r.find(x=>x.year===1996);
 assert.equal(y.townVotes.length,12);assert.equal(y.candidates.length,2);assert.equal(y.statistics.valid_votes,199292);assert(y.closed);
 assert.equal(s.county,null);assert.equal(s.townVotes.length,0);assert.equal(s.candidates.length,2);assert(s.candidates.every(x=>x.votes===null&&x.share===null));assert.equal(s.candidates.filter(x=>x.elected===true).length,1);
});
test('assembly archives do not certify secondary returns or fill missing candidate rows',async()=>{
 const r=await A.load('national-assembly',H,fetcher);assert.equal(r.length,5);assert.equal(r.flatMap(x=>x.candidates).length,10);
 assert.equal(r.find(x=>x.year===1993).candidates.length,0);assert(r.find(x=>x.year===1998).candidates.every(x=>x.elected===null&&x.reportedElected===true));
 assert.equal(r.filter(x=>x.year===1999).flatMap(x=>x.candidates).filter(x=>x.elected===true).length,4);
 assert.equal(r.find(x=>x.county==='金門縣').statistics.registered_voters,null);
 const csv=A.csv(r);assert(csv.includes('1993-10-02'));assert(csv.includes('表列待核'));assert(csv.includes('建國黨'));assert(csv.includes('資料狀態')||csv.includes('资料状态'));
});
