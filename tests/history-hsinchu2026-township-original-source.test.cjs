const A=require('node:assert/strict'),C=require('../history-coverage.js'),raw=require('../assets/history-2026.json'),ev=require('../reports/coverage-evidence-v2.json'),path='sources/history-expansion/research/2026-hsinchu-county-township-original/proof.json',p=require('../'+path);
const clone=v=>structuredClone(v),entry=o=>o.evidence.entries.find(x=>x.year===2026&&x.office==='township'&&x.county==='新竹县'),services=q=>({evidence:clone(ev),fetcher:async f=>({ok:f===path&&!!q,json:async()=>q})});
require('node:test')('Hsinchu exact source only and fail-closed gates',async()=>{
 const before=await C.prepareOptions(raw,'township',services(null)),after=await C.prepareOptions(raw,'township',services(p));A.notEqual(entry(before).sourceVerified,true);A.equal(entry(after).sourceVerified,true);
 A.deepEqual(after.evidence.entries.filter((x,i)=>JSON.stringify(x)!==JSON.stringify(before.evidence.entries[i])).map(x=>[x.year,x.office,x.county]),[[2026,'township','新竹县']]);
 const checks=after.evidence.verifiedChecks.filter(x=>x.report===path);A.deepEqual(checks.map(x=>[x.kind,x.expected.length]),[['candidate_records',31],['township_district_profiles',13]]);
 A.deepEqual(after.evidence.verifiedChecks.filter(x=>x.report!==path),before.evidence.verifiedChecks);
 const row=C.analyze(raw,'township',undefined,after).counties.find(x=>x.county==='新竹县');A.ok(row.verificationChecks.filter(x=>x.report===path).every(x=>x.passed));A.deepEqual(row.evidenceDimensions,{roster:true,source:true,geography:false,boundary:false});
 for(const mutate of [q=>q.candidateRows[0].votes++,q=>q.candidateRows[0].incumbent=true,q=>q.districts[0].stats[0]++,q=>q.td[2].rows.splice(1,1),q=>q.oldStationProof.sha256='x',q=>q.winningNotice.winners.pop(),q=>q.geographyVerified=true]){const q=clone(p);mutate(q);A.notEqual(entry(await C.prepareOptions(raw,'township',services(q))).sourceVerified,true);}
 for(const mutate of [r=>r.candidacies.find(c=>c.contest_id==='township:10004:10004010').votes++,r=>r.candidacies.find(c=>c.contest_id==='township:10004:10004010').incumbent_at_election=true,r=>r.contests.find(c=>c.contest_id==='township:10004:10004010').invalid_votes++,r=>r.contests.find(c=>c.contest_id==='township:10004:10004010').seats=2]){const r=clone(raw);mutate(r);A.notEqual(entry(await C.prepareOptions(r,'township',services(p))).sourceVerified,true);}
 console.log('positive exact one entry + two checks; seven proof and four raw negative gates passed; evidence dimensions exact');
});

const fs=require('node:fs'),crypto=require('node:crypto'),zlib=require('node:zlib');
require('node:test')('Hsinchu official files and exact station/village rollup',()=>{
 const h=b=>crypto.createHash('sha256').update(b).digest('hex'),source=fs.readFileSync(p.candidateSource.path);A.equal(h(source),p.candidateSource.sha256);A.equal(source.length,p.candidateSource.bytes);
 const direct=JSON.parse(source)['10_004_00_000_0000'];A.equal(direct.length,31);A.equal(direct.filter(x=>x.is_current==='Y').length,7);
 for(const x of [p.sd,...p.td]){const b=fs.readFileSync(x.file);A.equal(h(b),x.sha256);A.equal(b.length,x.bytes);}
 const q=p.oldStationProof,ob=fs.readFileSync(q.file),vb=fs.readFileSync(q.villageFile);A.equal(h(ob),q.sha256);A.equal(h(vb),q.villageSha256);A.equal(h(fs.readFileSync(q.crosscheckFile)),q.crosscheckSha256);A.equal(h(fs.readFileSync(q.manifestFile)),q.manifestSha256);
 const old=JSON.parse(zlib.gunzipSync(ob)),villages=JSON.parse(zlib.gunzipSync(vb));A.equal(old.length,492);A.equal(villages.length,193);A.equal(old.reduce((n,x)=>n+Object.keys(x.candidateVotes).length,0),1206);A.equal(p.winningNotice.winners.length,13);
 for(const d of p.districts){for(const dataset of [old,villages]){const rows=dataset.filter(x=>x.contestId===d.contestId);A.deepEqual(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>rows.reduce((n,x)=>n+x.statistics[k],0)),d.stats);for(const c of p.candidateRows.filter(c=>c.contestId===d.contestId)){A.equal(rows.reduce((n,x)=>n+x.candidateVotes[c.id],0),c.votes);const a=direct.find(x=>x.area_name===d.town&&x.cand_no===c.ballot);A.equal(a.cand_name,c.name);A.equal(a.ticket_num,c.votes);A.equal(a.is_current,c.originalCurrent);A.equal(a.is_victor==='*',c.elected);}}}
});
