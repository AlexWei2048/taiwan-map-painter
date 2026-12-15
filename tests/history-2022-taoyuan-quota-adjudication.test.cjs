'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.join(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
test('PR157: Taoyuan quota mirrors and original council-town source provenance are consistent',()=>{
 const raw=fs.readFileSync(path.join(root,'assets/history-2022.json')),s=JSON.parse(raw),m=read('assets/history-council-districts-2022.json'),a=read('assets/history-council-town-2022.json');
 const c=s.contests.filter(x=>x.contest_id==='2022-council:11e471a629f871a79767'),d=m.rows.filter(x=>x.id==='2022:桃園市:plains:桃園市第13選舉區');
 assert.equal(c.length,1);assert.equal(d.length,1);assert.equal(c[0].seats,4);assert.equal(d[0].seats,4);assert.equal(c[0].reserved_seats,1);assert.equal(d[0].womenReserved,1);
 assert.equal(a.baseSnapshotSha256,crypto.createHash('sha256').update(raw).digest('hex'));
 assert.equal(a.contests.length,215);assert.equal(a.contests.reduce((n,c)=>n+c.rows.length,0),5349);
 assert.ok(a.contests.every(c=>c.source_snapshot_sha256==='932854cb226a21728cc8e227c7bfa6a3dafc3cb85c4c30b73b1c9e5723950336'));
});
