'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {audit,FILE}=require('../scripts/council-reporting-yilan-807-audit.cjs');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
const prev={groups:{'10002:plains':{rows:134,statisticsFields:536,file:'assets/village-precincts/2026-council-reporting-10002-plains-820-original-expanded.json'},'10002:mountain':{rows:127,statisticsFields:508,file:'assets/village-precincts/2026-council-reporting-10002-mountain-820-original-expanded.json'}}};
test('Yilan 149 full original print groups add only four statistics, keeping the previous 261 and preserving 8 combined scopes',()=>{
 const a=audit(read,prev),m=read(FILE);
 assert.deepEqual([a.rows,a.statisticsFields,a.stationRows,a.combined,m.newVotes,m.newVillageMappings,m.newBoundaries],[149,596,254,8,0,0,0]);
 assert.deepEqual(Object.values(a.groups).map(x=>x.rows),[202,208]);
});
test('Yilan reporting audit rejects altered source rows and votes',()=>{
 const manipulated=(field)=>p=>{const x=read(p);if(p.endsWith('10002-plains-807-original-expanded.json')){if(field==='rows')x.units.at(-1).stationEvidence[0].rows[0]++;else x.units.at(-1).statisticsAfter.valid_votes++;}return x;};
 assert.throws(()=>audit(manipulated('rows'),prev));assert.throws(()=>audit(manipulated('votes'),prev));
});
