'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const C=require('../history-village-core.js'),checked=require('../scripts/council-reporting-hsinchu-811-amendment-intake.cjs');
const read=p=>JSON.parse(fs.readFileSync(p));
const parent=read('assets/history-2026.json'),reg=read('assets/village-geography.json'),features=read('assets/village-history/2026-11-26-council-canonical/10004.json');
test('Hsinchu amendment keeps two combined groups whole and admits precisely the independently reviewed original scope',()=>{
 const bytes=fs.readFileSync('sources/villages/2026-hsinchu-indigenous-amendment-811/official-amendment-original.pdf');
 A.equal(crypto.createHash('sha256').update(bytes).digest('hex'),'58e106edcabbdc937ccab5bb60cc96c42b36c7a4112a18943ab080f4ca966f1d');
 for(const [b,n,c,arch,linked] of [['plains',168,3564,15,171],['mountain',176,4822,10,162]]){
  const live=read('assets/village-elections/2026-council-'+b+'/10004.json'),s=require('../scripts/council-reporting-hsinchu-776-three-whole-groups.cjs').prior776(require('../scripts/council-reporting-hsinchu-777-five-scope.cjs').prior777(live));if(b==='plains'){A.equal(checked.audit(read,live,parent).checks,c+18);A.deepEqual(checked.activeArchive(read,live,'assets/village-precincts/2026-council-reporting-10004-'+b+'-expanded.json'),{linked,archiveOnly:arch});}
  if(b==='mountain'){A.equal(checked.audit(read,live,parent).checks,c+41);A.deepEqual(checked.activeArchive(read,live,'assets/village-precincts/2026-council-reporting-10004-'+b+'-expanded.json'),{linked:linked+3,archiveOnly:arch-3});}
  A.deepEqual(C.validate(s),[]);A.equal(C.shardGeometrySelection(reg,s).exactElectionDayBoundary,false);A.equal(C.shardReferenceMatches(s,features).size,n);
  A.equal(checked.audit(read,s,parent).checks,c);A.deepEqual(checked.activeArchive(read,s,'assets/village-precincts/2026-council-reporting-10004-'+b+'-expanded.json'),{linked,archiveOnly:arch});
  const bad=structuredClone(s);bad.units.find(x=>x.sourceId==='776-777-direct-20261223').stationIds[0]='0250';A.throws(()=>checked.audit(read,bad,parent));
  const badNotice=structuredClone(s);badNotice.units.find(x=>x.sourceId==='822-official-notice-20261224').stationIds[0]='0250';A.throws(()=>checked.audit(read,badNotice,parent));
  const badMap=structuredClone(s);badMap.scopedReference.electionDayLegalBoundary=true;A.equal(C.shardReferenceMatches(badMap,features).size,0);
 }
});

