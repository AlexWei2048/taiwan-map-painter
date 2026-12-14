'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const seat=fs.readFileSync(path.join(__dirname,'../council-seats.js'),'utf8');
const by=fs.readFileSync(path.join(__dirname,'../history-by-election-ui.js'),'utf8');
function fixture(office,labels,districtNumbers){
 const state={level:office==='council'?'council':'legislative',labels,districtNumbers};
 const code=source.slice(source.indexOf('function districtMapNumber(f)'),source.indexOf('// The detail-map renderer'));
 return vm.runInNewContext(code+'\n({mapFeatureLabel,mapLabelsVisible,districtNumbersApplicable,districtNumbersVisible})',{state,boundaryOffice:()=>office,shownLabel:f=>f.name});
}
test('electoral number control is checked by default and follows area names in appearance panel',()=>{
 assert.match(html,/id="showLabels"[^>]*\/> 显示区域名称<\/label><label[^>]*id="districtNumberControls"[^>]*><input checked id="showDistrictNumbers"[^>]*\/> 显示选区编号/);
 assert.match(html,/#districtNumberControls\[hidden\]\{display:none!important\}/);
 assert.match(source,/districtLeaders:false,districtNumbers:true/);
 assert.match(source,/out\.districtNumbers=s\.districtNumbers!==false/);
});
test('numbered districts and geographic labels can be toggled independently',()=>{
 for(const office of ['council','legislative']){
  const district={number:'03',name:'第3选区',county:'台北市'};
  const town={name:'北投区',parentDistrictId:'d',county:'台北市'};
  for(const names of [true,false])for(const numbers of [true,false]){
   const h=fixture(office,names,numbers);
   assert.equal(h.mapFeatureLabel(district),numbers?'3':'');
   assert.equal(h.mapFeatureLabel(town),names?'北投区':'');
   assert.equal(h.mapLabelsVisible(),names||numbers);
   assert.equal(h.mapFeatureLabel({...district,name:'台北市第3选区（北投区）'}),numbers?'3':names?'北投区':'');
  }
  assert.equal(fixture(office,false,undefined).mapFeatureLabel(district),'3');
 }
});
test('other offices do not inherit the independent number toggle',()=>{
 for(const office of ['mayor','president','provincial-council','national-assembly']){
  assert.equal(fixture(office,false,true).districtNumbersApplicable(),false);
  assert.equal(fixture(office,false,true).mapLabelsVisible(),false);
 }
});
test('seat emblems stay separate from district-number text; by-elections honor separate appearance',()=>{
 assert.match(seat,/if\(number\?districtNumbersVisible\(\):state\.labels\)g\.append\(name\)/);
 assert.match(seat,/if\(number\?districtNumbersVisible\(\):state\.labels\)g\.append\(title\)/);
 assert.match(by,/named\.filter\(q=>q\.label&&\(state\.labels\|\|q\.districtNumber\)\)/);
 assert.match(by,/\$\('showDistrictNumbers'\)\.addEventListener\('change'/);
 assert.match(source,/\['labels','districtNumbers','districtLeaders','showTownBoundaries'\]/);
});
