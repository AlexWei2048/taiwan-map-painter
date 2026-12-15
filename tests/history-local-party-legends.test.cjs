const {test}=require('node:test'),assert=require('node:assert/strict');
const T=require('../history-trends.js'),C=require('../history-core.js');
const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
test('Vote-share trends use historical peaks at least five percent or verified seats',()=>{
 const row={complete:true,parties:{'从未获席党':.2,'恰好百分之五党':1,'不足百分之五党':.9,'历史达标党':0,'曾获席党':0,'无党籍':.1}};
 const history=[{complete:true,parties:{'从未获席党':30,'恰好百分之五党':5,'不足百分之五党':4.99,'历史达标党':5.01},officialSeats:{'曾获席党':1}},{complete:false,parties:{'不足百分之五党':90}}];
 const groups=T.voteShareTrendGroups([row],history);
 assert.deepEqual(new Set(groups.individual),new Set(['从未获席党','恰好百分之五党','历史达标党','曾获席党','无党籍']));
 assert.deepEqual(new Set(groups.other),new Set(['不足百分之五党']));
 assert.ok(Math.abs([...groups.individual.map(p=>T.partyTrendValue(row,p)),T.partyTrendValue(row,'',groups.other)].reduce((a,b)=>a+b,0)-2.2)<1e-9);
 assert.equal(T.partyTrendValue({complete:false,parties:{}},'',groups.other),null);
 const many={complete:true,parties:Object.fromEntries(Array.from({length:10},(_,i)=>['政党'+i,5]))};
 assert.equal(T.voteShareTrendGroups([many]).individual.length,10);
});
test('Taipei mayor New Party remains separate after its qualifying 1994 election is unchecked',()=>{
 const conf={office:'mayor',county:'台北市',level:'town',normalize:norm};
 const peak=T.localPartyVoteShares(require('../assets/history-local-1994.json'),conf);
 const historical=T.localPartyVoteShares(require('../assets/history-local-1998.json'),conf);
 const current=T.localPartyVoteShares(require('../assets/history-2022.json'),conf);
 assert.equal(peak[0].complete,true);assert.ok(peak[0].parties['新党']>=5);
 assert.equal(historical[0].complete,true);assert.ok(historical[0].parties['新党']>1);
 const history=[...peak,...historical,...current],groups=T.voteShareTrendGroups(current,history);
 // Only parties present in plotted rows appear; eligibility uses the entire verified history.
 assert.ok(!groups.individual.includes('新党'));
 const plotted=T.voteShareTrendGroups(historical,history);
 assert.ok(plotted.individual.includes('新党'));assert.ok(!plotted.other.includes('新党'));
});
test('Taipei council share totals remain 100 percent and former high-share parties stay separate',()=>{
 const conf={office:'council',county:'台北市',electorate:'all',normalize:norm};
 const old=T.councilBallotRows(require('../assets/history-local-2018.json'),conf);
 const current=T.councilBallotRows(require('../assets/history-2022.json'),conf);
 const groups=T.voteShareTrendGroups(current,[...old,...current]);
 assert.ok(groups.individual.includes('社会民主党'));assert.ok(groups.individual.includes('时代力量'));
 assert.ok(groups.other.includes('台湾动物保护党'));
 assert.equal(current[0].seats['时代力量'],0);
 assert.ok(Math.abs([...groups.individual.map(p=>T.partyTrendValue(current[0],p)),T.partyTrendValue(current[0],'',groups.other)].reduce((a,b)=>a+b,0)-100)<1e-8);
});
test('Verified renamings share one statistical identity and familiar legend label without merging coalitions',()=>{
 for(const names of [['绿党','台湾绿党'],['台联党','台湾团结联盟'],['基进党','台湾基进'],['台湾双语无法党','台湾SoR无法党']]){
  assert.equal(C.partyIdentity(names[0]),C.partyIdentity(names[1]));
  assert.equal(T.partyTrendLabel(names[0]),T.partyTrendLabel(names[1]));
 }
 assert.equal(T.partyTrendLabel('“台联党”'),'台湾团结联盟');
 assert.equal(T.partyTrendLabel('台湾绿党'),'绿党');
 assert.notEqual(T.partyTrendLabel('绿党社会民主党联盟'),T.partyTrendLabel('绿党'));
 const snapshot={year:2022,elections:[{election_id:'e',office:'council'}],contests:[{election_id:'e',contest_id:'c',county_name:'台北市',electorate:'regional',seats:2,valid_votes:100}],candidacies:[{contest_id:'c',ballot_number:1,candidate_name:'甲',party_name:'绿党',elected_official:true,votes:40},{contest_id:'c',ballot_number:2,candidate_name:'乙',party_name:'台湾绿党',elected_official:true,votes:60}]};
 const row=T.councilBallotRows(snapshot,{county:'台北市',electorate:'regional'})[0];
 assert.equal(row.seats['台湾绿党'],2);assert.equal(row.parties['台湾绿党'],100);assert.equal(Object.keys(row.parties).length,1);
});
