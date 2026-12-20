'use strict';
const t=require('node:test'),a=require('node:assert/strict');
const v=require('../scripts/by-election-taitung-2010-village-audit.cjs');
const read=p=>require('../'+p);
const c=read('assets/history-by-elections.json').contests.find(x=>x.id===v.id);
const d=read(v.file),e=read(v.evidence),r=read(v.archive);
t('accepts only 110 Taitung villages; six joint groups and five township-only rows stay excluded',()=>{
 const x=v.verify(c,d,e,r);
 a.deepEqual([x.units,x.voteCells,x.statisticsFields,x.partialCoverage,x.mapRenderable],[110,330,440,true,false]);
 a.deepEqual(x.fields,[]);
 const y={id:'village:'+v.id,status:{}};
 v.apply(read,{contests:[c]},[y]);a.equal(y.state,'partial');a.equal(y.verifiedElectionRoster,undefined);
});
t('rejects inserted shared precincts, mislabeled glyphs, changed totals or fabricated geometry',()=>{
 for(const mutate of [
  x=>{x.units[0].originalRowReferences[0].id=69},x=>{x.units[0].turnout.valid++},
  x=>{x.units.find(u=>u.villageOfficialCode==='10014030005').villageNameAsPrinted='里壟里'},
  x=>{x.units.find(u=>u.villageOfficialCode==='10014110001').villageOfficialCode='10014110002'},
  x=>{x.mapRenderable=true},
 ]){const x=structuredClone(d);mutate(x);a.throws(()=>v.verify(c,x,e,r));}
 const held=structuredClone(e);held.heldStations.pop();a.throws(()=>v.verify(c,d,held,r));
 const badArchive=structuredClone(r);badArchive.precincts.find(r=>r.precinct_number===78).vote_1++;a.throws(()=>v.verify(c,d,e,badArchive));
});
