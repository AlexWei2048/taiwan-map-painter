'use strict';
// Regression tests: source-checked original election winners and nomination inventory.
// Run: node --test test-history-legislative-party.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const Party=require('./history-legislative-party.js');

test('Historical at-large original winners sum to actual seats in all ten elections',()=>{
 const expected=new Map([[1992,30],[1995,30],[1998,41],[2001,41],[2004,41],[2008,34],[2012,34],[2016,34],[2020,34],[2024,34]]);
 for(const [year,seats] of expected){
  const actual=Object.keys(Party.VERIFIED[year]).reduce((n,party)=>
   n+Party.nominees(year,party).filter(c=>c.elected).length,0);
  assert.equal(actual,seats,year+' at-large winner count');
 }
});
test('Complete modern nomination records cover every party and preserve audited totals',()=>{
 const count={2001:129,2004:109,2008:128,2012:127,2016:179,2020:216,2024:177};
 for(const [year,total] of Object.entries(count)){
  assert.equal(Party.nominationCount(+year),total,year+' nominations');
 }
});
test("Women\u0027s guarantee modifies original winners rather than replacing nomination ranks",()=>{
 for(const [year,party,won,lost] of [
  [2012,'台湾团结联盟',4,3],
  [2016,'民主进步党',19,18],
  [2016,'中国国民党',12,11],
  [2024,'民主进步党',15,13]
 ]){
  const names=Party.nominees(year,party);
  assert.equal(names.find(c=>c.rank===won)?.elected,true,year+' '+party+' rank '+won);
  assert.equal(names.find(c=>c.rank===lost)?.elected,false,year+' '+party+' rank '+lost);
 }
});
test('1992 and 1998 final nomination lists retain published ranks for elected and unelected candidates',()=>{
 assert.equal(Party.nominationCount(1992),55);
 assert.equal(Party.nominationCount(1998),101);
 assert.equal(Party.nominees(1992,'中国国民党')[23].name,'尹祚芊');
 assert.equal(Party.nominees(1992,'民主进步党')[15].elected,false);
 assert.equal(Party.nominees(1998,'民主联盟')[0].name,'何泗聪');
 assert.equal(Party.nominees(1998,'中国国民党').some(row=>row.name==='陈玺安'),false);
});
test('1995 CEC published full candidate lists and official order are restored',()=>{
 assert.equal(Party.nominationCount(1995),66);
 assert.deepEqual(['中国国民党','民主进步党','新党'].map(p=>Party.nominees(1995,p).length),[28,19,8]);
 assert.equal(Party.nominees(1995,'中国国民党')[14].name,'陈琼赞');
 assert.equal(Party.nominees(1995,'民主进步党')[11].name,'范巽绿');
 assert.equal(Party.nominees(1995,'新党')[7].name,'袁琼琼');
});
test('2004 CEC published full ranked major-party rosters, and annulment is explicit',()=>{
 assert.equal(Party.nominees(2004,'中国国民党')[0].name,'王金平');
 assert.equal(Party.nominees(2004,'中国国民党').length,24);
 assert.equal(Party.nominees(2004,'民主进步党')[0].name,'蔡煌瑯');
 assert.equal(Party.nominees(2004,'民主进步党').length,31);
 assert.equal(Party.nominees(2004,'亲民党')[0].name,'刘忆如');
 assert.equal(Party.nominees(2004,'亲民党').length,19);
 const tsu=Party.nominees(2004,'台湾团结联盟');
 assert.equal(tsu.length,10);
 assert.deepEqual(tsu.slice(0,4).map(n=>[n.rank,n.name,n.elected]),[[1,'赖幸媛',true],[2,'黄政哲',true],[3,'郭林勇',true],[4,'陈银河',true]]);
 assert.equal(tsu.at(-1).disqualified,true);
 assert.equal(tsu.at(-1).elected,false);
 assert.deepEqual(Party.nominees(2004,'无党团结联盟').map(n=>[n.rank,n.name,n.elected]),[[1,'吴庆堂',false],[2,'萧苑瑜',false],[3,'宋丽华',false],[4,'张博雅',false],[5,'陈杰儒',false]]);
});
test('2024 approved CEC full slate names and 34 original winners remain intact',()=>{
 assert.equal(Party.nominees(2024,'台湾绿党')[4]?.name,'希婻·玛飞洑');
 assert.equal(Party.nominees(2024,'台湾绿党')[5]?.name,'林莉棻');
 assert.equal(Party.nominees(2024,'小民参政欧巴桑联盟')[2]?.name,'闵柏陵');
 assert.equal(Party.nominees(2024,'中国国民党')[28]?.name,'李缙颖');
 assert.equal(Party.nominees(2024,'台湾民众党').filter(c=>c.elected).length,8);
 assert.equal(Party.nominees(2024,'民主进步党').filter(c=>c.elected).length,13);
});
test('2004 old two-category allocation and 2008 two-party allocation reconcile',()=>{
 const input=(year,object)=>({rows:Object.entries(object).map(([party,votes])=>({electorate:'party',level:'national',party,votes})),year});
 const old=Party.build(2004,input(2004,{'民主进步党':3471429,'中国国民党':3190081,'亲民党':1350613,'台湾团结联盟':756712}));
 assert.equal(old.matchesOfficial,true);
 assert.equal(old.totalAssigned,49);
 assert.deepEqual(old.parties.filter(p=>p.seats).map(p=>[p.party,p.atLarge,p.overseas]),[
  ['民主进步党',16,3],['中国国民党',15,3],['亲民党',6,1],['台湾团结联盟',4,1]
 ]);
 const recent=Party.build(2008,input(2008,{'中国国民党':5010801,'民主进步党':3610106}));
 assert.equal(recent.matchesOfficial,true);
 assert.deepEqual(recent.parties.map(p=>[p.party,p.seats]),[['中国国民党',20],['民主进步党',14]]);
});

