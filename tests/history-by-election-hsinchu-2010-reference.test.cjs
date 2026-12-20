const t=require('node:test'),a=require('node:assert/strict');
const C=require('../history-by-election-core.js'), fs=require('node:fs'), crypto=require('node:crypto');
const id='by:legislative:2010-02-27:新竹县:all',m=C.villageReference(id),d=require('../'+m.returns);
const shapes=require('../'+m.file);
t('Hsinchu 2010 184 official single villages match only reference shapes; no inferred attribution',()=>{
 const out=C.villageReferenceRows(d,shapes);
 a.equal(crypto.createHash('sha256').update(fs.readFileSync(require.resolve('../'+m.file))).digest('hex'),m.sha256);
 a.equal(out.length,184); a.equal(new Set(out.map(x=>x.shape.town)).size,13);
 a.equal(out.filter(x=>x.shape.town==='竹東鎮').length,23);
 a.equal(out.filter(x=>x.shape.town==='北埔鄉').length,8);
 a.equal(out.reduce((s,x)=>s+x.unit.turnout.valid,0),124150);
 a.deepEqual(m.withheldVillages.map(x=>x[2]),['10004020006','10004020012','10004090004']);
 a.ok(out.every(x=>!m.withheldVillages.some(h=>h[2]===x.shape.id)));
});
t('Hsinchu cannot map a held shape, a disputed source station, or a mismatched set of source stations',()=>{
 const changed=structuredClone(shapes),i=changed.findIndex(x=>x.town==='竹東鎮');changed[i].id='10004020006';
 a.equal(C.villageReferenceRows(d,changed),null);
 const bad=structuredClone(d);bad.units[0].originalRowReferences[0].id='310';
 a.equal(C.villageReferenceRows(bad,shapes),null);
 const no=structuredClone(d);no.groupEvidence.stationIds[0]='310';
 a.equal(C.villageReferenceRows(no,shapes),null);
});
