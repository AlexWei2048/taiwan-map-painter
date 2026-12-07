'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const C=require('../history-core.js'),T=require('../history-trends.js');
const source=fs.readFileSync('history-trends-ui.js','utf8');
const start=source.indexOf('function trendMapRosterMatches('),end=source.indexOf('function trendMapTableEntries(',start);
assert.ok(start>=0&&end>start);
const {trendMapRosterMatches:matches,trendMapGroups:lookup,trendMapTableGroups:table}=new Function('C','T','norm','displayParty','HistoryPresidential',source.slice(start,end)+';return {trendMapRosterMatches,trendMapGroups,trendMapTableGroups}')(C,T,String,String,{ticketName:(_,name)=>name});
const row=(town,number,name,party,votes)=>({type:'president',level:'town',county:'台南市',town,number,name,party,votes});
const shape={county:'台南市',name:'中区、西区（合并）',unresolvedHistorical:true};
const conf={office:'president',level:'town'};
const a=[row('中区',1,'甲','甲党',60),row('中区',2,'乙','乙党',40)];
const b=[row('西区',1,'甲','甲党',30),row('西区',2,'乙','乙党',70)];
function fixture(rows){
 return {year:2000,rows,elections:[{office:'president',election_id:'e'}],contests:[{election_id:'e',contest_id:'c',county_name:'台南市',seats:1,valid_votes:200}],candidacies:a.map(r=>({contest_id:'c',ballot_number:r.number,candidate_name:r.name,elected_official:false})),townProfiles:['中区','西区'].map(town=>({office:'president',county:'台南市',town,valid_votes:100}))};
}
test('merged historical areas require identical unique candidate rosters for map and export',()=>{
 assert.equal(matches(a,b),true);assert.equal(matches(a,[b[0],b[0]]),false);assert.equal(matches(a,b.slice(0,1)),false);
 const full=fixture([...a,...b]),partial=fixture([...a,b[0]]);
 assert.equal(lookup(full,conf)(shape).party,'乙党');
 const [group]=table(full,conf,[shape]);assert.equal(group.valid,200);assert.equal(group.unmapped,true);
 assert.equal(lookup(partial,conf)(shape),null);
 assert.equal(table(partial,conf,[shape]).length,2);assert.ok(table(partial,conf,[shape]).every(g=>g.unmapped));
});
test('trend export preserves approximate and unresolved boundary states, and city districts are not missing elections',()=>{
 const s=fixture(a);assert.equal(table(s,conf,[{county:'台南市',name:'中区',boundaryApproximate:true}])[0].approximate,true);
 const local={year:2005,rows:[],elections:[],contests:[]},settings={office:'township',level:'town'};
 assert.equal(lookup(local,settings)({county:'台北市',name:'中山区'}).party,'未举行直选');
 assert.equal(lookup(local,settings)({county:'未知县',name:'甲乡'}),null);
 assert.match(source,/boundary==='unresolved'\?'历史边界待核'/);assert.match(source,/r\?\.winners\.length&&boundary!=='unresolved'/);
});

test('partial, duplicate and conflicting local vote tables do not create leading colours or shares',()=>{
 const f={county:'台南市',name:'中区'},good=fixture(a);
 assert.equal(lookup(good,conf)(f).party,'甲党');assert.equal(table(good,conf,[f])[0].rows[0].share,60);
 for(const s of [fixture([a[0]]),fixture([a[0],a[0]]),fixture([{...a[0],votes:61},a[1]]),{...good,townProfiles:[]}]){
  assert.equal(lookup(s,conf)(f),null);const g=table(s,conf,[f])[0];assert.equal(g.valid,null);assert.ok(g.rows.every(r=>r.share===null&&!r.leader));
 }
});
test('verified official winner survives an incomplete vote table without inventing a percentage',()=>{
 const f={county:'台南市',name:'台南市'},settings={office:'mayor',level:'county'},rows=a.map((r,i)=>({...r,type:'mayor',level:'county',town:'',elected:i===0,votes:i===0?60:null}));
 const s=fixture(rows);s.elections[0].office='mayor';s.contests[0].valid_votes=100;s.candidacies[0].elected_official=true;
 const result=lookup(s,settings)(f);assert.equal(result.party,'甲党');assert.equal(result.winners[0].share,null);
 const g=table(s,settings,[f])[0];assert.equal(g.valid,null);assert.equal(g.rows[0].elected,true);assert.equal(g.rows[0].share,null);
});
