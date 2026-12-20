'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const {additionalSpecs,verify}=require('../scripts/by-election-printed-village-audit.cjs');
const contests=require('../assets/history-by-elections.json').contests;
for(const [id,s] of Object.entries(additionalSpecs).filter(([,s])=>s.excluded)){
 const c=contests.find(x=>x.id===id), d=require('../'+s.file), archive=require('../'+s.archive);
 test(id+' valid partial series does not clear a full-contest field',()=>{
  const result=verify(c,d,archive);
  a.equal(result.partialCoverage,true);a.deepEqual(result.fields,[]);
  a.equal(result.units,Object.values(s.counts).reduce((sum,n)=>sum+n,0));
  a.equal(result.mapRenderable,false);
  const refs=d.units.flatMap(x=>x.originalRowReferences.map(r=>r.id));
  a.equal(refs.length+s.excluded.length,archive.rows.length);
  a.ok(s.excluded.every(r=>!refs.includes(r)));
 });
 test(id+' rejects held rows and omission, altered counts and wrong upper totals',()=>{
  const x=structuredClone(d);x.units[0].originalRowReferences.push({id:s.excluded[0],pdfPage:1});
  a.throws(()=>verify(c,x,archive));
  x.units.shift();a.throws(()=>verify(c,x,archive));
  const y=structuredClone(archive);y.rows.find(r=>r.station===s.excluded[0]).electorate++;a.throws(()=>verify(c,d,y));
 });
}
