'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),W=require('../history-workspace.js'),L=require('../history-legislative-data.js');
test('CSV scope follows explicit overview selection rather than stale map controls',()=>{
 const s={office:'mayor',year:2022,county:'高雄市',level:'town',view:'overview'};
 const x=W.csvScopeSelection(s,{scope:'town',county:'台北市',area:'北投区'},{focus:'旧选区',townFocus:'旧乡镇'});
 assert.equal(x.county,'台北市');assert.equal(x.area,'北投区');assert.equal(x.focus,'');assert.equal(x.level,'town');
 const all=W.csvScopeSelection(s,{scope:'all',county:'高雄市',area:'旧乡镇'});
 assert.equal(all.county,'');assert.equal(all.area,'');assert.equal(all.level,'county');
 const map=W.csvScopeSelection({...s,view:'map'},{scope:'all'},{focus:'district:regional|第1选区',townFocus:'甲区'});
 assert.equal(map.county,'高雄市');assert.equal(map.area,'甲区');assert.equal(map.focus,'district:regional|第1选区');
});
test('mayor and presidential town CSV only exports selected report geography',()=>{
 const r={level:'town',county:'甲县',town:'甲镇',name:'甲',votes:10,elected:true,number:1};
 const snapshot={rows:[{...r,type:'mayor'},{...r,type:'mayor',town:'乙镇',name:'乙'},{...r,type:'president'},{...r,type:'president',town:'乙镇',name:'乙'}]};
 for(const [f,office] of [[W.mayorTownCsv,'mayor'],[W.presidentialTownCsv,'president']]){
  const csv=f(snapshot,{year:2022,office,county:'甲县',area:'甲镇'});
  assert.ok(csv.includes('甲镇'));assert.ok(!csv.includes('乙镇'));assert.ok(csv.includes('"是"'));
 }
 const alias={rows:[{...r,type:'mayor',county:'臺北縣',town:'板橋市'}],mayorTownNames:[{county:'台北县',town:'板桥市',county_official:'臺北縣',town_official:'板橋市'}]};
 assert.equal(W.townExportRows(alias,{county:'台北县',area:'板桥市'},'mayor').length,1);
});
test('legislative district ID and combined town exports use exact selection; zero denominator is blank',()=>{
 const base={county:'甲县',electorate:'regional',level:'district',district:'第1选区',name:'甲',votes:0,number:1,party:'甲党'};
 const snapshot={office:'legislative',year:2024,contests:[{contest_id:'id1',county_name:'甲县',district_name:'第1选区',electorate:'regional'},{contest_id:'id2',county_name:'甲县',district_name:'第2选区',electorate:'regional'}],rows:[base,{...base,district:'第2选区',name:'乙',votes:20}],legislativeTownRows:[{...base,level:'town',town:'甲镇',votes:10},{...base,level:'town',town:'乙镇',votes:20},{...base,level:'town',electorate:'party',town:'甲镇',name:'甲名单',votes:5}]};
 const csv=L.exportCsv(snapshot,{year:2024,electorate:'regional',county:'甲县',scope:'district',area:'id1',level:'district'});
 assert.ok(csv.includes('第1选区'));assert.ok(!csv.includes('第2选区'));assert.ok(!csv.includes('0.00%'));
 const town=L.exportCsv(snapshot,{year:2024,electorate:'all',county:'甲县',scope:'town',area:'甲镇',level:'town'});
 assert.ok(town.includes('甲镇'));assert.ok(!town.includes('乙镇'));assert.ok(town.includes('甲名单'));
 const invalid=L.exportCsv(snapshot,{year:2024,electorate:'regional',county:'甲县',scope:'district',area:'invalid',level:'district'});
 assert.equal(invalid.trim().split(/\r?\n/).length,1);
});
