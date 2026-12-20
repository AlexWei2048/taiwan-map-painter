const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),C=require('../history-by-election-core.js');
const read=p=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
const key='by:legislative:2023-01-08:台北市:3';
test('historical reference lookup never falls back to nearby contests or regular elections',()=>{
 assert.equal(C.villageReference(key).count,62);
 assert.notEqual(C.villageReference('by:legislative:2019-01-27:台北市:2')?.file,C.villageReference(key).file);
 for(const id of [key.replace('2023','2019'),key.replace(':3',':2'),key.replace('by:','regular:'),'constructor',null])assert.equal(C.villageReference(id),null);
});
test('all complete reference maps join the exact official return, never an out-of-scope or duplicate unit',()=>{
 const contests=[[key,62,115800],[key.replace('2023-01-08:台北市:3','2023-03-04:南投县:2'),143,91460],['by:legislative:2022-01-09:台中市:2',90,171251],['by:legislative:2019-03-16:金门县:all',37,24803],['by:legislative:2019-03-16:台南市:2',179,133587],['by:legislative:2019-03-16:新北市:3',103,109318],['by:legislative:2019-03-16:彰化县:1',119,91803],['by:legislative:2019-01-27:台北市:2',63,80798],['by:legislative:2015-02-07:彰化县:4',164,96831],['by:legislative:2015-02-07:台中市:6',72,78060],['by:legislative:2015-02-07:南投县:2',142,75692],['by:legislative:2013-01-26:台中市:2',92,133059],['by:legislative:2011-03-05:台南市:4',99,80009],['by:legislative:2011-03-05:高雄市:4',72,77242],['by:legislative:2009-09-26:云林县:2',178,126297],['by:legislative:2010-02-27:嘉義县:2',178,84589],['by:legislative:2009-03-28:台北市:6',53,94186],['by:legislative:2010-02-27:桃園县:3',73,96004],['by:legislative:2010-01-09:台中县:3',64,115111]];
 for(const [id,count,valid] of contests){
  const m=C.villageReference(id),d=read(m.returns),g=read(m.file);
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'..',m.file))).digest('hex'),m.sha256);
  const all=C.villageReferenceRows(d,g);
  assert.equal(all?.length,count);assert.equal(all.reduce((n,v)=>n+v.unit.turnout.valid,0),valid);
  assert.equal(new Set(all.map(r=>r.shape.id)).size,count);assert.equal(d.mapRenderable,false);
  for(const bad of [[...g.slice(1),g[1]],g.slice(1),[{...g[0],nameOfficial:'不存在里'},...g.slice(1)]])assert.equal(C.villageReferenceRows(d,bad),null);
  assert.equal(C.villageReferenceRows({...d,contestId:id+'x'},g),null);
 }
});

test('Kinmen and Wuqiu have separate viewports but retain a single result scope',()=>{
 const id='by:legislative:2019-03-16:金门县:all',m=C.villageReference(id),rows=C.villageReferenceRows(read(m.returns),read(m.file));
 const panels=C.villageReferencePanels(id,rows);
 assert.deepEqual(panels.map(p=>p.rows.length),[35,2]);
 assert.deepEqual(panels[1].rows.map(r=>r.shape.id).sort(),['09020060001','09020060002']);
 assert.equal(new Set(panels.flatMap(p=>p.rows).map(x=>x.shape.id)).size,37);
 assert.deepEqual(C.villageReferencePanels(id,panels[1].rows).map(x=>x.rows.length),[2]);
 assert.deepEqual(C.villageReferencePanels(id,panels[0].rows.slice(0,8)).map(x=>x.rows.length),[8]);
});

test('2015 reference maps do not overwrite geometries for 2019–2023 contests',()=>{
 for(const [old,newer] of [['彰化县:4','2019-03-16:彰化县:1'],['台中市:6','2022-01-09:台中市:2'],['南投县:2','2023-03-04:南投县:2']]){
  const target=C.villageReference('by:legislative:2015-02-07:'+old);
  assert.equal(target?.version,'2014 年 9 月版');
  assert.notEqual(target.file,C.villageReference('by:legislative:'+newer).file);
 }
 const refs=read('assets/by-election-village-reference/2015-10309/10008.json');
 assert.equal(refs.find(x=>x.id==='10008040005').nameOfficial,'硘磘里');
});

test('2013 Taichung D2 reference limits Dali to Donghu and Xihu',()=>{
 const m=C.villageReference('by:legislative:2013-01-26:台中市:2'),g=read(m.file);
 assert.deepEqual(g.filter(x=>x.town==='大里區').map(x=>x.nameOfficial).sort(),['東湖里','西湖里'].sort());
 assert.notEqual(m.file,C.villageReference('by:legislative:2022-01-09:台中市:2').file);
});
