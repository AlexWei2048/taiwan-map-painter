'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const audit=require('../scripts/council-reporting-unit-audit.cjs').audit;
const receipt='sources/villages/2026-council-reporting-scope-resolution-candidate.json';
const target='assets/village-precincts/2026-council-reporting-68000-plains.json';
test('Eight original printed scopes are accepted exactly once and old values are retained',()=>{
 const r=audit(read);
 assert.equal(r.rows,1493);assert.equal(r.statisticsFields,5972);assert.equal(r.scopeResolvedRows,8);assert.equal(r.archivedHeldRows,8);assert.equal(r.heldRows,0);
 assert.equal(r.groups['10007:plains'].rows,243);assert.equal(r.groups['10007:mountain'].rows,165);
 assert.equal(r.groups['68000:plains'].rows,99);assert.equal(r.groups['68000:mountain'].rows,170);
 assert.equal(r.noPriorPartial+r.samePriorPartial+r.scopeResolvedRows,r.rows);
 const report=read('reports/village-evaluation.json');
 // Preserve the original 2809 groups / 11236 fields; the independently audited
 // 20261216 supplement contributes exactly 101 groups / 404 fields.
 assert.equal(report.summary.council2026PrintedReportingUnits,2809+101+8+7+1+10+21+2+6+149+864+573+8);
 assert.equal(report.summary.council2026PrintedStatisticsFields,11236+404+32+28+4+40+84+8+24+596+3456+2292+32);
 assert.equal(report.summary.council2026PrintedScopeResolvedGroups,8);
 assert.equal(report.summary.council2026PrintedHeldGroups,1);
 assert.equal(report.summary.errors,0);
});
test('Reject tampered old scope, missing station, duplicate group or false legal mapping',()=>{
 const cases=[[receipt,x=>x.records[0].scopeEvidence.stationEvidence[0].inOldPartial=true],
 [receipt,x=>x.records[0].scopeEvidence.stationEvidence.pop()],
 [target,x=>x.units.push(x.units.at(-1))],
 [target,x=>x.units.at(-1).unitId='fabricated']];
 for(const [file,mutate] of cases)assert.throws(()=>audit(p=>{const obj=read(p);if(p===file)mutate(obj);return obj}));
});
