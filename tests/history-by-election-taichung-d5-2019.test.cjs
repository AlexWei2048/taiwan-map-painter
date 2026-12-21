'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const audit=require('../scripts/by-election-taichung-d5-2019-audit.cjs'),core=require('../history-by-election-core');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
test('Taichung D5 replay, partition, printed scopes, dated geometry and no legal boundary claim',()=>{
 const t=read('assets/history-by-elections.json').contests.find(x=>x.id===audit.id);
 const reference=core.villageReference(t.id);
 a.equal(crypto.createHash('sha256').update(fs.readFileSync(reference.file)).digest('hex'),reference.sha256);
 const r=audit.verify(read,t);a.deepEqual([r.units,r.voteCells,r.statisticsFields],[78,312,312]);
 const data=read(reference.returns),map=read(reference.file);
 const r2=core.villageReferenceRows(data,map);a.equal(r2.length,78);
 a.deepEqual(r2.find(x=>x.shape.id==='66000080013').unit.ballotVotes,[73,7,697,1018]);
 a.equal(core.villageReferenceRows(data,map.filter(x=>x.id!=='66000080013')),null);
});
