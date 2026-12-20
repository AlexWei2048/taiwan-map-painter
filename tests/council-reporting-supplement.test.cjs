'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const old=require('../scripts/council-reporting-unit-audit.cjs').audit(read);
const extension=require('../scripts/council-reporting-extension-audit.cjs').audit(read,old);
const prior={groups:{...old.groups,...extension.groups}};
const multi=require('../scripts/council-reporting-multicontest-audit.cjs').audit(read,prior);
const all={groups:{...prior.groups,...multi.groups}};
const audit=require('../scripts/council-reporting-supplement-audit.cjs').audit;
test('101 original printed supplement groups, old rows preserved, no new village assignment',()=>{
 const a=audit(read,all);assert.equal(a.rows,101);assert.equal(a.statisticsFields,404);assert.equal(a.stationRows,154);
 const index=read('reports/village-evaluation.json');
 assert.equal(index.summary.council2026PrintedReportingUnits,2910+8+7+1+10+21+2+6+149+864+573+8);assert.equal(index.summary.council2026PrintedStatisticsFields,11640+32+28+4+40+84+8+24+596+3456+2292+32);
 for(const [k,g] of Object.entries(a.groups)){const [county,ballot]=k.split(':');const r=index.regular.find(r=>r.year===2026&&r.office==='council'&&r.countyCode===county&&r.ballot===ballot);assert.equal(r.reportingUnitsFile,g.file);assert.equal(r.reportingUnitRows,g.rows);assert.equal(r.reportingStatisticsFields,g.statisticsFields);assert.equal(r.state,'partial');}
});
test('Reject changed old row, false village assignment, partial omission or wrong original statistic',()=>{
 const target='assets/village-precincts/2026-council-reporting-10008-plains-expanded.json';
 for(const mutate of [x=>x.units[0].statisticsAfter.valid_votes++,x=>x.units.at(-1).unitId='fake',x=>x.units.at(-1).stationEvidence.pop(),x=>x.units.at(-1).statisticsAfter.valid_votes++])assert.throws(()=>audit(p=>{const o=read(p);if(p===target)mutate(o);return o},all));
});
