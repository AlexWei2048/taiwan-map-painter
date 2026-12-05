'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),A=require('../history-candidate-archive.js');
test('staged rows preserve the raw vote but do not certify nomination or elected outcome',()=>{
 const raw=require('../sources/history-expansion/legislative-1989-secondary-staging.json'),r=A.stagedRecords(raw,'legislative',1989);
 assert.equal(r.length,302);assert(r.every(x=>x.archiveOnly&&x.elected===null&&x.incumbent===null&&x.listedParty));assert(r.filter(x=>x.ballot==='occupation').every(x=>x.share===null));assert.equal(r.find(x=>x.name==='趙少康').votes,139641);
 assert(A.years('legislative').includes(1989));assert(A.years('provincial-council').includes(1989));assert(!A.years('national-assembly').includes(1991));
});
test('2005 list winners have neither a personal vote nor inferred nomination rank',()=>{
 const raw=require('../assets/history-national-assembly-2005.json'),r=A.assemblyLists(raw);assert.equal(r.length,300);assert(r.every(x=>x.elected===true&&x.votes===null&&x.share===null&&x.number===null&&x.archiveOnly));
});
test('1996 list rows require explicit evidence for elected status',()=>{
 const l=require('../sources/history-expansion/national-assembly-1996-list-roster-staging.json'),e=require('../sources/history-expansion/national-assembly-1996-list-election-evidence.json'),r=A.assemblyLists({year:1996,listGroups:l.groups,listEvidence:e});
 assert.equal(r.length,159);assert(r.every(x=>x.votes===null&&x.share===null&&x.archiveOnly));assert(r.some(x=>x.elected===null));assert(r.some(x=>x.elected===true||x.elected===false));
});
