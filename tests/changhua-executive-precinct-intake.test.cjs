'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
test('Changhua executive station archive retains independent ballot denominators and download links',()=>{
 const core=require('../scripts/changhua-executive-precinct-audit.cjs'),a=core.audit(read),i=read('reports/village-evaluation.json');core.verifyBytes(read);
 assert.deepEqual([a.voteCells,a.stationRows,a.statisticsFields,a.differentRegisteredStationCount],[6665,2174,8696,716]);
 const rr=i.regular.filter(r=>r.year===2026&&r.countyCode==='10007'&&r.ballot==='regional'&&Object.hasOwn(a.groups,r.office));assert.equal(rr.length,2);
 for(const r of rr){const g=a.groups[r.office];assert.equal(r.precinctFile,g.file);assert.equal(r.precinctStationRows,1087);assert.equal(r.precinctVoteCells,g.voteCells);assert.equal(r.precinctGrain,'station_ballot_not_village');assert.equal(r.units,591);}
 assert.equal(i.summary.changhua2026ExecutivePrecinctVoteCells,6665);assert.equal(i.summary.changhua2026ExecutivePrecinctStationRows,2174);assert.equal(i.summary.changhua2026ExecutiveStatisticsFields,8696);
 const ui=fs.readFileSync(path.join(__dirname,'..','history-coverage.js'),'utf8');assert.ok(ui.includes('regional-(miaoli|changhua)'));
});
