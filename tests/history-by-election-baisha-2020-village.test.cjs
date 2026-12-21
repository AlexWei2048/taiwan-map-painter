'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),path=require('node:path');
const C=require('../history-by-election-core.js');
const read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p),'utf8'));
test('2020 Baisha: 15 reference villages retain the official votes and both Chikan rows',()=>{
 const id='by:council:2020-09-05:澎湖县:3';
 const m=C.villageReference(id);assert.ok(m,'2020 Baisha reference map must be reachable');
 const d=read(m.returns),f=read(m.file),c=read('assets/history-by-elections.json').contests.find(c=>c.id===id);
 assert.equal(C.villageReferenceRows(d,f).length,15);
 assert.deepEqual(d.units.find(u=>u.villageOfficialCode==='10016030008').ballotVotes,[158,238,445]);
 assert.deepEqual(d.units.find(u=>u.villageOfficialCode==='10016030008').originalRowReferences,[{id:8,pdfPage:1},{id:9,pdfPage:1}]);
 assert.equal(d.ballotOrder[2].name,'宋昀芝');
 assert.deepEqual(d.units.reduce((a,u)=>a+u.turnout.valid,0),c.turnout.valid);
 assert.equal(d.mapRenderable,false,'reference geometry is not election-day legal geometry');
 require('../scripts/by-election-baisha-2020-village-audit.cjs').verify(read,c);
});
