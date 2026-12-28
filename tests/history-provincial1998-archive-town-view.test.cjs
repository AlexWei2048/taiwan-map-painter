'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),C=require('../history-coverage.js'),M=require('../history-early-seat-map.js'),norm=x=>String(x??'');
const p=require('../sources/history-expansion/provincial-council-yilan-1989-1998-official.json'),q=require('../sources/history-expansion/research/1994-1996-provincial-direct-and-by-election/by-election-staging.json'),assembly=require('../sources/history-expansion/national-assembly-by-elections-staging.json');
test('1998 provincial archive verified town table reads the original votes schema and exact candidate numbers',()=>{
 const v=C.provincialCouncilByElectionCoverage(structuredClone(p),norm,structuredClone(q)),r=v.records.find(r=>r.year===1998),before=structuredClone(r),rows=C.specialByElectionTownRows(r,norm),m=M.specialByElectionModel(r,norm);
 a.equal(rows.length,24);a.equal(new Set(rows.map(x=>x[0])).size,12);a.deepEqual(rows,r.townVotes.flatMap(t=>t.votes.map(c=>[t.town,c.number,r.candidates.find(z=>z.number===c.number).name,c.votes])));
 a.deepEqual(rows,m.towns.flatMap(t=>t.rows.map(c=>[t.town,c.number,c.name,c.votes])));a.deepEqual(r.candidates.map(c=>[c.name,rows.filter(r=>r[1]===c.number).reduce((n,r)=>n+r[3],0)]),[['文祖湘',83095],['陳歐珀',116197]]);a.equal(rows.reduce((n,r)=>n+r[3],0),199292);a.deepEqual(r,before);
 a.deepEqual(C.specialByElectionTownRows(v.records.find(r=>r.year===1996),norm),[]);
 for(const modify of [x=>x.townVotes[0].votes[0].number=99,x=>x.townVotes[0].votes[0].votes++,x=>x.townVotes.pop(),x=>x.townVotes[0].town=x.townVotes[1].town]){const bad=structuredClone(r);modify(bad);a.throws(()=>C.specialByElectionTownRows(bad,norm),/宜兰补选/);}
});
test('1999 Assembly uses original candidate-row schema without any change to town values',()=>{
 const r=C.assemblyByElectionCoverage(structuredClone(assembly),norm).records.find(r=>r.date==='1999-03-27'&&r.county==='宜蘭縣'),raw=structuredClone(r);
 a.equal(C.specialByElectionTownRows(r,norm).length,12);a.deepEqual(C.specialByElectionTownRows(r,norm),r.townVotes.flatMap(t=>t.candidates.map(c=>[t.town,c.number,c.name,c.votes])));a.deepEqual(r,raw);
});
