'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const L=require('../history-local.js'),C=require('../history-coverage.js'),Core=require('../history-core.js'),J=require('../history-jianshi-recount.js'),W=require('../history-workspace.js');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
const norm=x=>String(x??'').replaceAll('臺','台');
const evidence='sources/history-1998-jianshi-township-final-third-vote-20261228.json';
test('1998 Jianshi uses only final judicial facts, with original return preserved and all unproved final fields null',async()=>{
 const p=read(evidence),old=read('sources/history-1998-jianshi-township-recount-20261204.json'),raw=read('assets/history-local-1998.json');
 const data=await L.loadCycle(1998,'township',async p=>({ok:true,json:async()=>read(p.split('?')[0])}));
 const orig=raw.candidacies.filter(c=>c.contest_id===p.contestId).map(c=>[Number(c.ballot_number),c.votes,c.elected_official]);
 assert.deepEqual(orig,[[1,1424,true],[2,935,false],[3,1422,false]]);
 const current=data.candidacies.filter(c=>c.contest_id===p.contestId);
 assert.deepEqual(current.map(c=>[Number(c.ballot_number),c.votes,c.elected_official]),[[1,1422,false],[2,931,null],[3,1423,null]]);
 assert.deepEqual(current.map(c=>[Number(c.ballot_number),c.initial_opening_votes,c.initial_opening_elected]),orig);
 assert.ok(current.every(c=>c.vote_share===null&&c.tally_basis==='judicial_final_partial'));
 const rows=data.rows.filter(r=>r.type==='township'&&r.county==='新竹县'&&r.town==='尖石乡'&&r.level==='town');
 assert.deepEqual(rows.map(c=>[Number(c.number),c.votes,c.elected]),[[1,1422,false],[2,931,null],[3,1423,null]]);
 const contest=data.contests.find(c=>c.contest_id===p.contestId);
 assert.deepEqual([contest.registered_voters,contest.ballots_cast,contest.valid_votes,contest.invalid_votes],[5301,3879,null,null]);
 assert.deepEqual(contest.initial_opening_statistics,{registered_voters:5301,ballots_cast:3879,valid_votes:3781,invalid_votes:98});
 const summary=Core.contestSummary(contest,current);
 assert.equal(summary.validVotes,null);assert.equal(summary.leader,null);assert.equal(summary.margin,null);assert.deepEqual(summary.winners,[]);
 const tally=Core.overview(Core.filter(Core.index(data),{year:1998,office:'township',contestId:p.contestId}));assert.equal(tally.validVotes,null);assert.equal(tally.invalidVotes,null);
 assert.deepEqual(old.courtRevision.ballotVotes,[[1,1422],[2,931],[3,1423]]); // old reconstruction remains the historical source; direct re-read cited separately
 assert.equal(p.judicial.firstInstanceThirdCandidateVotes,931);assert.equal(p.judicial.newWinnerAnnouncement,null);
 assert.equal(p.sources[0].sha256,'822d24ed41778ffea3144e7ce89f2edc7cccc17d5e8da516d3506f8c2ba5206d');
 assert.equal(p.sources[1].sha256,'b59d3c96d63d06885e4aa9f17809b3443e049213f4c6833aa131e531684138bc');
 const view=J.verified(data,{year:1998,level:'town',contestId:p.contestId});
 assert.deepEqual(view.rows.map(x=>[x.number,x.judicial,x.elected]),[[1,1422,false],[2,931,null],[3,1423,null]]);
 assert.deepEqual(view.finalStatistics,{validVotes:null,invalidVotes:null});
 assert.equal(J.verified(data,{year:1998,level:'village',contestId:p.contestId}),null);
 const byCounty=C.analyze(data,'township',norm,{evidence:read('reports/coverage-evidence-v2.json')});
 const b=byCounty.counties.find(x=>x.county==='新竹县');
 assert.equal(b.sourceConflictDeclared,true);assert.equal(b.verificationStatus,'conflict');
 assert.match(b.sourceConflictNote,/曾效忠1422票.*谢应隆931票.*江瑞乾1423票.*司法直接原件未取得.*新当选公告/);
});
test('Jianshi exact guard fails closed; no other row, contest, geometry or election changes',()=>{
 const raw=read('assets/history-local-1998.json'),p=read(evidence),actual=J.adjudicate(raw);
 const isRow=r=>r.type==='township'&&r.county==='新竹县'&&r.town==='尖石乡'&&r.level==='town';
 assert.deepEqual(actual.rows.filter(r=>!isRow(r)),raw.rows.filter(r=>!isRow(r)));
 for(const key of ['contests','candidacies']) assert.deepEqual(actual[key].filter(x=>x.contest_id!==p.contestId),raw[key].filter(x=>x.contest_id!==p.contestId));
 assert.equal(actual.elections,raw.elections);assert.equal(actual.townProfiles,raw.townProfiles);assert.equal(J.adjudicate(actual),actual);
 const bad={...raw,rows:raw.rows.map(x=>isRow(x)&&x.number==='1'?{...x,votes:1425}:x)};
 assert.equal(J.adjudicate(bad),bad);assert.equal(J.verified(bad,{year:1998,level:'town',contestId:p.contestId}),null);
 assert.equal(J.adjudicate({...raw,year:1999}).judicialJianshi,undefined);
 const ordinary={contest_id:'unrelated',valid_votes:null};assert.equal(Core.contestSummary(ordinary,[{votes:2},{votes:3}]).validVotes,5);assert.equal(Core.contestSummary({...actual.contests.find(x=>x.contest_id===p.contestId),judicial_result_pending:false},actual.candidacies.filter(x=>x.contest_id===p.contestId)).validVotes,3776);
 const wrongThird={...raw,candidacies:raw.candidacies.map(x=>x.candidacy_id===p.contestId+':2'?{...x,votes:931}:x)};
 assert.equal(J.adjudicate(wrongThird),wrongThird);assert.equal(J.verified(wrongThird,{year:1998,level:'town',contestId:p.contestId}),null);
 assert.deepEqual(read(p.priorPartialPath).judicial.rows.map(x=>x[2]),[1422,null,1423]);
 assert.equal(p.judicial.thirdCandidateDecision.priorRuntimeVotes,null);assert.equal(p.sources[3].latestAttempt.thirdVotes,931);assert.equal(p.sources[4].thirdVotes,931);assert.equal(p.sources[4].notIndependentOfOtherCourtMirror,true);
});
test('main map and list never fabricate a winner or percentages for judicial partial scope',()=>{
 const src=fs.readFileSync(path.join(__dirname,'..','history-2022.js'),'utf8'),workspace=fs.readFileSync(path.join(__dirname,'..','history-workspace.js'),'utf8');
 assert.ok(src.includes("src.judicial_result_pending===true&&src.tally_basis==='judicial_final_partial'&&src.type==='township'&&src.county==='新竹县'&&src.town==='尖石乡'"));
 assert.ok(src.includes("if(region.judicialResultPending)return 'missing'"));
 assert.ok(src.includes("townshipCountySummary()&&currentResult.rows.some(r=>r.judicial_result_pending&&r.county===(feature.county||feature.name)))return 'missing'"));
 assert.ok(src.includes("invalidatedWinner:r.judicial_result_pending&&r.elected===false"));
 assert.ok(workspace.includes('选举人与实投、投票率为初次统计'));
});
test('judicial scope warns on town, county and full-area aggregate and exports exact unknown fields',()=>{
 const raw=read('assets/history-local-1998.json'),data=J.adjudicate(raw),idx=Core.index(data);
 const base={year:1998,office:'township',electorate:'all'};
 const choices=[{scope:'town',county:'新竹县',area:'1998-township:新竹县:regional:尖石乡'},{scope:'county',county:'新竹县'},{scope:'all'}];
 for(const [i,choice] of choices.entries()){
  const s={...base,...choice},scoped=W.overviewRegionData(idx,s);
  assert.equal(scoped.judicialPartialScope,true);
  assert.equal(scoped.overview.validVotes,null);assert.equal(scoped.overview.invalidVotes,null);
  assert.match(scoped.overview.judicialInitialTurnoutNote,/初次/);
  assert.equal(scoped.overview.electedCount,[0,12,318][i]);
  const cards=W.overviewCards(scoped.overview);
  for(const label of ['选举人数','投票人数','投票率'])assert.match(cards.find(c=>c.label===label).detail,/初次/);
  const csv=W.historyCsv(scoped.result,s).slice(1).split('\r\n').map(l=>l.slice(1,-1).split('","'));
  const h=csv[0];assert.deepEqual(h.slice(-3),['计票口径','初次得票（历史对照）','初次当选（历史对照）']);
  const rows=csv.slice(1).filter(r=>r[h.indexOf('县市')]==='新竹县'&&r[h.indexOf('选区')]==='尖石乡').sort((a,b)=>Number(a[h.indexOf('号次')])-Number(b[h.indexOf('号次')]));
  assert.deepEqual(rows.map(r=>[r[h.indexOf('号次')],r[h.indexOf('得票数')],r[h.indexOf('得票率')],r[h.indexOf('当选')],...r.slice(-3)]),[
   ['1','1422','','原当选无效','司法终审已核票数','1424','是'],
   ['2','931','','待核','司法终审已核票数','935','否'],
   ['3','1423','','待核','司法终审已核票数','1422','否']
  ]);
 }
 const unrelated={...base,scope:'county',county:'宜兰县'},before=W.overviewRegionData(Core.index(raw),unrelated),after=W.overviewRegionData(idx,unrelated);
 assert.equal(after.judicialPartialScope,false);
 assert.deepEqual(after.overview,before.overview);
 assert.equal(W.historyCsv(after.result,unrelated),W.historyCsv(before.result,unrelated));
 assert.ok(!W.historyCsv(after.result,unrelated).includes('计票口径'));
 const src=fs.readFileSync(path.join(__dirname,'..','history-2022.js'),'utf8');assert.match(src,/尖石乡司法终审后重行公告待核；本县已收录/);assert.match(src,/本县已收录 .*席，不代表完整当选席次/);
});
