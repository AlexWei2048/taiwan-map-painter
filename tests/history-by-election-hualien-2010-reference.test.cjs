const t=require('node:test'),a=require('node:assert/strict'),C=require('../history-by-election-core.js');
const id='by:legislative:2010-02-27:花蓮县:all',m=C.villageReference(id),d=require('../'+m.returns),f=require('../'+m.file);
const groups=require('../assets/by-election-combined-village-returns.json').cases[id].groups;
t('Hualien: 171 exact single village reference shapes and three retained joint counts',()=>{
 const v=C.villageReferenceRows(d,f);
 a.deepEqual([v.length,new Set(v.map(r=>r.shape.town)).size,v.filter(r=>r.shape.town==='花蓮市').length],[171,13,39]);
 a.deepEqual([v.reduce((s,r)=>s+r.unit.turnout.valid,0),groups.reduce((s,g)=>s+g.turnout.valid,0)],[80316,1175]);
 a.ok(v.every(r=>!m.withheldVillages.some(h=>h[2]===r.shape.id)));
 a.deepEqual(groups.flatMap(g=>g.stations),m.combinedStations);
 a.equal(require('node:crypto').createHash('sha256').update(require('node:fs').readFileSync(require.resolve('../'+m.file))).digest('hex'),m.sha256);
});
t('Hualien: a combined station or a withheld village cannot be displayed as individual votes',()=>{
 const bad=structuredClone(d);bad.units[0].originalRowReferences[0].id='022';
 a.equal(C.villageReferenceRows(bad,f),null);
 const badShape=structuredClone(f);badShape[0].id='10015010003';
 a.equal(C.villageReferenceRows(d,badShape),null);
});
