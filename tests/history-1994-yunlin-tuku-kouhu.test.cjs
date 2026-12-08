'use strict';
const test=require('node:test'),a=require('node:assert/strict'),s=require('../sources/history-1994-township.json'),m=require('../assets/history-local-1994.json'),q=require('../reports/1994-township-backfill-queue.json');
test('1994 Yunlin partial profiles and Kouhu candidate correction remain distinct from full returns',()=>{a.deepEqual(s.partial_counties,m.partialTownshipReturns);for(const [town,...stats] of [['土庫鎮',22102,17487,17221,266,2],['古坑鄉',25487,19345,18846,499,3],['北港鎮',33054,24736,24160,576,3]]){const t=s.partial_counties.flatMap(x=>x.profiles||[]).filter(x=>x.town===town);a.equal(t.length,1);a.deepEqual([t[0].registered_voters,t[0].ballots_cast,t[0].valid_votes,t[0].invalid_votes,t[0].candidate_count],stats);a.equal(t[0].valid_votes+t[0].invalid_votes,t[0].ballots_cast);a.equal(s.partial_counties.flatMap(x=>x.winners||[]).find(x=>x.town===town).votes,null);a.equal(q.tasks.find(x=>x.town===town).status,'missing_complete_candidate_returns');}const k=s.partial_counties.flatMap(x=>x.profiles||[]).find(x=>x.town==='口湖鄉');a.ok(k.candidate_names.includes('李印綬'));a.equal(k.candidate_genders['李印綬'],'男');a.equal(k.candidate_incumbency['李印綬'],false);a.ok(!k.candidate_names.includes('李印緞'));a.equal(q.missing_complete_candidate_returns,215);});

test('1994 Yunlin links the Erlun turnout profile and records the Gukeng winner gender',()=>{
 const gukeng=s.partial_counties.flatMap(record=>record.winners||[]).find(winner=>winner.town==='古坑鄉');
 a.equal(gukeng.name,'黃燦昭');
 a.equal(gukeng.gender,'男');
 a.match(gukeng.gender_source_locator,/三名候選人均為男性/);
 a.equal(gukeng.votes,null);
 const erlun=q.tasks.find(task=>task.county==='雲林縣'&&task.town==='二崙鄉');
 a.ok(erlun.known.includes('complete_turnout_profile'));
 const profile=erlun.partial_archive_indices.flatMap(index=>s.partial_counties[index].profiles||[]).find(row=>row.town==='二崙鄉');
 a.deepEqual([profile.registered_voters,profile.ballots_cast,profile.valid_votes,profile.invalid_votes],[23468,17002,16735,267]);
 a.equal(erlun.status,'missing_complete_candidate_returns');
});

test('1994 Dongshi and Taixi have verified turnout while their individual vote tables remain pending',()=>{
 for(const [town,expected] of [['東勢鄉',[13765,11316,11134,182]],['臺西鄉',[21269,17612,17291,321]]]){
  const task=q.tasks.find(row=>row.county==='雲林縣'&&row.town===town);
  const profiles=task.partial_archive_indices.flatMap(index=>s.partial_counties[index].profiles||[]).filter(row=>row.town===town);
  a.equal(profiles.length,1);
  const profile=profiles[0];
  a.deepEqual([profile.registered_voters,profile.ballots_cast,profile.valid_votes,profile.invalid_votes],expected);
  a.equal(profile.male_candidates,3);
  a.equal(task.status,'missing_complete_candidate_returns');
  a.ok(task.known.includes('complete_turnout_profile'));
 }
});
