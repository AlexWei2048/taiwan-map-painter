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
test('merged historical areas require identical unique candidate rosters for map and export',()=>{
 assert.equal(matches(a,b),true);assert.equal(matches(a,[b[0],b[0]]),false);assert.equal(matches(a,b.slice(0,1)),false);
 const full={year:2000,rows:[...a,...b]},partial={year:2000,rows:[...a,b[0]]};
 assert.equal(lookup(full,conf)(shape).party,'乙党');
 const [group]=table(full,conf,[shape]);assert.equal(group.valid,200);assert.equal(group.unmapped,true);
 assert.equal(lookup(partial,conf)(shape),null);
 assert.equal(table(partial,conf,[shape]).length,2);assert.ok(table(partial,conf,[shape]).every(g=>g.unmapped));
});
test('trend export preserves approximate and unresolved boundary states, and city districts are not missing elections',()=>{
 const s={year:2000,rows:a};assert.equal(table(s,conf,[{county:'台南市',name:'中区',boundaryApproximate:true}])[0].approximate,true);
 const local={year:2005,rows:[],elections:[],contests:[]},settings={office:'township',level:'town'};
 assert.equal(lookup(local,settings)({county:'台北市',name:'中山区'}).party,'未举行直选');
 assert.equal(lookup(local,settings)({county:'未知县',name:'甲乡'}),null);
 assert.match(source,/boundary==='unresolved'\?'历史边界待核'/);assert.match(source,/r\?\.winners\.length&&boundary!=='unresolved'/);
});
