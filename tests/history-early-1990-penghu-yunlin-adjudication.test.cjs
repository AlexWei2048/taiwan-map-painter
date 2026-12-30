'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),{execFileSync}=require('node:child_process');
const H=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'}),root=path.resolve(__dirname,'..');
const fetcher=async p=>({ok:true,json:async()=>JSON.parse(await fs.readFile(path.join(root,p.split('?')[0]),'utf8'))});
for(const folder of ['1990-penghu-lu-gender-adjudication','1990-yunlin-townships-yearbooks'])test('Independent archive evidence '+folder,()=>execFileSync('python3',[path.join(root,'sources/history-expansion/research',folder,'verify.py')],{cwd:root,stdio:'pipe'}));
test('1990 Penghu field adjudication preserves printed values, official-register gap and candidate votes',async()=>{
 const out=await H.loadEarlyLocalCoverage('council',1990,norm,fetcher),e=out.counties.find(r=>r.county==='澎湖县');
 const rows=e.penghu1990Period.districts.find(d=>d.town==='馬公市').candidates;
 const x=rows.find(r=>r.ballot_number===12);
 a.equal(x.gender,'女');a.equal(x.gender_registration_as_printed,'男');a.equal(x.gender_winner_profile_as_printed,'女');a.equal(x.votes,1860);a.equal(x.party_name,'中國國民黨');a.equal(x.incumbent_at_election,false);
 a.equal(x.incumbent_at_election_evidence.method,'complete_term_roll_and_annotated_chronicle');
 a.equal(x.incumbent_at_election_evidence.term,11);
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

test('1990 Yunlin displays Gukeng turnout, Tuku reported winner and the Kouhu roster in the archive',async()=>{
 const out=await H.loadEarlyLocalCoverage('township',1990,norm,fetcher);
 const county=out.counties.find(row=>row.county==='云林县');
 const profile=county.centralEarlySections.find(section=>section.title==='1990云林乡镇长选举概况（年报）');
 a.deepEqual(profile.rows[0].slice(2),['男',4,24436,18128,17805,323]);
 a.ok(profile.rows.slice(1).every(row=>row.slice(2).every(value=>value==='待核')));
 a.deepEqual(profile.rows.slice(2).map(row=>row[1]),['黄水木','吴国胜','林明和']);
 a.match(profile.rows[1][1],/颜安乐/);
 const roster=county.centralEarlySections.find(section=>section.title==='1990口湖乡长候选名录（乡志）');
 a.deepEqual(roster.rows.map(row=>row.slice(0,3)),[['杨保雄','男','是'],['王文祥','男','否'],['林明登','男','否']]);
 a.ok(roster.rows.every(row=>row.slice(3).every(value=>value==='待核')));
 a.equal(county.rosterVerified,false);
 a.ok(county.earlyAuditGaps.some(gap=>gap.field==='candidate_results'));
});
