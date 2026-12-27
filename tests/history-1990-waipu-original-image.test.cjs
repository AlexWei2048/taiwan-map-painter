'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const coverage=require('../history-coverage.js'),root=path.join(__dirname,'..');
const profilePath='sources/history-expansion/research/1990-waipu-township-returns/reviewed-profile.json';
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const fetcher=(profile)=>async p=>({ok:true,json:async()=>p===profilePath?JSON.parse(JSON.stringify(profile)):read(p)});
test('1990 Waipu image verifies the printed 87.46 and same-office nonincumbent without promoting missing fields',async()=>{
 const p=read(profilePath);assert.equal(p.printedTurnout,87.46);assert.equal(p.priorTranscription.printedTurnout,87.94);assert.equal(p.incumbent,false);assert.equal(p.otherCandidate,null);assert.equal(p.formalNomination,null);assert.equal(p.ballotNumber,null);
 const out=await coverage.loadEarlyLocalCoverage('township',1990,undefined,fetcher(p)),c=out.counties.find(x=>x.county==='原台中县');
 assert.equal(c.status,'partial_verified');assert.equal(c.candidates,0);assert.deepEqual(c.centralEarlySections.find(x=>x.title==='1990外埔乡长投票概况（乡志原图）').rows[0].slice(2),[7779,2,16359,14308,14003,305,'87.46%','87.46%','否']);
 assert.equal(c.metrics.find(x=>x.label==='外埔乡志投票日非现任依据').complete,1);
 for(const f of ['candidate_results','town_turnout','party','gender','incumbent_at_election'])assert(c.earlyAuditGaps.some(x=>x.field===f),f);
 const council=await coverage.loadEarlyLocalCoverage('council',1990,undefined,fetcher(p)),d=council.counties.find(x=>x.county==='原台中县');
 assert.equal(d.status,'partial_verified');assert.equal(d.centralEarlySections.find(x=>x.title==='1990原台中县第七选区地方志当选证据').rows.length,6);
});
test('Waipu original-image acceptance rejects altered proof, transfer date, unknown fields, or result values',async()=>{
 const mutations=[p=>p.printedTurnout=87.94,p=>p.source.pdfSha256=null,p=>p.source.pdfSha256='a'.repeat(64),p=>p.source.pdfBytes++,p=>p.source.visualInspection=false,p=>p.incumbentEvidence.termEnd='1989-03-01',p=>p.incumbent=true,p=>p.otherCandidate={name:'推定',votes:6224},p=>p.reportedWinner='吳桂森',p=>p.reportedWinnerVotes++,p=>p.valid_votes++];
 for(const mutate of mutations){const p=read(profilePath);mutate(p);await assert.rejects(coverage.loadEarlyLocalCoverage('township',1990,undefined,fetcher(p)),/1990原台中县追加地方志凭据不符/);}
});
