const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const app=fs.readFileSync('app.js','utf8');
const src=app.slice(app.indexOf('function leaderIn('),app.indexOf('/* A shared orthogonal callout router.'))+app.slice(app.indexOf('function mapLeaderSegments('),app.indexOf('\nfunction activeInsetDefinitions(){'));
const area={left:20,right:980,top:30,bottom:760},t={scale:1,tx:0,ty:0,area};
const overlap=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
function layout(level='council',overrides={}){
 const state={level,county:'高雄市',labels:true,legend:{show:false},...overrides};
 return new Function('state','data','featureElectorate','shownLabel','regionContains','leaderOverlap','leaderIn',
  'contentArea','sceneSpec','legendBox','svgEl','paint','$','identityPanelsActive','view','leaderFrames','boundaryOffice',
  src+';return {labelLayout,mapOrderedLabelRows}')(
  state,{counties:[]},()=> 'regional',f=>f.name,
  (f,x,y)=>x>=f.box[0]&&x<=f.box[2]&&y>=f.box[1]&&y<=f.box[3],overlap,
  (x,y,b)=>x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3],()=>area,()=>({height:900}),()=>null,
  ()=>{},()=>{},()=>null,()=>false,{},()=>[],()=>state.level);
}
const tiny=(id,x,y)=>({id,county:'高雄市',name:'狭小区域'+id,center:[x,y],box:[x-3,y-3,x+3,y+3]});
test('Crowded official district numbers are complete, equally sized and keep their original values',()=>{
 const items=Array.from({length:15},(_,i)=>({...tiny('d'+(i+1),400,300+i*7),number:i+1,name:'第'+(i+1)+'选区'}));
 const before=JSON.stringify(items),labels=layout().labelLayout(items,t,15);
 assert.equal(labels.length,items.length);assert.equal(JSON.stringify(items),before);
 assert.deepEqual(labels.map(q=>Number(q.text)).sort((a,b)=>a-b),items.map(f=>f.number));
 assert.ok(labels.every(q=>q.font===15&&q.leaderAnchor&&['left','right'].includes(q.column)));
 for(const side of ['left','right']){const rows=labels.filter(q=>q.column===side);for(let i=1;i<rows.length;i++){assert.ok(rows[i].y-rows[i-1].y>=31);assert.ok(rows[i].leaderAnchor.y>=rows[i-1].leaderAnchor.y)}}
 for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++)assert.ok(!overlap(labels[i].rect,labels[j].rect));
});
test('Administrative numbers follow geography and stay stable when source rows are reordered',()=>{
 const items=[tiny('南',400,500),tiny('东北',450,200),tiny('西北',400,200),tiny('中',420,350)];
 const run=items=>Object.fromEntries(layout('towns').labelLayout(items,t,15).map(q=>[q.f.id,q.text]));
 assert.deepEqual(run(items),{'西北':'1','东北':'2','中':'3','南':'4'});
 assert.deepEqual(run([...items].reverse()),run(items));
});
test('Dense callout rows respect both canvas edges and minimum spacing',()=>{
 const solve=layout().mapOrderedLabelRows;
 const ys=solve([100,101,102,700,701],100,700,40);
 assert.equal(ys.length,5);assert.ok(ys[0]>=100&&ys.at(-1)<=700);
 for(let i=1;i<ys.length;i++)assert.ok(ys[i]-ys[i-1]>=40);
 assert.equal(solve([1,2,3],0,20,30),null);
});
test('Council detail pieces use full names rather than lookup numbers or inherited district numbers',()=>{
 const f={...tiny('local',400,400),name:'盐埕区',number:8,parentDistrictId:'council:64000:08'};
 const q=layout().labelLayout([f],t,15)[0];
 assert.equal(q.text,'盐埕区');assert.equal(q.numeric,false);assert.equal(q.districtNumber,undefined);assert.ok(q.leaderAnchor);
});

test('Long township callouts on the correct side are shortened without losing names',()=>{
 const begin=app.indexOf('function mapLeaderSegments('),end=app.indexOf('\nfunction mapOrthogonalLeader',begin);
 const shorten=app.slice(app.indexOf('function townShortenCrossSideCallouts('),app.indexOf('\nfunction townNameLabelLayout'));
 const solve=new Function('leaderFrames','leaderIn','leaderOverlap','leaderCross','regionContains',
  app.slice(app.indexOf('function leaderCross('),app.indexOf('\n/* A shared orthogonal'))+'\n'+app.slice(begin,end)+'\n'+shorten+';return townShortenCrossSideCallouts')(
   ()=>[],(x,y,b)=>x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3],overlap,null,
   (f,x,y)=>x>=f.box[0]&&x<=f.box[2]&&y>=f.box[1]&&y<=f.box[3]);
 const f={id:'urban',box:[390,290,410,310]},q={f,text:'城区',font:15,x:100,y:100,rect:[80,85,120,115],
  column:'left',calloutLane:'perimeter',leaderAnchor:{x:400,y:300},
  leaderPoints:[[400,300],[150,300],[150,100],[120,100]]};
 const labels=[q];solve(labels,[f],t,{left:390,right:800},area,null,15,2.4);
 assert.equal(labels.length,1);assert.equal(q.text,'城区');assert.equal(q.font,15);
 assert.equal(q.calloutLane,'local-near');
 const distance=q.leaderPoints.slice(1).reduce((s,p,i)=>s+Math.hypot(p[0]-q.leaderPoints[i][0],p[1]-q.leaderPoints[i][1]),0);
 assert.ok(distance<100);assert.ok(q.rect[2]<390);
});

