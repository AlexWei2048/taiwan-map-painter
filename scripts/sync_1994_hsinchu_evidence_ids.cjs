'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),L=require('../history-local.js');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const fetcher=async p=>({ok:true,json:async()=>read(p.split('?')[0])});
(async()=>{
 const p='reports/coverage-evidence-v2.json',e=read(p),shard=await L.loadCycle(1994,'council',fetcher);
 const ds=shard.contests.filter(d=>d.election_id==='1994-council-counties'&&d.county_name==='新竹县'),cs=shard.candidacies.filter(c=>ds.some(d=>d.contest_id===c.contest_id));
 const oldReport='reports/1994-hsinchu-council-gazette-crosscheck-20261201.json',proof=read(oldReport);
 assert.equal(ds.length,8);assert.equal(cs.length,61);
 const entry=e.entries.filter(x=>x.year===1994&&x.office==='council'&&x.county==='新竹县');assert.equal(entry.length,1);
 const a=entry[0];assert.equal(a.rosterVerificationReport,oldReport);assert.equal(a.rosterVerified,true);
 const map=id=>id.replace(/^1994-council-counties:新竹县:regional:第([78])选举区(?=:|$)/,'1994-council-counties:新竹县:mountain:第$1选举区');
 a.contestIds=a.contestIds.map(map);a.candidateIds=a.candidateIds.map(map);
 assert.deepEqual([...a.contestIds].sort(),ds.map(d=>d.contest_id).sort());assert.deepEqual([...a.candidateIds].sort(),cs.map(c=>c.candidacy_id).sort());
 const checks=e.verifiedChecks.filter(c=>c.report===oldReport);assert.equal(checks.length,61);
 for(const c of checks){c.contest_id=map(c.contest_id);const actual=cs.find(x=>x.contest_id===c.contest_id&&Number(x.ballot_number)===c.ballotNumber);assert.ok(actual);assert.deepEqual([actual.party_name,actual.gender,actual.votes,actual.elected_official],c.expected);}
 assert.equal(proof.totals.candidates,61);
 fs.writeFileSync(p,JSON.stringify(e,null,2)+'\n');
 console.log('Mapped two contest IDs and four candidate IDs; existing 61 checks unchanged in value; no new roster verification.');
})().catch(e=>{console.error(e);process.exitCode=1});
