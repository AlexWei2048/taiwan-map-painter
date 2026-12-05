'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),base='../sources/history-expansion/national-assembly-1996-';
const a=require(base+'list-replacement-supplement.json'),l=require(base+'list-roster-staging.json'),old=require(base+'list-official-evidence.json');
test('1996 additional replacement meeting evidence agrees with staged ranks without rewriting original election winners',()=>{
 assert.equal(a.events.length,4);assert.equal(a.groups.reduce((n,g)=>n+g.checks.length,0),10);assert.equal(a.sources.length,2);
 for(const g of a.groups){const p=l.groups.find(x=>x.party===g.party&&x.ballot==='national');assert.equal(p.candidates.length,g.nominees);assert.equal(p.seats,g.seats);for(const c of g.checks){const row=p.candidates.find(x=>x.rank===c.rank);assert.equal(row.name,c.stagedName);assert.equal(row.elected,c.originalElected);}}
 for(const e of a.events){const g=a.groups.find(g=>g.party===e.party);assert.ok(e.departed.every(n=>g.checks.some(c=>c.stagedName===n&&c.originalElected)));assert.ok(e.successor.every(n=>g.checks.some(c=>c.stagedName===n&&!c.originalElected)));assert.notEqual(e.departed.length,0);assert.equal(e.departed.length,e.successor.length);}
 const guo=a.events.find(e=>e.successor.includes('郭哲'));assert.equal(guo.announcementDate,'1997-02-04');assert.ok(old.replacementEvents.some(e=>e.meeting===227&&e.successor.includes('郭哲')));assert.equal(a.events.filter(e=>!e.supersedesStatusOnly).length,3);assert.equal(a.events.find(e=>e.meeting===239&&e.nameVariants).nameVariants[0].status,'unresolved-text-variant');assert.equal(l.groups.reduce((n,g)=>n+g.seats,0),100);
});
