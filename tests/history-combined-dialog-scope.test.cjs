'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.env.DIALOG_SCOPE_TEST_ROOT||path.resolve(__dirname,'..');
const src=fs.readFileSync(path.join(root,'history-2022.js'),'utf8'),Core=require(path.join(root,'history-core.js'));
const from=src.indexOf(' let scopeIndexSnapshot=null,scopeIndex=null;'),to=src.indexOf(' function historicalDistrictFor(f){',from);
assert(from>=0&&to>from,'actual production function boundaries changed; review fixture');
const declared=src.slice(from,to);
const snapshotData={rows:[
 {level:'town',electorate:'regional',county:'新北市',town:'三重区',district:'新北市第02选区'},
 {level:'town',electorate:'regional',county:'新北市',town:'三重区',district:'新北市第03选区'},
 {level:'town',electorate:'regional',county:'新北市',town:'芦洲区',district:'新北市第02选区'},
 {level:'town',electorate:'plains',county:'新北市',town:'乌来区',district:'平地少数民族'},
 {level:'town',electorate:'mountain',county:'新北市',town:'乌来区',district:'山地少数民族'}
]};
const district={county:'新北市',name:'新北市第03选区',number:3,electorate:'regional'};
const town=ballot=>({county:'新北市',name:'三重区',electorate:ballot});
const cfg=(legislativeBallot='all',legislativeYear=2012,scale='county')=>({legislativeBallot,legislativeYear,scale});
function harness(opts={}){
 const children=[],node={hidden:false,replaceChildren(){children.length=0},append(...items){children.push(...items)}};
 const document={createElement(tagName){return{tagName,textContent:''}}};
 const state={legislativeMode:true,legislativeBallot:'all',legislativeYear:2012,scale:'county',kind:'legislative',province:false,assembly:false,...opts};
 return new Function('state','HistoryCore','snapshotData','document','node','children',`
 const {legislativeMode,legislativeBallot,legislativeYear,scale,kind}=state;
 const allLegislative=()=>legislativeMode&&['all','minority'].includes(legislativeBallot);
 const combinedIdentities=()=>legislativeBallot==='minority'?['plains','mountain']:legislativeYear<2008?['regional','plains','mountain']:['regional','party','plains','mountain'];
 const legislativeTownView=()=>legislativeMode&&scale==='town';
 const regionalLegislativeTownView=()=>legislativeMode&&legislativeBallot==='regional'&&scale==='town';
 const councilTownView=()=>!legislativeMode&&kind==='council'&&scale==='town';
 const provinceMode=()=>state.province,assemblyMode=()=>state.assembly,councilScopeText=()=> '原议员选区范围';
 const norm=String,mainlandTerms=String,recordsInView=()=>snapshotData.rows;
 const legislativeAreaGeometry=null,el=()=>node;
 ${declared}
 return {scope:legislativeScopeText,overview:f=>typeof dialogOverviewLabel==='function'?dialogOverviewLabel(f):undefined,render(f,d){renderDialogScope(f,d);return {hidden:node.hidden,text:children.filter(c=>typeof c==='string').join(''),links:children.filter(c=>c.tagName==='a').map(c=>({href:c.href,text:c.textContent}))}}};
 `)(state,Core,snapshotData,document,node,children);
}
test('combined four-panel district is regional, not minority; split village scope stays qualified',()=>{
 const h=harness(cfg());
 assert.match(h.scope(district),/^三重区（部分里）；具体里别以当届选区公告为准$/);
 assert.match(h.render(district).text,/三重区（部分里）/);
 assert.equal(h.render(district).hidden,false);
 const stand=harness(cfg('regional'));assert.deepEqual(h.render(district),stand.render(district));
 const county={county:'新北市',name:'新北市',electorate:'regional'};
 assert.equal(h.scope(county),'本县市汇总，包含本县市各区域民代选区。');
 const missing={county:'新北市',name:'新北市第99选区',number:99,electorate:'regional'};
 assert.equal(h.scope(missing),'当届乡镇市区范围尚待核实');
});
test('actual plain and mountain panels each retain their own attribution; party and unknown stay hidden',()=>{
 for(const mode of ['all','minority'])for(const scale of ['county','town']){
  const h=harness(cfg(mode,2012,scale));
  for(const [ballot,word] of [['plains','平地'],['mountain','山地']]){
   const r=h.render(town(ballot));assert.equal(r.hidden,false);assert.match(r.text,new RegExp('^全部地区的'+word+'少数民族选区'));
   assert.match(r.text,/并非独立选区/);
  }
  assert.deepEqual(h.render(town('party')),{hidden:true,text:'',links:[]});
  assert.deepEqual(h.render(town('unknown')),{hidden:true,text:'',links:[]});
 }
 const h=harness(cfg('all',2004));assert.equal(h.render(town('party')).hidden,true);
 const stand=harness(cfg('party'));assert.equal(stand.render(town('party')).hidden,true);
 assert.equal(harness(cfg('all',2012,'town')).render(town('regional')).text,'本地区分票统计；当选依据原选区正式结果。');
});
test('selected actual regional panel alone receives 2020/2024 legal scope links',()=>{
 const f={...district,scope:'三重区原公告范围',scopeEvidence:{documentNumber:'1083150480',source:'https://example.test/original.pdf',pdfPage:12}};
 for(const mode of ['all','regional']){
  const h=harness(cfg(mode,2020));assert.equal(h.render(f).text,'三重区原公告范围 · ');
  assert.deepEqual(h.render(f).links,[{href:'https://example.test/original.pdf#page=12',text:'2020年当届选区公告'}]);
  assert.deepEqual(harness(cfg(mode,2024)).render(district).links,[{href:'https://2024.cec.gov.tw/data/file/03636e7bc6dc417f8f2293d27b690b25.pdf',text:'当届完整里别公告'}]);
 }
 for(const ballot of ['party','plains','mountain'])for(const year of [2020,2024]){
  assert.deepEqual(harness(cfg('all',year)).render({...f,electorate:ballot}).links,[]);
 }
 assert.deepEqual(harness(cfg('all',2020)).render({...f,scopeEvidence:{...f.scopeEvidence,documentNumber:'other'}}).links,[]);
});
test('overview must not claim the hidden regional district route in combined state; real scopes remain available',()=>{
 const h=harness(cfg());
 assert.equal(h.overview(district),'');
 assert.equal(h.overview({...district,name:'新北市'}),'查看本县市全部票种概况');
 for(const b of ['party','plains','mountain'])assert.equal(h.overview(town(b)),'查看本乡镇市区全部票种概况');
 assert.equal(harness(cfg('minority')).overview(town('plains')),'查看本乡镇市区少数民族票种概况');
 assert.equal(harness(cfg('all',2012,'town')).overview(town('regional')),'查看本乡镇市区全部票种概况');
 assert.equal(harness(cfg('regional')).overview(district),'查看本选区概况');
 assert.equal(harness(cfg('regional',2012,'town')).overview(town('regional')),'查看本乡镇市区概况');
 assert.match(src,/overviewButton\.hidden=!window\.HistoryWorkspace\?\.openFeatureOverview\|\|!overviewLabel/);
 assert.match(src,/overviewButton\.onclick=overviewLabel\?\(\)=>\{dialog\.close\(\);window\.HistoryWorkspace\?\.openFeatureOverview\?\.\(f\)\}:null/);
});
test('nonlegislative and separate assembly/province result scope behavior stays intact',()=>{
 const council=harness({legislativeMode:false,kind:'council'});
 assert.equal(council.render(district).text,'原议员选区范围');
 assert.equal(council.overview(district),'查看本议员选区概况');
 assert.equal(harness({legislativeMode:false,kind:'council',scale:'town'}).render(district).text,'本地区分票统计；当选依据原选区正式结果。');
 assert.equal(harness({province:true}).render(district).text,'法定选区为新北市；乡镇为分票范围。');
 assert.equal(harness({assembly:true}).render(district).text,'本地区名单票统计；不分配当地当选席次。');
});
test('both entries pin real loader content and retain separate combined dialog semantic revision',()=>{
 const crypto=require('node:crypto'),loader=fs.readFileSync(path.join(root,'history-loader.js'));
 const hash=crypto.createHash('sha1').update('blob '+loader.length+'\0').update(loader).digest('hex');
 const s=loader.toString('utf8');assert.equal(s.split("versions['history-2022.js']+='-combined-dialog-scope-ballot-v1';").length,2);
 for(const f of ['index.html','map-v60.html']){
  const html=fs.readFileSync(path.join(root,f),'utf8');
  const tags=html.match(/<script\b[^>]*\bsrc="history-loader\.js\?v=[^"]+"[^>]*>/g)||[];
  assert.equal(tags.length,1);
  assert.ok(tags[0].includes('src="history-loader.js?v=loader-'+hash+'"'));
  assert.equal(tags[0].split(' data-history-dialog-scope-version="-combined-dialog-scope-ballot-v1"').length,2);
 }
});