test('Only county township maps may use lookup numbers; other levels use full names and leaders',()=>{
 const small={id:'urban',name:'放不下的行政区',county:'高雄市',center:[410,310],box:[400,300,420,320]};
 const large={id:'rural',name:'大树区',county:'高雄市',center:[600,400],box:[530,330,670,470]};
 for(const level of ['counties','towns','villages'])for(const office of ['mayor','township']){
  const solver=layout(level,{workspaceMode:'prediction',fillMode:'prediction',predictionOffice:office,predictionScale:'overlay'});
  const labels=solver.labelLayout([small,large],t,15);
  assert.equal(labels.length,2);
  const numbered=labels.find(q=>q.f.id===small.id),named=labels.find(q=>q.f.id===large.id);
  assert.equal(numbered.numeric,level==='towns');assert.equal(numbered.text,level==='towns'?'1':small.name);
  if(level!=='towns')assert.ok(numbered.leaderAnchor,'Full name requires a connected exterior callout');
  assert.equal(named.text,large.name);assert.equal(named.numeric,false);
 }
});

test('Green Island, Orchid Island and Liuqiu retain full names centred beneath their islands',()=>{
 for(const [county,name]of [['台东县','绿岛乡'],['台东县','兰屿乡'],['屏东县','琉球乡']]){
  const f={id:name,name,county,center:[410,310],box:[408,307,412,313]};
  const label=layout('towns',{county}).labelLayout([f],t,15)[0];
  assert.equal(label.text,name);assert.equal(label.numeric,false);assert.equal(label.islandTownBottom,true);
  assert.equal(label.x,410);assert.ok(label.rect[1]>313);assert.equal(label.leaderAnchor,undefined);
 }
});

test('Overlapping extreme polygons retain all district identifiers in export coverage without overlapping map labels',()=>{
 const items=Array.from({length:15},(_,i)=>({...tiny('d'+(i+1),400,300+i*4),number:i+1,name:'第'+(i+1)+'选区'}));
 const labels=layout().labelLayout(items,t,15);
 for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++)assert.ok(!overlap(labels[i].rect,labels[j].rect));
 const begin=app.indexOf('function exportLabelCoverage('),end=app.indexOf('// Export-only detail maps',begin);
 assert.ok(begin>=0&&end>begin);
 const coverage=new Function('state','featureElectorate','districtMapNumber','exportNumberRows',app.slice(begin,end)+';return exportLabelCoverage')(
  {level:'council',county:'高雄市'},()=> 'regional',f=>String(f.number),[]);
 const map={querySelectorAll:()=>labels.map(q=>({hasAttribute:()=>false,getAttribute:()=>q.f.id}))};
 const unplaced=coverage(items,map);
 assert.equal(new Set([...labels.map(q=>q.f.id),...unplaced.map(q=>q.id)]).size,items.length);
 assert.ok(unplaced.every(q=>q.value==='第'+items.find(f=>f.id===q.id).number+'选区'));
});

test('Live index retains unplaced names without inventing numbers or contaminating export keys',()=>{
 const begin=app.indexOf('let mapNumberRows=[]'),end=app.indexOf('function mapNumberNameCounts',begin);
 const run=new Function('featureElectorate','state',app.slice(begin,end)+';return {recordUnplacedMapLabels,mapNumberRecord,mapNumberSorted,rows:()=>mapNumberRows,exportRows:()=>exportNumberRows,beginExport:()=>{exportNumberRows=[]}}')(()=> 'regional',{level:'towns',county:'高雄市'});
 const a={id:'a',name:'甲区',county:'高雄市'},b={id:'b',name:'乙区',county:'高雄市'},c={id:'c',name:'丙区',county:'高雄市'};
 run.recordUnplacedMapLabels([a,b,c],[{f:a},{f:b}]);run.mapNumberRecord(b,1);
 assert.deepEqual(run.mapNumberSorted(run.rows()).map(r=>[r.id,r.number]),[['b','1'],['c','—']]);
 run.recordUnplacedMapLabels([a,b,c],[{f:a},{f:b}]);assert.equal(run.rows().length,2);
 run.beginExport();run.recordUnplacedMapLabels([a,b,c],[]);assert.deepEqual(run.exportRows(),[]);
});

test('Unplaced index entries never advance the numeric reference sequence',()=>{
 const solver=layout('towns');
 const town=tiny('next',450,350);
 const start=app.indexOf('function mapNumberRecord('),end=app.indexOf('function mapNumberNameCounts',start);
 const body=src.replace('let mapNumberRows=[],exportNumberRows=null,exportLabelExpected=null;',"let mapNumberRows=[{number:'1'},{number:'—'}],exportNumberRows=null,exportLabelExpected=null;");
 const state={level:'towns',county:'高雄市',labels:true,legend:{show:false}};
 const run=new Function('state','data','featureElectorate','shownLabel','regionContains','leaderOverlap','leaderIn','contentArea','sceneSpec','legendBox','svgEl','paint','$','identityPanelsActive','view','leaderFrames','boundaryOffice',body+';return labelLayout')(state,{counties:[]},()=> 'regional',f=>f.name,(f,x,y)=>x>=f.box[0]&&x<=f.box[2]&&y>=f.box[1]&&y<=f.box[3],overlap,(x,y,b)=>x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3],()=>area,()=>({height:900}),()=>null,()=>{},()=>{},()=>null,()=>false,{},()=>[],()=>state.level);
 assert.equal(run([town],t,15)[0].text,'2');
});
