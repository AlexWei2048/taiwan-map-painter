'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../history-village-core.js'),R=require('../scripts/village-reconciliation.cjs'),V=require('../scripts/village-evaluation.cjs'),H=require('../scripts/council-reporting-changhua-yilan-20270101-whole-groups.cjs'),Q=require('../scripts/council-reporting-chiayi-772-64-exact.cjs');
const read=f=>JSON.parse(fs.readFileSync(f)),sha=b=>crypto.createHash('sha256').update(b).digest('hex'),g=read('assets/village-geography.json'),h=read('assets/history-2026.json'),P=read('sources/history-expansion/research/2026-changhua-indigenous-ris-cec-code/future-compatibility.json');
for(const [b,n,ns,no,nn,k] of [['plains',192,408,26,31,180],['mountain',265,425,25,35,636]])test('Combined Changhua '+b+' actual code and independent whole group additions verified together',()=>{
 const f='assets/village-elections/2026-council-'+b+'/10007.json',x=read(f),prior=C.changhua2026OfficialCodesPrior(x),ref=read('assets/village-history/2026-11-26-council-canonical/10007.json');
 A.ok(prior);A.equal(sha(fs.readFileSync(f)),P.variants[b].newSHA256);A.deepEqual(C.changhua2026OfficialCodesPrior({...x,file:f}),prior);A.equal(C.changhua2026OfficialCodesPrior({...x,file:'wrong'}),null);
 A.equal(x.units.filter(u=>u.sourceCode).length,n);A.deepEqual(C.validate(x),[]);const group=H.check(read,{...x,file:f},h);A.equal(group.rows.length,nn-no);A.equal(group.checks,k);
 const maps=C.shardReferenceMatches(x,ref),groups=C.shardCombinedReferences(x,ref);A.equal(maps.size,ns);A.equal(groups.size,nn);A.deepEqual(maps,C.shardReferenceMatches(prior,ref));A.deepEqual(groups,C.shardCombinedReferences(prior,ref));A.equal(C.shardCombinedReferences(group.base,ref).size,no);A.equal(C.shardGeometrySelection(g,x).exactElectionDayBoundary,false);
 A.deepEqual(R.reconcile(x),R.reconcile(prior));A.equal(R.reconcile(x).checks-R.reconcile(group.base).checks,k);
 const v=V.evaluate({...x,file:f},{issues:[]},[],[]),o=V.evaluate({...prior,file:f},{issues:[]},[],[]);A.equal(v.missingCodes,o.missingCodes-n);A.deepEqual({...v,missingCodes:o.missingCodes},o);
 const bad=structuredClone(x);bad.units.find(u=>u.sourceCode).sourceCode='10007000000';A.equal(C.changhua2026OfficialCodesPrior(bad),null);A.throws(()=>H.check(read,bad,h));
});
test('Chiayi exact old32 codes and independently added64 official code villages both survive original and parent replay',()=>{
 const f='assets/village-elections/2026-council-mountain/10010.json',live=read(f),x=C.chiayi2026NineZeroOfficialCodesPrior(live),pin=read('sources/history-expansion/research/2026-chiayi-mountain-ris-cec-code-zero9/evidence.json'),prior=C.chiayi2026OfficialCodesPrior(x),old=C.chiayi2026SixtyFourPrior(prior),ref=read('assets/map-villages-current-2.json');
 A.ok(x);A.equal(sha(fs.readFileSync(f)),pin.newSHA256);A.equal(sha(JSON.stringify(x)+'\n'),pin.oldSHA256);A.equal(live.units.filter(u=>u.sourceCode).length,105);A.deepEqual(C.chiayi2026OfficialCodesPrior(live),prior);A.deepEqual(C.shardReferenceMatches(live,ref),C.shardReferenceMatches(x,ref));A.deepEqual(C.shardCombinedReferences(live,ref),C.shardCombinedReferences(x,ref));const wrong=structuredClone(live);wrong.units.find(u=>u.sourceCode!==null&&x.units.find(v=>v.id===u.id).sourceCode===null).votes[0][1]++;A.equal(C.chiayi2026NineZeroOfficialCodesPrior(wrong),null);
 A.ok(old&&C.checkedChiayi2026SixtyFour(prior));A.deepEqual(C.chiayi2026OfficialCodesPrior({...x,file:f}),prior);A.equal(x.units.length,106);A.equal(x.units.filter(u=>u.sourceCode).length,96);
 A.deepEqual(C.validate(x),[]);A.deepEqual(R.reconcile(x),{checks:325,issues:[]});A.deepEqual(R.reconcile(old),{checks:5,issues:[]});A.equal(Q.source(read,x,h).archiveOverlap,46);
 const maps=C.shardReferenceMatches(x,ref),o=C.shardReferenceMatches(old,ref);A.equal(maps.size,106);A.equal(o.size,42);for(const [k,v] of o)A.deepEqual(maps.get(k),v);A.equal(C.shardCombinedReferences(x,ref).size,0);A.equal(C.shardGeometrySelection(g,x).exactElectionDayBoundary,false);
 const v=V.evaluate({...x,file:f},{issues:[]},[],[]),w=V.evaluate({...old,file:f},{issues:[]},[],[]);A.deepEqual([v.units-w.units,v.cells-w.cells,v.matched-w.matched,v.stations-w.stations,v.checks-w.checks,v.missingCodes-w.missingCodes],[64,64,64,95,320,-32]);A.equal(v.missingCodes,10);
 const bad=structuredClone(x);bad.units[0].votes[0][1]++;A.equal(C.chiayi2026OfficialCodesPrior(bad),null);A.throws(()=>Q.source(read,bad,h));
});
test('Yilan three original groups only and all 199 historical single references retained',()=>{
 const f='assets/village-elections/2026-council-mountain/10002.json',x=read(f),ref=read('assets/village-history/2026-11-26-council-canonical/10002.json'),d=H.check(read,{...x,file:f},h);
 A.deepEqual(C.validate(x),[]);A.equal(d.rows.length,3);A.equal(d.archiveRows,4);A.equal(d.checks,78);A.equal(x.units.length,212);A.equal(x.units.filter(u=>u.sourceCode).length,0);
 A.equal(C.shardReferenceMatches(x,ref).size,199);A.deepEqual(C.shardReferenceMatches(x,ref),C.shardReferenceMatches(d.base,ref));A.equal(C.shardCombinedReferences(x,ref).size,13);A.equal(C.shardCombinedReferences(d.base,ref).size,10);A.equal(C.shardGeometrySelection(g,x).exactElectionDayBoundary,false);
 A.equal(R.reconcile(x).checks-R.reconcile(d.base).checks,78);
});
