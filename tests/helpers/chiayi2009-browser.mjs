import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const read=async f=>JSON.parse(await readFile(new URL('../../'+f,import.meta.url),'utf8')),proofFile='reports/research-handoffs/20261229-2009-chiayi-county-glyph4/proof.json';
export async function assertChiayi2009CountyReferences(p,office,ballot,{dom=true}={}){
 const raw=await readFile(new URL('../../'+proofFile,import.meta.url)),P=JSON.parse(raw),q=P.shards[office+'-'+ballot],extra=await read(P.geometry.extraFile);
 assert.equal(createHash('sha256').update(raw).digest('hex'),'e4cc67b984a5841d6e389c974d6e86679fed2451c10f2662899dc587e3e4e2c8');assert.equal(P.exactElectionDayBoundary,false);assert.equal(Object.keys(q.rows).length,4);
 const actual=await p.evaluate(async({q,extra,dom})=>{
  const d=HistoryVillages.getData(),C=HistoryVillageCore,s=d.shards.find(s=>s.countyCode==='10010'&&s.year===2009),old={...s};delete old.chiayi2009CountyGlyphReference;
  const registry=await fetch('assets/village-geography.json').then(r=>r.json()),op=C.shardGeometrySelection(registry,old),f=(await Promise.all(op.files.map(x=>fetch(x).then(r=>r.json())))).flat(),m=C.shardReferenceMatches(old,f),g=C.shardCombinedReferences(old,f),newIds=new Set(Object.keys(q.rows)),scopeIds=new Set(s.units.map(u=>u.id)),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),now=[...d.matches].filter(([id])=>scopeIds.has(id)),groups=[...d.combined].filter(([id])=>scopeIds.has(id)),locations=[...d.displayOnly].filter(([id])=>scopeIds.has(id));
  return {old:m.size,now:now.length,oldPreserved:eq([...m],now.filter(([id])=>!newIds.has(id))),groups:eq([...g],groups)&&groups.length===0,locations:locations.length,legal:d.geometryByCounty.get('10010').exactElectionDayBoundary,rows:Object.entries(q.rows).map(([id,r])=>{const u=s.units.find(u=>u.id===id),x=d.matches.get(id),shape=extra.find(a=>a.id===r.mapId),els=dom?[...document.querySelectorAll('#villageMap path[data-unit]')].filter(el=>el.dataset.unit===id):[];return {original:eq(u,r.unit),source:x?.sourceReportingKey===u.originalReportingKey,identity:x?.id===r.mapId&&x?.townId===u.townCode&&x?.nameOfficial===u.nameOfficial&&x?.exactElectionDayBoundary===false,geometry:x?.d===shape?.d,dom:!dom||(els.length===1&&els[0].getAttribute('d')===shape?.d&&els[0].dataset.locationOnly!=='true'&&els[0].getAttribute('aria-label')?.includes(u.name)),zero:u.statistics.registered_voters!==0||C.result(u,s.candidates).leaders.length===0};})};
 },{q,extra,dom});
 assert.deepEqual([actual.old,actual.now,actual.oldPreserved,actual.groups,actual.locations,actual.legal],[353,357,true,true,0,false]);assert.ok(actual.rows.every(x=>Object.values(x).every(Boolean)));return 4;
}
