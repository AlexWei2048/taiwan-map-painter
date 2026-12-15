'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
test('Kinmen three-ballot precinct archives reconcile and are exposed without changing village scope',()=>{
 const a=require('../scripts/kinmen-precinct-audit.cjs').audit(read),index=read('reports/village-evaluation.json');
 assert.deepEqual([a.voteCells,a.stationRows,a.statisticsFields],[2500,303,1212]);
 const rr=index.regular.filter(r=>r.year===2026&&r.countyCode==='09020'&&r.ballot==='regional'&&Object.hasOwn(a.groups,r.office));
 assert.equal(rr.length,3);
 for(const r of rr){const g=a.groups[r.office];assert.equal(r.precinctFile,g.file);assert.equal(r.precinctStationRows,101);assert.equal(r.precinctVoteCells,g.voteCells);assert.equal(r.precinctGrain,'station_ballot_not_village');assert.equal(r.units,37);}
 assert.equal(index.summary.kinmen2026LocalPrecinctVoteCells,2500);
 assert.equal(index.summary.kinmen2026LocalPrecinctStationRows,303);
 assert.equal(index.summary.kinmen2026LocalStatisticsFields,1212);
});
