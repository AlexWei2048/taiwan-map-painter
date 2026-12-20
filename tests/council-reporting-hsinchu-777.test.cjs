'use strict';
const test=require('node:test'), A=require('node:assert/strict'),fs=require('node:fs');
const {audit,dataFile}=require('../scripts/council-reporting-hsinchu-777-intake-audit.cjs');
const read=f=>JSON.parse(fs.readFileSync(f)),main=read('assets/history-2026.json');
test('Only Hsinchu mountain source-matched ten villages are adopted, not the whole two constituencies',()=>{
 const s=read(dataFile);const out=audit(read,s,main);
 A.deepEqual([out.checks,out.issues.length,s.units.length,s.units.reduce((a,x)=>a+x.statistics.valid_votes,0)],[16,0,10,5933]);
 const updated=structuredClone(s);updated.units[0].stationIds[0]='0476';A.throws(()=>audit(read,updated,main));
 const swapped=structuredClone(s);swapped.units[0].contestId='council:10004:14';A.throws(()=>audit(read,swapped,main));
});
