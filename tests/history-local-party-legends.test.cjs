const {test}=require('node:test'),assert=require('node:assert/strict');
const T=require('../history-trends.js'),C=require('../history-core.js');
const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
test('Local trends preserve every historical winner beyond seven parties and group only non-winners',()=>{
 const parties=Object.fromEntries(Array.from({length:9},(_,i)=>['政党'+i,i+1]));
 const history=[{complete:true,parties},{complete:false,parties:{'待核党':1}}];
 const row={complete:true,parties:{...parties,'高票未获席党':30,'待核党':2,'无党籍':1,'原印零票党':0}};
 const groups=T.seatHistoryTrendGroups([row],history);
 assert.equal(groups.individual.length,10);
 assert.ok(groups.individual.includes('政党0'));
 assert.deepEqual(new Set(groups.other),new Set(['高票未获席党','待核党','原印零票党']));
 assert.equal([...groups.individual.map(p=>T.partyTrendValue(row,p)),T.partyTrendValue(row,'',groups.other)].reduce((a,b)=>a+b,0),78);
 assert.equal(T.partyTrendValue({complete:false,parties:{}},'',groups.other),null);
});
test('Taipei social democrats and former winners are individual vote series even in a zero-seat year',()=>{
 const conf={office:'council',county:'台北市',electorate:'all',normalize:norm};
 const old=T.councilBallotRows(require('../assets/history-local-2018.json'),conf);
 const current=T.councilBallotRows(require('../assets/history-2022.json'),conf);
 assert.ok(old.every(r=>r.seatComplete));assert.ok(current.every(r=>r.seatComplete));
 const groups=T.seatHistoryTrendGroups(current,[...old,...current].map(T.councilSeatRow));
 assert.ok(groups.individual.includes('社会民主党'));
 assert.ok(groups.individual.includes('时代力量'));
 assert.ok(groups.other.includes('台湾动物保护党'));
 assert.ok(!groups.other.includes('时代力量'));
 const seats=current[0].seats;assert.equal(seats['时代力量'],0);assert.equal(seats['社会民主党'],1);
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
