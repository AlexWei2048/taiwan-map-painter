'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{execFileSync}=require('node:child_process');
const H=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),root=path.resolve(__dirname,'..');
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(root,p.split('?')[0]),'utf8'))});
for(const folder of ['1990-penghu-lu-gender-adjudication','1990-yunlin-townships-yearbooks'])test('Independent archive evidence '+folder,()=>execFileSync('python3',[path.join(root,'sources/history-expansion/research',folder,'verify.py')],{cwd:root,stdio:'pipe'}));
test('1990 Penghu field adjudication preserves printed values, official-register gap and candidate votes',async()=>{
 const out=await H.loadEarlyLocalCoverage('council',1990,norm,fetcher),e=out.counties.find(r=>r.county==='澎湖县');
 const rows=e.penghu1990Period.districts.find(d=>d.town==='馬公市').candidates;
 const x=rows.find(r=>r.ballot_number===12);
 a.equal(x.gender,'女');a.equal(x.gender_registration_as_printed,'男');a.equal(x.gender_winner_profile_as_printed,'女');a.equal(x.votes,1860);a.equal(x.party_name,null);a.equal(x.incumbent_at_election,null);
 a.equal(rows.filter(r=>r.gender==='女').length,3);
 a.equal(rows.filter(r=>r.gender==='女'&&r.period_result_elected_mark).length,2);
 a.ok(e.earlyAuditGaps.some(r=>r.field==='independent_roster'));a.ok(!e.earlyAuditGaps.some(r=>r.field==='source_conflict'&&r.note.includes('吕春茶')));
 a.equal(e.metrics.find(r=>r.label==='澎湖已核候选人性别（含跨源裁定）').complete,29);
});
test('1990 Yunlin official town evidence does not infer candidates or complete county coverage',async()=>{
 const out=await H.loadEarlyLocalCoverage('township',1990,norm,fetcher),e=out.counties.find(r=>r.county==='云林县'),rs=e.yunlin1990FourTowns;
 a.equal(rs.length,4);a.deepEqual(rs.map(r=>r.winner),['蘇金煌','柯清雄','陳振恭','林松村']);
 a.deepEqual(['registered_voters','ballots_cast','valid_votes','invalid_votes'].map(k=>rs[0][k]),[22221,12550,11713,837]);
 a.ok(rs.slice(1).every(r=>r.registered_voters===null&&r.ballots_cast===null&&r.valid_votes===null&&r.invalid_votes===null));
 a.equal(e.earlyResearch.data.kouhu.valid_votes,14409);a.notEqual(e.rosterVerified,true);a.equal(e.candidates,0);
});