test('2001/2004 minor parties without an overseas slate never crash nomination rendering',()=>{
 for(const year of [2001,2004]){
  const m=Party.build(year,{rows:[{electorate:'party',level:'national',party:'劳动党',votes:900000},
   {electorate:'party',level:'national',party:'中国国民党',votes:8000000}]});
  assert.equal(m.parties.length,2);
  const small=m.parties.find(x=>x.party==='劳动党');
  assert.deepEqual(small.overseasNominees,[]);
 }
});

test('1995, 2004 and 2024 nominee identities and at-large winners match the source',()=>{
 const expected={1995:{'中国国民党':15,'民主进步党':11,'新党':4},
 2004:{'中国国民党':15,'民主进步党':16,'亲民党':6,'台湾团结联盟':4},
 2024:{'中国国民党':13,'民主进步党':13,'台湾民众党':8}};
 for(const year of [1995,2004,2024])for(const party of Object.keys(Party.VERIFIED[year])){
  const names=Party.nominees(year,party).map(n=>n.name);
  assert.equal(new Set(names).size,names.length,year+' '+party);
  assert.equal(Party.nominees(year,party).filter(n=>n.elected).length,expected[year][party]||0,year+' '+party+' at-large winners');
 }
});

test('Legislative party district dialogue keeps full party names and resets shared columns',()=>{
 const fs=require('node:fs');
 const ui=fs.readFileSync('history-2022.js','utf8');
 const css=fs.readFileSync('history-legislative.css','utf8');
 assert.match(ui,/history-party-vote-dialog',partyBallotDialog/);
 assert.match(ui,/partyBallotDialog\?r\.party:displayedCandidateName\(r\)/);
 assert.match(ui,/headers\]\.forEach\(cell=>\{cell\.hidden=false\}\)/);
 assert.match(ui,/popupWrap\.hidden=false/);
 assert.match(css,/history-party-vote-dialog.*history-candidate-table/s);
 assert.match(css,/min-width:175px;text-align:center;white-space:normal/);
 assert.match(css,/history-legislative-table td\.history-party-td\{display:table-cell/);
 assert.match(css,/td>\.history-party-inline\{display:inline-flex;justify-content:center/);
 assert.match(ui,/'候选人','性别','选举时现任','政党'/);
 assert.match(ui,/else if\(i===3\)appendIncumbentTag\(td,value\)/);
 assert.match(ui,/if\(i===3&&r\.incumbent==null\)td\.title='现任资料缺失'/);
});


test('2026-12-01 incumbent batch matches nomination identities and protects namesakes',()=>{
 const fs=require('node:fs');
 const e=require('./reports/legislative-nominee-incumbency-batch-20261201.json');
 for(const [ys,stat] of Object.entries(e.stats)){
  const y=Number(ys),s=JSON.parse(fs.readFileSync('assets/history-legislative-'+y+'.json','utf8')),m=Party.build(y,s);
  const actual=m.parties.flatMap(p=>p.winners.map(n=>({id:[y,p.party,'list',n.rank].join(':'),name:n.name,incumbent:n.incumbent})));
  const filled=actual.filter(x=>typeof x.incumbent==='boolean');
  const later=Object.fromEntries([
   ...require('./reports/legislative-incumbency-followup-20261201.json').records.map(r=>[r.id,[r.name,r.incumbent]]),
   ...require('./reports/legislative-incumbency-homonym-20261201.json').records.map(r=>[r.id,[r.name,r.incumbent_at_election]])
  ]);
  const expected={...e.records,...later};
  const expectedForYear=Object.entries(expected).filter(([id])=>id.startsWith(ys+':')&&id.includes(':list:'));
  assert.equal(filled.length,expectedForYear.length,ys+' filled');
  assert.equal(filled.filter(x=>x.incumbent).length,expectedForYear.filter(([,v])=>v[1]).length,ys+' incumbents');
  for(const x of filled)assert.deepEqual([x.name,x.incumbent],expected[x.id],x.id);
  for(const x of e.deferred.filter(x=>x.year===y)){
   const a=actual.find(a=>a.id===x.id);assert.ok(a,x.id);
   if(later[x.id])assert.deepEqual([a.name,a.incumbent],later[x.id],x.id);
   else assert.equal(a.incumbent,null,x.id);
  }
 }
 assert.deepEqual(e.records['2024:台湾民众党:list:25'],['林淑芬',false]);
 assert.deepEqual(e.records['2024:台湾民众党:list:2'],['黄国昌',false]);
 assert.deepEqual(e.records['2020:时代力量:list:4'],['黄国昌',true]);
 assert.deepEqual(e.records['2008:无党团结联盟:list:1'],['刘忆如',false]);
 assert.deepEqual(e.records['2008:民主进步党:list:2'],['蔡煌瑯',false]);
});

 test('early incumbent roster reconciliation preserves every identified nomination and the existing six facts',()=>{
 const fs=require('node:fs'),e=require('./reports/legislative-early-incumbency-20261201.json');
 for(const ys of Object.keys(e.stats)){
  const y=Number(ys),s=JSON.parse(fs.readFileSync('assets/history-legislative-'+y+'.json','utf8')),m=Party.build(y,s);
  for(const r of e.records.filter(x=>x.year===y)){
   const p=m.parties.find(p=>p.party===r.party);assert.ok(p,r.id);
   if(r.type==='list'){const n=p.winners.find(n=>String(n.rank)===r.id.split(':').at(-1));assert.equal(n?.name,r.name,r.id);assert.equal(n?.incumbent,r.incumbent,r.id)}
   else{assert.ok(p.overseasNominees.includes(r.name),r.id);assert.equal(p.overseasIncumbent[r.name],r.incumbent,r.id)}
  }
  const later=Object.fromEntries([
   ...require('./reports/legislative-incumbency-followup-20261201.json').records.map(r=>[r.id,[r.name,r.incumbent]]),
   ...require('./reports/legislative-incumbency-homonym-20261201.json').records.map(r=>[r.id,[r.name,r.incumbent_at_election]])
  ]);
  for(const r of e.pending.filter(x=>x.year===y)){
   const p=m.parties.find(p=>p.party===r.id.split(':')[1]);assert.ok(p,r.id);
   const resolved=later[r.id];
   if(r.id.includes(':list:')){
    const n=p.winners.find(n=>String(n.rank)===r.id.split(':').at(-1));assert.ok(n,r.id);
    if(resolved)assert.deepEqual([n.name,n.incumbent],resolved,r.id);
    else assert.equal(n.incumbent,null,r.id);
   }else{
    assert.ok(p.overseasNominees.includes(r.name),r.id);
    if(resolved)assert.deepEqual([r.name,p.overseasIncumbent[r.name]],resolved,r.id);
    else assert.equal(p.overseasIncumbent[r.name],undefined,r.id);
   }
  }
 }
});
