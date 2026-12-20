'use strict';
const test=require('node:test'), assert=require('node:assert/strict'),{readFileSync}=require('node:fs');
const v=require('../scripts/by-election-march-2011-scope-audit.cjs');
const read=p=>JSON.parse(readFileSync(p));
const p=read(v.file), contests=read('assets/history-by-elections.json').contests;
for(const spec of v.specs) {
 const c=contests.find(x=>x.id===spec.id), d=read(spec.returns[0]);
 test(spec.id+' verifies only scope',()=>{const x=v.verify(spec,c,d,p);assert.deepEqual(x.fields,['actual_scope']);assert.equal(x.mapRenderable,false);assert.equal(x.administrativeUnits,d.units.length)});
 test(spec.id+' rejects non-notice town and altered turnout',()=>{const x=structuredClone(d);x.units[0].townNameAsPrinted='不属于公告';assert.throws(()=>v.verify(spec,c,x,p));const y=structuredClone(d);y.units[0].turnout.electorate++;assert.throws(()=>v.verify(spec,c,y,p));});
}
