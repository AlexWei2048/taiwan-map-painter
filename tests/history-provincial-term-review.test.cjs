'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../history-coverage.js'),P=require('../history-provincial-council.js'),Core=require('../history-core.js'),norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const r=require('../sources/history-expansion/provincial-council-1989-1994-incumbency-review.json'),a=require('../sources/history-expansion/provincial-council-1989-secondary-staging.json'),d=require('../assets/history-provincial-council-1994.json'),agg=require('../sources/history-expansion/early-election-aggregate-staging.json');
test('1989 prior term evidence separates active and former members without inflating original verification',()=>{
 const out=C.provincialCouncil1989Coverage(a,agg,norm),before=JSON.stringify(out.all.metrics);C.provincialTermReview(out,r,a,norm);
 assert.equal(JSON.stringify(out.all.metrics),before);assert.equal(r.elections[0].rosterMatches.filter(c=>c.incumbencyReference).length,47);
 assert.equal(r.elections[0].rosterMatches.find(c=>c.name==='吳大清').incumbencyReference,false);
});
test('1994 twelve source conflicts remain unknown across table, overview and CSV',()=>{
 const out=C.provincialCouncilCoverage(d,norm),old=JSON.stringify(d);C.provincialTermReview(out,r,d,norm);
 assert.equal(out.all.metrics.find(m=>m.label==='候选人现任').complete,164);
 const s=P.workspaceSnapshot(d,norm);assert.equal(s.candidacies.filter(c=>c.incumbent_verification==='source-conflict').length,12);
 assert.ok(s.candidacies.filter(c=>c.incumbent_verification==='source-conflict').every(c=>c.incumbent_at_election===null&&c.incumbent_source_variant===false));
 assert.equal(s.rows.filter(c=>c.level==='district'&&c.incumbent===null).length,12);
 assert.equal(P.workspaceResult(Core.index(s),{scope:'all'},norm,Core).overview.incumbentCount,null);
 assert.match(P.exportSelection(s,{scope:'all'},norm),/待核/);assert.equal(JSON.stringify(d),old);
 const bad=structuredClone(r);bad.elections[1].rosterMatches[0].rawIncumbent=null;assert.throws(()=>C.provincialTermReview(out,bad,d,norm));
});
