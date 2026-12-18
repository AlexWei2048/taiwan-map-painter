'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const A=require('../scripts/council-reporting-yilan-820-audit.cjs');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p)));
const original=require('../scripts/council-reporting-multicontest-audit.cjs').audit(read,{groups:{}});
test('Yilan six printed scopes extend but do not overwrite the previous 255 rows',()=>{
 const v=A.audit(read,original);
 a.deepEqual([v.rows,v.statisticsFields,v.stationRows,v.combined],[6,24,7,3]);
 a.deepEqual([v.groups['10002:plains'].rows,v.groups['10002:mountain'].rows],[134,127]);
});
test('Yilan gate rejects assigning an original reporting group to a legal village',()=>{
 const file=read(A.FILE).files[0].file;
 a.throws(()=>A.audit(p=>{const x=read(p);if(p===file)x.units.at(-1).unitId='invented-village';return x;},original));
});
