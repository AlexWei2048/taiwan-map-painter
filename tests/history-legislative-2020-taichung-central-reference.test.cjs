'use strict';
const A=require('node:assert/strict'),test=require('node:test'),L=require('../history-legislative.js');
const map=require('../assets/map-legislative.json'),raw=require('../assets/history-legislative-2020.json');
const ref=require('../assets/history-legislative-2020-taichung-central-reference.json');
const ty=require('../assets/history-legislative-2020-taoyuan-reference.json'), is=require('../assets/history-legislative-2020-island-reference.json');
test('Taichung 2020 districts 4, 5, 6 use screened dated references, not modern exact boundaries',async()=>{
 const requested=[];
 const get=async url=>({ok:true,json:async()=>{requested.push(url);return url.includes('taichung-central-reference')?ref:url.includes('taoyuan-reference')?ty:url.includes('island-reference')?is:map}});
 const loaded=await L.loadMap(get,2020);
 A.ok(requested.some(u=>u.includes('taichung-central-reference')));
 const output=L.periodSingleMemberGeometry(raw,loaded,map);
 const rows=output.filter(d=>d.county==='台中市');
 A.equal(rows.length,8);
 const used=rows.filter(d=>d.geometryQuality==='historical-reference');
 A.deepEqual(used.map(d=>[d.number,d.geometryReferenceSourceCount]).sort((a,b)=>a[0]-b[0]),[[4,64],[5,78],[6,72]]);
 for(const d of used){A.match(d.historicalBoundaryNote,/非投票日法定界线/);A.equal(d.scopeEvidence.geometryVerified,false);A.equal(d.d,ref.districts.find(x=>x.number===d.number).d)}
 const skipped=rows.filter(d=>!used.includes(d));A.deepEqual(skipped.map(d=>d.number).sort((a,b)=>a-b),[1,2,3,7,8]);
 for(const d of skipped){A.match(d.historicalBoundaryNote,/示意/);A.equal(d.geometryReferenceSourceCount,undefined);}
 A.equal(output.filter(d=>d.county==='桃园市'&&d.geometryQuality==='historical-reference').length,6);
 A.equal(output.filter(d=>['连江县','金门县','澎湖县'].includes(d.county)&&d.geometryQuality==='historical-reference').length,3);
});
test('Taichung supplied exact-boundary or out-of-scope geometry is rejected as reference',async()=>{
 delete require.cache[require.resolve('../history-legislative.js')];const Fresh=require('../history-legislative.js');
 const invalid=structuredClone(ref);invalid.verifiedElectionDayLegalGeometry=true;
 const get=async url=>({ok:true,json:async()=>url.includes('taichung-central-reference')?invalid:url.includes('taoyuan-reference')?ty:url.includes('island-reference')?is:map});
 const loaded=await Fresh.loadMap(get,2020);
 A.ok(!loaded.taichungCentral2020);
 A.ok(Fresh.periodSingleMemberGeometry(raw,loaded,map).filter(f=>f.county==='台中市').every(f=>f.geometryQuality!=='historical-reference'));
});
