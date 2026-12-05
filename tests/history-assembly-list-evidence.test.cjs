'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const base='../sources/history-expansion/national-assembly-';
const snapshot={year:1996,regional:require(base+'1996-regional-raw-reconciled.json'),minority:require(base+'1996-minority-raw-reconciled.json'),lists:require(base+'1996-list-roster-staging.json')};
const archive=require(base+'yilan-1991-1996-official.json'),evidence=require(base+'1996-list-official-evidence.json');
test('1996 list evidence is global only and preserves earlier conflicts and original election results',()=>{
 const saved=JSON.stringify(snapshot),old=C.earlyAssemblyOfficialCoverage(snapshot,archive,norm),r=C.earlyAssemblyListOfficialCoverage(snapshot,archive,evidence,norm);
 assert.deepEqual(r.counties,old.counties);assert.equal(r.all.status,'conflict');assert.equal(r.all.candidates,591);assert.equal(r.all.towns,369);assert.equal(r.all.contests,old.all.contests);assert.equal(r.all.townRows,old.all.townRows);
 const m=label=>r.all.metrics.find(x=>x.label===label);assert.deepEqual([m('官方会议文本核对名单组席次').complete,m('官方会议文本核对名单组席次').total],[2,7]);assert.deepEqual([m('国民党不分区姓名与会议文本一致').complete,m('国民党不分区姓名与会议文本一致').total],[15,18]);assert.equal(m('民进党侨选性别顺序已核').complete,9);
 assert.ok(r.all.verificationReports.includes('sources/history-expansion/national-assembly-1996-list-official-evidence.json'));assert.ok(r.all.coverageNotes.some(n=>n.includes('递补不是补选')));assert.equal(JSON.stringify(snapshot),saved);assert.equal(snapshot.lists.groups.find(g=>g.ballot==='national'&&g.party==='中國國民黨').candidates[44].elected,false);
});
test('1996 list evidence rejects changed seats, renamed source record or altered election status',()=>{
 const check=(f,re)=>{const e=structuredClone(evidence);f(e);assert.throws(()=>C.earlyAssemblyListOfficialCoverage(snapshot,archive,e,norm),re)};
 check(e=>e.groups[0].officialSeats++,/席次不符/);check(e=>e.groups[0].checks[0].stagedName='错名',/候选人对账/);check(e=>e.groups[1].checks[5].originalElected=true,/候选人对账/);check(e=>e.groups[0].checks[0].nameMatch=false,/姓名异文/);check(e=>e.replacementEvents[0].successor=['无依据姓名'],/递补事件/);
});

test('additional official replacement reports improve only global list evidence and deduplicate the Guo Zhe event',()=>{const s=require(base+'1996-list-replacement-supplement.json'),saved=JSON.stringify(snapshot),old=C.earlyAssemblyListOfficialCoverage(snapshot,archive,evidence,norm),r=C.earlyAssemblyReplacementSupplementCoverage(snapshot,archive,evidence,s,norm);assert.deepEqual(r.counties,old.counties);assert.equal(r.all.status,'conflict');assert.equal(r.all.candidates,591);assert.equal(r.all.towns,369);assert.equal(r.all.contests,old.all.contests);assert.equal(r.all.townRows,old.all.townRows);assert.equal(r.all.metrics.find(m=>m.label==='官方会议文本核对名单组席次').complete,3);assert.ok(r.all.coverageNotes.some(n=>n.includes('共8组递补事件')));assert.ok(r.all.verificationReports.includes('sources/history-expansion/national-assembly-1996-list-replacement-supplement.json'));assert.equal(JSON.stringify(snapshot),saved);const bad=structuredClone(s);bad.events[0].successor=['郭哲'];assert.throws(()=>C.earlyAssemblyReplacementSupplementCoverage(snapshot,archive,evidence,bad,norm),/递补事件/);});
