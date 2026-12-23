'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('app.js','utf8');
const fn=source.slice(source.indexOf('function geometryLayout('),source.indexOf('function identityPanelBounds('));
const transform=source.slice(source.indexOf('function standardGeographicTransform('),source.indexOf('// Archive maps use'));
const bounds=source.slice(source.indexOf('function bounds('),source.indexOf('const isNationwide='));
const f=(name,box)=>({name,county:name,box});
function layout(county,office,level,items,modern,historic,route={}){
 const state={county,level,workspaceMode:'history'},H={active:()=>true,office:()=>office,historicalCountyFeatures:()=>historic,routeSelection:()=>route};
 return new Function('state','data','History2022View','sceneSpec','compactArchiveMap','offshoreTownMap','furnitureFooterHeight','belowIslandTown','focusedCanvasArea','activeInsetDefinitions','archiveNarrowViewport',bounds+transform+fn+';return geometryLayout')(
 state,{counties:modern,towns:[]},H,()=>({width:1200,height:1026}),()=>true,()=>false,()=>126,()=>false,()=>false,()=>[],()=>false)(items);
}
test('pre-merger city town maps fit the historical area, not the same-named merged modern city',()=>{
 for(const [name,old,modern] of [
 ['台中市',[211.97,191.88,248.35,211.90],[193.25,153.06,351.64,230.41]],
 ['台南市',[129.26,388.38,159.22,419.78],[123.55,332.35,224.67,424.11]],
 ['高雄市',[159.00,447.07,182.92,491.66],[147.14,322.39,287.66,497.34]]]){
  const historic=[f(name,old)],now=[f(name,modern)];
  const items=[{...f(name,old),name:'当届乡镇范围'}];
  const countyFit=layout(name,'mayor','counties',historic,now,historic),town=layout(name,'mayor','towns',items,now,historic);
  assert.ok(Math.abs(town.scale/countyFit.scale-1)<0.001,name+' county/town fit must match');
  assert.ok(Math.abs(town.tx-countyFit.tx)<0.01&&Math.abs(town.ty-countyFit.ty)<0.01,name+' center must match');
 }
});
test('focused historical towns fit selected geometry rather than the whole county',()=>{
 const county='台中市',whole=[f(county,[0,0,100,200])],item=[{name:'中区',county,box:[35,65,40,72]}];
 const fit=layout(county,'mayor','towns',item,whole,whole,{townFocus:'中区'});
 assert.ok(fit.scale>100,'focused small town should fill the map');
 const cx=(35+40)/2*fit.scale+fit.tx,cy=(65+72)/2*fit.scale+fit.ty;
 assert.ok(Math.abs(cx-600)<.01&&Math.abs(cy-(56+875)/2)<.01);
});
