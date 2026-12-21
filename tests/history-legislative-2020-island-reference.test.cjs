const A=require('node:assert/strict'),test=require('node:test');
const L=require('../history-legislative.js'),map=require('../assets/map-legislative.json');
const all=['连江县','金门县','澎湖县','桃园市','新竹县'];
const snap=year=>({year,rows:all.map(county=>({level:'district',electorate:'regional',county,district:county+'第1选区'}))});
const asset=require('../assets/history-legislative-2020-island-reference.json');
test('only 2020 offshore regional shapes use dated historical reference paths',async()=>{
 const paths=[];
 const fetch=async path=>({ok:true,json:async()=>{paths.push(path);return path.includes('island-reference')?asset:path.includes('taoyuan-reference')?require('../assets/history-legislative-2020-taoyuan-reference.json'):path.includes('taichung-central-reference')?require('../assets/history-legislative-2020-taichung-central-reference.json'):map}});
 const m=await L.loadMap(fetch,2020), out=L.periodSingleMemberGeometry(snap(2020),m);
 const before=L.periodSingleMemberGeometry(snap(2024),m);
 for (const [i,c] of all.slice(0,3).entries()){
  const ref=asset.districts[i], row=out.find(f=>f.county===c);
  A.equal(row.d,ref.d); A.equal(row.id,'legislative-2020-'+c+'|1'); A.deepEqual(row.labelAnchor,ref.labelAnchor);
  A.equal(row.geometryReferenceSourceCount,[22,37,96][i]); A.equal(row.geometryQuality,'historical-reference');
  A.match(row.historicalBoundaryNote,/非投票日法定界线/);
  A.equal(before.find(f=>f.county===c).d,map.legislative.find(f=>f.county===c).d);
 }
 A.equal(out.find(f=>f.county==='新竹县').d,map.legislative.find(f=>f.county==='新竹县'&&f.number===1).d);
 A.notEqual(out.find(f=>f.county==='桃园市').d,map.legislative.find(f=>f.county==='桃园市'&&f.number===1).d);
});
