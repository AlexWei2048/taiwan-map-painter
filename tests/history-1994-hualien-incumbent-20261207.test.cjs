'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),L=require('../history-local.js');
const read=async p=>JSON.parse(await fs.readFile(path.join(__dirname,'..',p.split('?')[0]),'utf8')),fetcher=async p=>({ok:true,json:()=>read(p)});
test('1994 Hualien incumbent and name variant evidence leaves all candidate votes and winners intact',async()=>{
 const raw=await read('assets/history-local-1994-council.json'),out=L.applyHualien1994CouncilEvidence(raw);
 const d=out.districts.find(d=>d.county==='花蓮縣'&&d.number===5);
 a.equal(d.incumbent_sources[2].value,true);a.equal(d.name_sources[2].variant,'曾玉蘭');
 a.deepEqual(out.districts.map(d=>d.candidates),raw.districts.map(d=>d.candidates));
 a.deepEqual(L.applyHualien1994CouncilEvidence(out),out);
 const s=await L.loadCycle(1994,'council',fetcher),c=s.candidacies.find(c=>c.candidacy_id==='1994-council-counties:花莲县:plains:第5选举区:2');
 a.equal(c.incumbent_at_election,true);a.equal(c.votes,1618);a.equal(c.elected_official,true);a.equal(c.candidate_name_official,'曾玉霞');a.equal(c.name_source.variant,'曾玉蘭');
});
