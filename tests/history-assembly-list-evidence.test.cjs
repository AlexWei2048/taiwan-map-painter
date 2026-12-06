'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const base='../sources/history-expansion/national-assembly-';
const snapshot={year:1996,regional:require(base+'1996-regional-raw-reconciled.json'),minority:require(base+'1996-minority-raw-reconciled.json'),lists:require(base+'1996-list-roster-staging.json')};
const archive=require(base+'yilan-1991-1996-official.json'),evidence=require(base+'1996-list-election-evidence.json');
test('1996 election-only list evidence preserves original results and geographic coverage',()=>{
 const saved=JSON.stringify(snapshot),old=C.earlyAssemblyOfficialCoverage(snapshot,archive,norm),r=C.earlyAssemblyListOfficialCoverage(snapshot,archive,evidence,norm);
 assert.deepEqual(r.counties,old.counties);assert.equal(r.all.status,'conflict');assert.equal(r.all.candidates,591);assert.equal(r.all.towns,369);assert.equal(r.all.contests,old.all.contests);assert.equal(r.all.townRows,old.all.townRows);
 const m=label=>r.all.metrics.find(x=>x.label===label);assert.deepEqual([m('官方会议文本核对名单组席次').complete,m('官方会议文本核对名单组席次').total],[5,7]);assert.equal(m('民进党侨选性别顺序已核').complete,9);assert.equal(m('本批会议回述逐名原始当选证据').complete,17);
 assert.ok(r.all.verificationReports.includes('sources/history-expansion/national-assembly-1996-list-election-evidence.json'));assert.ok(!r.all.verificationReports.some(p=>/replacement|list-official-evidence/.test(p)));assert.ok(!r.all.coverageNotes.some(n=>/递补/.test(n)));assert.equal(JSON.stringify(snapshot),saved);
});
test('1996 election-only evidence rejects altered original results',()=>{
 const check=(f,re)=>{const e=structuredClone(evidence);f(e);assert.throws(()=>C.earlyAssemblyListOfficialCoverage(snapshot,archive,e,norm),re)};
 check(e=>e.groups[0].officialSeats++,/席次不符/);check(e=>e.groups[0].checks[0].stagedName='错名',/候选人对账/);check(e=>e.groups[0].checks[5].originalElected=true,/候选人对账/);check(e=>e.groups[0].checks[0].gender='女',/性别/);
});
