const test=require('node:test');
const assert=require('node:assert/strict');
const R=require('../site-routing.js');
test('Shareable history routes round trip without project data',()=>{
 const route={mode:'history',office:'council',year:2022,county:'基隆市',area:'第1选举区',level:'district',metric:'share',electorate:'regional',candidate:'基隆市|区域|第1选举区|1|姓名',view:'overview',scope:'district',overviewArea:'2022:district/1',predictions:{private:1}};
 const hash=R.format(route);
 assert.match(hash,/^#\/history\/council\/2022\//);
 const out=R.parse(hash);
 for(const k of ['mode','office','year','county','area','level','metric','electorate','candidate','view','scope','overviewArea'])assert.equal(out[k],route[k]);
 assert.ok(!hash.includes('private'));assert.equal(out.predictions,undefined);
});
test('Cycle years, future and free routes',()=>{
 assert.equal(R.parse(R.format({mode:'history',office:'mayor',year:2010,yearLabel:'2009/2010'})).year,2010);
 assert.equal(R.parse('#/history/council/1994').year,1994);
 assert.deepEqual(R.parse(R.format({mode:'free',level:'town',county:'台北市'})),{mode:'free',level:'town',county:'台北市'});
 assert.equal(R.parse(R.format({mode:'prediction',office:'mayor',county:'高雄市',level:'town'})).level,'town');
});
test('Malformed routes safely rejected; unknown parameters ignored',()=>{
 for(const h of ['#oops','#/history/foo/2024','#/history/mayor/xxx','#/history/mayor/2022/%ZZ','#/free/unknown','#/prediction/2024/mayor'])assert.equal(R.parse(h),null);
 assert.equal(R.parse('#/history/mayor/2022?predictions=private').predictions,undefined);
});

test('Legacy forecast bookmarks restore geography only, keeping specific council electorate where possible',()=>{
 assert.deepEqual(R.canvasRoute(R.parse('#/prediction/2026/mayor/'+encodeURIComponent('台北市')+'?level=overlay&candidate=private')),{mode:'free',level:'town',county:'台北市'});
 assert.deepEqual(R.canvasRoute(R.parse('#/prediction/2026/council/'+encodeURIComponent('花莲县')+'?scope=mountain')),{mode:'free',level:'council',county:'花莲县',electorate:'mountain'});
 assert.deepEqual(R.canvasRoute(R.parse('#/prediction/2026/township')),{mode:'free',level:'town',county:''});
 assert.equal(R.canvasRoute({mode:'history'}),null);
});
test('Fresh canvas no longer overrides free defaults with a prediction session',()=>{
 const fs=require('node:fs'),app=fs.readFileSync('app.js','utf8'),workspace=fs.readFileSync('workspace-ui.js','utf8');
 assert.match(app,/const defaults=\(\)=>\(\{[^\n]*workspaceMode:'free'/);
 assert.doesNotMatch(workspace,/if\(!localStorage\.getItem\(KEY\)\)\{state\.workspaceMode='prediction'/);
});

test('Empty homepage uses the 2026 county mayor candidate results; explicit routes are preserved',()=>{
 const home='#/history/mayor/2026?level=county&metric=party&view=candidates';
 assert.equal(R.initialHash(''),home);
 assert.deepEqual(R.parse(R.initialHash('')),{mode:'history',office:'mayor',year:2026,county:'',level:'county',metric:'party',view:'candidates'});
 for(const hash of ['#/free/county','#/history/mayor/2022/台北市','#/history/council/2026?level=village','#/prediction/2026/mayor','#plan-v1=example','#invalid'])assert.equal(R.initialHash(hash),hash);
});
