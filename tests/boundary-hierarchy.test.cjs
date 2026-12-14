'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');
const presetStart=app.indexOf('const BOUNDARY_PRESET=Object.freeze(');
const presetEnd=app.indexOf('\nconst defaults=()=>',presetStart);
assert.ok(presetStart>=0&&presetEnd>presetStart);
const styleFns=new Function('source',app.slice(presetStart,presetEnd)+
 ';const out={};migrateBoundaryStyle(out,source);return {preset:BOUNDARY_PRESET,previous:PREVIOUS_BOUNDARY_PRESET,out}') ;
const tierStart=app.indexOf('function primaryBoundaryTier(){');
const tierEnd=app.indexOf('\nfunction syncBorderControls(){',tierStart);
assert.ok(tierStart>=0&&tierEnd>tierStart);
const tierFns=new Function('state','councilCountyOverview','mayorTownBoundaryOverlay','townshipCountyOverview','BOUNDARY_PRESET',
 app.slice(tierStart,tierEnd)+';return {tier:primaryBoundaryTier(),keys:primaryBoundaryKeys(),key:borderControlKey,style:boundaryStyle,copy:copyMapAppearance}');
const readTier=(level,overview=false,townshipOverview=false)=>{
 const {preset}=styleFns({});const state={...preset,level,boundaryVisibility:{}};
 return {...tierFns(state,()=>overview,()=>false,()=>townshipOverview,preset),state};
};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

test('county > electoral > township boundaries use a balanced color and thickness hierarchy',()=>{
 const {preset}=styleFns({});
 assert.deepEqual(preset,{
  borderColor:'#A7B8B1',borderWidth:0.9,
  countyBorderColor:'#B6C5BE',countyBorderWidth:1.2,
  townBorderColor:'#CAD5CF',townBorderWidth:0.6,
  villageBorderColor:'#E3EAE6',villageBorderWidth:0.3
 });
 assert.ok(preset.countyBorderWidth>preset.borderWidth&&preset.borderWidth>preset.townBorderWidth&&preset.townBorderWidth>preset.villageBorderWidth);
 for(const [field,input]of [
  ['borderColor','boundaryColor'],['countyBorderColor','countyBoundaryColor'],['townBorderColor','townBoundaryColor'],['villageBorderColor','villageBoundaryColor']
 ]){
  const tag=html.match(new RegExp('<input[^>]*id="'+input+'"[^>]*>'))?.[0]||'';assert.ok(tag.includes('type="color"')&&tag.includes('value="'+preset[field]+'"'),input+' should have consistent HTML fallback');
 }
 assert.match(html,/app\.js\?v=[\w-]+/);
});

test('legacy saved default styles adopt the new initial appearance without changing custom colors',()=>{
 const {preset,previous,out}=styleFns({
  ...styleFns({}).previous,showTownBoundaries:false,
 });
 assert.deepEqual(Object.fromEntries(Object.keys(preset).map(k=>[k,out[k]])),preset);
 assert.deepEqual(out.boundaryVisibility,{});
 assert.equal(out.boundaryStyleRevision,3);
 const revision2={borderColor:'#738B82',borderWidth:.8,countyBorderColor:'#3C5D53',countyBorderWidth:1.4,townBorderColor:'#B1C3B9',townBorderWidth:.5,villageBorderColor:'#FFFFFF',villageBorderWidth:.25,boundaryStyleRevision:2};
 const migrated=styleFns(revision2).out;assert.deepEqual(Object.fromEntries(Object.keys(preset).map(k=>[k,migrated[k]])),preset);
 const changed=styleFns({
  ...previous,borderColor:'#445566',countyBorderWidth:2.7,townBorderColor:'#112233'
 }).out;
 assert.equal(changed.borderColor,'#445566');
 assert.equal(changed.countyBorderWidth,2.7);
 assert.equal(changed.townBorderColor,'#112233');
 assert.equal(changed.countyBorderColor,preset.countyBorderColor);
 assert.equal(changed.townBorderWidth,preset.townBorderWidth);
 const alreadySaved=styleFns({...previous,boundaryStyleRevision:2}).out;
 assert.equal(alreadySaved.borderWidth,previous.borderWidth,'intentional user old values stay as-is after migration');
 assert.equal(alreadySaved.countyBorderColor,previous.countyBorderColor);
 const invalid=styleFns({borderColor:'oops',townBorderWidth:25,countyBorderWidth:-4}).out;
 assert.equal(invalid.borderColor,preset.borderColor);
 assert.equal(invalid.townBorderWidth,3);
 assert.equal(invalid.countyBorderWidth,0);
});

test('explicit boundary controls retain their tier on every map layer',()=>{
 const expected={counties:'county',towns:'town',villages:'village',council:'district',legislative:'district'};
 for(const [level,tier] of Object.entries(expected)){
  const ui=readTier(level);
  assert.equal(ui.tier,tier);
  for(const [id,key] of [['boundaryColor','borderColor'],['countyBoundaryWidth','countyBorderWidth'],['townBoundaryColor','townBorderColor'],['villageBoundaryWidth','villageBorderWidth']])assert.equal(ui.key(id,key),key);
  for(const [t,w] of [['county','countyBorderWidth'],['district','borderWidth'],['town','townBorderWidth'],['village','villageBorderWidth']]){
   const configured=ui.state[w];
   ui.state.boundaryVisibility[t]=false;assert.equal(ui.style(t).width,0);
   assert.equal(ui.state[w],configured,'hiding preserves custom width');
   ui.state.boundaryVisibility[t]=true;assert.equal(ui.style(t).width,configured);
  }
  const copy=ui.copy({},ui.state);assert.deepEqual(copy.boundaryVisibility,ui.state.boundaryVisibility);assert.notEqual(copy.boundaryVisibility,ui.state.boundaryVisibility);
 }
 assert.equal(readTier('council',true).tier,'county');
 assert.equal(readTier('towns',false,true).tier,'county');
 const saved=styleFns({villageBorderWidth:1.2,villageBorderColor:'#ABCDEF',boundaryVisibility:{county:false,town:true,village:false,district:true,other:true}}).out;
 assert.equal(saved.villageBorderWidth,1.2);assert.equal(saved.villageBorderColor,'#ABCDEF');assert.deepEqual(saved.boundaryVisibility,{county:false,town:true,village:false,district:true});
 for(const id of ['showCountyBoundaries','showTownBoundaries','showVillageBoundaries','showDistrictBoundaries','showLabels'])assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
 assert.ok(app.includes('boundaryTiers[p.dataset.sharedBoundary]'));
 assert.ok(app.includes('state[borderControlKey(id,key)]='));
});
test('history sidebar exposes the six primary settings in order and one appearance panel',()=>{
 const ids=['historyOffice','historyNature','historyYear','historyScale','historyScopeHeading','historyMetric'];
 assert.ok(ids.every((id,i)=>!i||html.indexOf('id="'+id+'"')>html.indexOf('id="'+ids[i-1]+'"')));
 assert.ok(html.includes('<h2>地图外观</h2>'));
 assert.ok(!html.includes('<h2>外观与工具</h2>'));
});
