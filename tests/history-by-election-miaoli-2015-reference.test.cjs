const {readFileSync}=require('node:fs'), path=require('node:path'),crypto=require('node:crypto'),a=require('node:assert/strict'),test=require('node:test'),C=require('../history-by-election-core.js');
const read=p=>JSON.parse(readFileSync(path.join(__dirname,'..',p),'utf8'));
const id='by:legislative:2015-02-07:苗栗县:2';
test('2015 Miaoli reference renders only 140 independently supported village rows and keeps combined votes uncolored',()=>{
 const m=C.villageReference(id);
 a.ok(m,'the checked 2014-09 reference map is registered');
 a.deepEqual([m.count,m.combinedOnlyTown,m.combinedOnlyVillages], [140,'卓蘭鎮',['坪林里','西坪里']]);
 const d=read(m.returns),raw=readFileSync(path.join(__dirname,'..',m.file));a.equal(crypto.createHash('sha256').update(raw).digest('hex'),m.sha256);
 const shapes=JSON.parse(raw),r=C.villageReferenceRows(d,shapes);
 a.equal(r?.length,140);a.equal(r.filter(x=>x.unit.townNameAsPrinted==='卓蘭鎮').length,9);
 a.equal(r.reduce((s,x)=>s+x.unit.turnout.valid,0),80094);
 a.ok(!r.some(x=>x.shape.id==='10005070011'||x.shape.id==='10005070005'||m.combinedOnlyVillages.includes(x.unit.villageNameAsPrinted)&&x.unit.townNameAsPrinted==='卓蘭鎮'));
 a.equal(C.villageReferenceRows(d,[{...shapes[0],id:'10005070011',townId:'10005070'},...shapes.slice(1)]),null);
 a.equal(C.villageReferenceRows(d,[...shapes.slice(1),shapes[1]]),null);
 a.equal(C.villageReferenceRows({...d,publicationStatus:'official-form8-village-results'},shapes),null);
 const c=read('assets/by-election-combined-village-returns.json').cases[id].groups[0];
 a.deepEqual(c.stations,['243']);a.deepEqual(c.ballotVotes,[81,175,3]);a.equal(c.turnout.valid,259);
});
