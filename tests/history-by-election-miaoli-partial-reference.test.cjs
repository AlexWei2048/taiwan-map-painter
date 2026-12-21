const fs=require('node:fs'),path=require('node:path'),test=require('node:test'),a=require('node:assert/strict'),crypto=require('node:crypto'),C=require('../history-by-election-core.js');
const root=path.join(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const id='by:legislative:2009-03-14:苗栗县:1', returns='assets/historical-by-election-returns/2009-miaoli-d1-village-results.json', geography='assets/by-election-village-reference/miaoli-2009/10005-zoned.json';
test('Miaoli 2009 keeps precinct totals and shows the 23 old Zhunan boundaries in a separate panel',()=>{
 const m=C.villageReference(id),d=read(returns);
 a.equal(m.count,130); const g=read(geography);
 a.equal(m.sha256,crypto.createHash('sha256').update(fs.readFileSync(path.join(root,geography))).digest('hex'));
 const found=C.villageReferenceRows(d,g), panels=C.villageReferencePanels(id,found);
 a.equal(found.length,130);a.equal(d.units.length,130);a.equal(found.reduce((s,r)=>s+r.unit.turnout.valid,0),81792);
 a.deepEqual(panels.map(p=>[p.id,p.rows.length]),[['main',107],['zhunan-historical',23]]);
 a.equal(new Set(found.map(r=>r.unit.townNameAsPrinted)).size,8);
 const zh=found.find(r=>r.unit.villageNameAsPrinted==='佳興里');
 a.equal(zh.shape.id,'10005040023'); a.equal(zh.unit.sourceKey.at(-1),'0011');
 const j=g.findIndex(f=>f.id===zh.shape.id), copy=g.slice();copy[j]={...copy[j],id:'10005040025'};
 for(const bad of [g.slice(1),copy,[...g.slice(1),g[1]]])a.equal(C.villageReferenceRows(d,bad),null);
 const held=d.units.find(r=>r.townNameAsPrinted==='竹南鎮');
 a.equal(C.villageReferenceRows({...d,units:d.units.map(r=>r===held?{...r,ballotVotes:[99,200]}:r)},g),null);
});
