'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const C=require('../history-village-core.js'),checked=require('../scripts/council-reporting-hsinchu-811-amendment-intake.cjs');
const read=p=>JSON.parse(fs.readFileSync(p));
const parent=read('assets/history-2026.json'),reg=read('assets/village-geography.json'),features=read('assets/map-villages-current-4.json');
test('Hsinchu amendment keeps two combined groups whole and admits precisely 11 new map units',()=>{
 const bytes=fs.readFileSync('sources/villages/2026-hsinchu-indigenous-amendment-811/official-amendment-original.pdf');
 A.equal(crypto.createHash('sha256').update(bytes).digest('hex'),'58e106edcabbdc937ccab5bb60cc96c42b36c7a4112a18943ab080f4ca966f1d');
 for(const [b,n,c,arch] of [['plains',3,6,186],['mountain',18,16,172]]){
  const s=read('assets/village-elections/2026-council-'+b+'/10004.json');
  A.deepEqual(C.validate(s),[]);A.equal(C.shardGeometrySelection(reg,s).exactElectionDayBoundary,false);A.equal(C.shardReferenceMatches(s,features).size,n);
  A.equal(checked.audit(read,s,parent).checks,c);A.equal(checked.activeArchive(read,s,'assets/village-precincts/2026-council-reporting-10004-'+b+'-expanded.json'),arch);
  const bad=structuredClone(s);bad.units.at(-1).stationIds[0]='0250';A.throws(()=>checked.audit(read,bad,parent));
  const badMap=structuredClone(s);badMap.scopedReference.electionDayLegalBoundary=true;A.equal(C.shardReferenceMatches(badMap,features).size,0);
 }
});
