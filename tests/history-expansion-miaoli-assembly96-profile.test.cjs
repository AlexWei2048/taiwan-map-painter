'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js'),A=require('../history-assembly-1996.js'),Core=require('../history-core.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const m=require('../sources/history-expansion/provincial-council-miaoli-1989-1994-town-review.json'),p=require('../sources/history-expansion/national-assembly-1996-nccu-elected-profile-review.json'),old=require('../sources/history-expansion/provincial-council-1989-secondary-staging.json'),current=require('../assets/history-provincial-council-1994.json'),regional=require('../sources/history-expansion/national-assembly-1996-regional-raw-reconciled.json'),minority=require('../sources/history-expansion/national-assembly-1996-minority-raw-reconciled.json'),lists=require('../sources/history-expansion/national-assembly-1996-list-roster-staging.json'),yilan=require('../sources/history-expansion/national-assembly-yilan-1991-1996-official.json'),evidence=require('../sources/history-expansion/national-assembly-1996-list-election-evidence.json');
const entry=county=>({county,coverageNotes:[],verificationReports:[]});
test('Miaoli partial town returns retain 50-vote source conflict, 1994 matches 36 existing cells',()=>{
 const o={office:'provincial-council',year:1989,all:entry('全部地区'),counties:[entry(C.countyKey(norm('苗栗縣'),1989))]};C.provincialMiaoliTownReview(o,m,old,norm);assert.equal(o.counties[0].status,'conflict');
 const d={office:'provincial-council',year:1994,all:entry('全部地区'),counties:[entry(C.countyKey(norm('苗栗縣'),1994))]};C.provincialMiaoliTownReview(d,m,current,norm);assert.equal(d.counties[0].verificationReports.length,1);
 const bad=structuredClone(m);bad.elections[0].towns[0].candidateVotes++;assert.throws(()=>C.provincialMiaoliTownReview(o,bad,old,norm));
});
test('1996 conflicting incumbency remains unknown in candidate, town, overview and CSV; raw data unchanged',()=>{
 const b={regional,minority,lists,yilan,evidence},raw=JSON.stringify(b),out=C.earlyAssemblyCoverage({year:1996,regional,minority,lists},norm);
 C.assembly1996ProfileCoverage(out,p,{regional,minority},norm);assert.equal(out.counties.filter(c=>c.status==='conflict').length,17);
 const s=A.workspaceSnapshot(b,norm);assert.equal(s.candidacies.filter(c=>c.incumbent_verification==='source-conflict').length,328);assert.ok(s.candidacies.filter(c=>c.incumbent_verification==='source-conflict').every(c=>c.incumbent_at_election===null&&typeof c.incumbent_source_variant==='boolean'));assert.equal(s.rows.filter(r=>r.level==='district'&&r.electorate==='regional'&&r.incumbent===null).length,323);assert.equal(JSON.stringify(b),raw);
 const ix=Core.index(s);assert.equal(A.workspaceResult(ix,{scope:'all'},norm,Core).overview.incumbentCount,null);assert.match(A.exportSelection(s,{scope:'county',county:'苗栗县'},norm),/待核/);
 const bad=structuredClone(p);bad.counties[0].mirror.incumbent++;assert.throws(()=>C.assembly1996ProfileCoverage(out,bad,{regional,minority},norm));
});
