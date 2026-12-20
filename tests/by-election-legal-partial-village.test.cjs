'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const {verify}=require('../scripts/by-election-printed-village-audit.cjs');
const contests=require('../assets/history-by-elections.json').contests;

const newPartial={'by:legislative:2015-02-07:苗栗县:2':['miaoli-d2',140,['234','242','243']],'by:legislative:2015-02-07:屏东县:3':['pingtung-d3',148,['063','064','153','160','161','162']]};
for(const [id,[slug,size,held]] of Object.entries(newPartial)){
 const prefix='../assets/historical-by-election-returns/2015-'+slug;
 const c=contests.find(x=>x.id===id),d=require(prefix+'-village-results.json'),archive=require(prefix+'-legislative.json');
 test(id+' rejects legal joint stations even when Form 8 prints one village',()=>{
  const result=verify(c,d,archive);
  a.equal(result.units,size);a.equal(result.partialCoverage,true);a.deepEqual(result.fields,[]);
  a.ok(held.every(id=>!d.units.some(u=>u.originalRowReferences.some(r=>r.id===id))));
  const x=structuredClone(d);x.groupEvidence.stationIds=[];a.throws(()=>verify(c,x,archive),/合报证据/);
  const y=structuredClone(archive);y.rows.find(r=>r.station===held[0]).townAsPrinted='虛構鄉';a.throws(()=>verify(c,d,y),/隔离/);
 });
}

