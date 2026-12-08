'use strict';const test=require('node:test'),assert=require('node:assert/strict'),W=require('../history-early-workspace.js'),C=require('../history-election-catalog.js');
test('partial overview deduplicates a legal constituency and does not infer missing statistics',()=>{const r={ballot:'regional',county:'金门县、连江县',district:'福建省选举区',statistics:{registered_voters:24296,ballots_cast:20376,valid_votes:19868,invalid_votes:508}},rows=[{...r,elected:null,reportedElected:true,party:'中国国民党'},{...r,elected:null,reportedElected:false,party:'无党籍'}];let o=W.overview(rows);assert.equal(o.contests,1);assert.equal(o.statistics.valid_votes.value,19868);assert.equal(o.listed,1);assert.equal(o.confirmed,0);o=W.overview([...rows,{county:'宜兰县',district:'某区',ballot:'regional'}]);assert.equal(o.statistics.valid_votes.value,19868);assert.equal(o.statistics.valid_votes.known,1);assert.equal(o.turnout,null);assert.equal(W.overview([]).statistics.valid_votes.value,null);assert.equal(C.workspaceYears('national-assembly')[0],1991)});

test('early map uses the same seat semantics as later elections, not blanket uncertainty hatching',()=>{const rows=[{party:'中国国民党',reportedElected:true,elected:null},{party:'中国国民党',reportedElected:true,elected:null},{party:'民主进步党',reportedElected:true,elected:null}];const a=W.seatPresentation(rows,{office:'legislative',ballot:'all'});assert.equal(a.badges,true);assert.equal(a.seats,3);assert.deepEqual(a.leaders,['中国国民党']);assert.equal(W.seatPresentation(rows,{office:'legislative',ballot:'regional'}).badges,false);assert.equal(W.seatPresentation(rows,{office:'council',county:'台北市'}).badges,true);assert.equal(W.seatPresentation(rows,{office:'mayor'}).badges,false);assert.equal(W.seatPresentation(rows,{office:'legislative',ballot:'all',metric:'share'}).badges,false);});

test('1989 selected overseas roster has 29 non-voting seats and keeps the 101 direct seats unchanged',()=>{
 const roster=W.selected1989(),raw=require('../sources/history-expansion/legislative-1989-secondary-staging.json');
 const direct=raw.contests.flatMap(g=>g.candidates.map(p=>({ballot:g.electorate,county:g.county||'',district:g.district,party:p.party_as_listed,reportedElected:p.elected_as_listed,elected:null,statistics:g.statistics})));
 assert.equal(direct.length,302);
 assert.equal(W.overview(direct).listed,101);
 assert.equal(roster.length,29);
 assert.equal(W.overview(roster).contests,9);
 assert.equal(W.overview(roster).turnout,null);
 assert.equal(W.overview(roster).statistics.valid_votes.value,null);
 assert(roster.every(r=>r.selectionOnly&&r.votes===null&&r.share===null&&r.elected===null&&r.reportedElected===true));
 assert.equal(W.overview([...direct,...roster]).listed,130);
 assert.deepEqual(['regional','plains','mountain','occupation','overseas'].map(b=>W.overview([...direct,...roster].filter(r=>r.ballot===b)).listed),[79,2,2,18,29]);
});

test('1989 repeated county clicks open local details instead of returning to the full map',()=>{
 assert.equal(W.countyClick1989('','南投县'),'drilldown');
 assert.equal(W.countyClick1989('南投县','南投县'),'detail');
 assert.equal(W.countyClick1989('宜兰县','宜兰县'),'detail');
 assert.equal(W.countyClick1989('宜兰县','台北县'),'drilldown');
 assert.equal(W.countyClick1989('宜兰县','宜兰县',{town:true}),'none');
 assert.equal(W.countyClick1989('宜兰县',''),'none');
});

test('early result party tally consolidates explicit labels and keeps unidentified seats visible',()=>{const rows=['无','无党籍','中国国民党','中国国民党推荐','〃','工党'].map(party=>({party,elected:true}));const o=W.overview(rows);assert.equal(o.listed,6);assert.deepEqual(Object.fromEntries(o.parties.map(p=>[p.party,p.listed])),{'中国国民党':2,'无党籍':2,'政党待核':1,'工党':1});});

test('unknown winner party suppresses the early map plurality but preserves the seat records',()=>{const rs=[{party:'中国国民党',elected:true},{party:'中国国民党',elected:true},{party:'政党资料缺失',elected:true}];const v=W.seatPresentation(rs,{office:'council',county:'台北市'});assert.deepEqual(v.leaders,[]);assert.equal(v.seats,3);assert.equal(v.badges,true);assert.equal(v.parties.find(p=>p.party==='政党待核').listed,1);assert.deepEqual(W.earlySeatLeaders(W.overview(rs.slice(0,2))),['中国国民党']);});

test('executive elections never use a representative hemicycle, including early incomplete archives',()=>{
 for(const office of ['mayor','township','governor','president'])assert.equal(W.representativeSeatLegend(office),false);
 for(const office of ['council','legislative','national-assembly','provincial-council'])assert.equal(W.representativeSeatLegend(office),true);
});
