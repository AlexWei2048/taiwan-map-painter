const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),crypto=require('node:crypto'),C=require('../history-by-election-core.js');
const id='by:legislative:2010-01-09:桃園县:2',m=C.villageReference(id);
const read=p=>JSON.parse(fs.readFileSync(p));
test('2010 Taoyuan D2 reference joins exactly 93 official coded villages and preserves all recorded values',()=>{
 const g=read(m.file),d=read(m.returns),a=C.villageReferenceRows(d,g);
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync(m.file)).digest('hex'),m.sha256);
 assert.equal(a.length,93);
 const counts={};for(const {shape,unit} of a){assert.equal(shape.id,unit.villageOfficialCode);counts[shape.town]=(counts[shape.town]??0)+1;}
 assert.deepEqual(counts,{'楊梅鎮':29,'大園鄉':18,'觀音鄉':23,'新屋鄉':23});
 assert.deepEqual(d.ballotOrder.map((_,i)=>a.reduce((s,x)=>s+x.unit.ballotVotes[i],0)),[32915,1652,49696]);
 assert.deepEqual(['electorate','ballots','valid','invalid'].map(k=>a.reduce((s,x)=>s+x.unit.turnout[k],0)),[215593,84691,84263,428]);
 assert.equal(d.mapRenderable,false);
 assert.notEqual(m.file,C.villageReference('by:legislative:2010-02-27:桃園县:3').file);
 const bad=g.map(x=>({...x}));bad[0].id=bad[0].id.slice(0,8)+'999';assert.equal(C.villageReferenceRows(d,bad),null);
 assert.equal(C.villageReferenceRows(d,g.slice(1)),null);
});
