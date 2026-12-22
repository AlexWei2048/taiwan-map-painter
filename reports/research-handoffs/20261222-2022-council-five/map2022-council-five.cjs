const path=require('node:path'),assert=require('node:assert/strict'),fs=require('node:fs');
const [root,dir]=process.argv.slice(2).map(x=>path.resolve(x));
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),at=p=>read(path.join(root,p));
const V=require(root+'/history-village-core'),reg=at('assets/village-geography.json');
const scope=read(path.join(dir,'scope.json')),matches={},aliases={};
const key=u=>[u.townCode,u.id.split(':').at(-1),u.nameOfficial].join(':');
for(const k of Object.keys(scope)){
 const code=k.split('-')[1];const m=at('assets/village-elections/2022-mayor-regional/'+code+'.json'), f=path.join(dir,k+'.json'), d=read(f);
 const p=V.shardGeometrySelection(reg,m), g=V.shardReferenceMatches(m,p.files.flatMap(at));assert.equal(p.date,'2022-11-18');assert.equal(p.version,'atlas-111-local-2022');
 const known=new Map(m.units.filter(u=>u.unitType==='village'&&g.has(u.id)).map(u=>[key(u),g.get(u.id)]));
 const refs={},hold=[];
 for(const u of d.units){
  let node=known.get(key(u));if(!node||u.unitType!=='village'||!node.d){hold.push(u.id);continue}
  assert.equal(node.townId,u.townCode);assert.equal(node.county,u.county);
  refs[u.id]=node.id;
  if(u.nameOfficial!==node.nameOfficial)aliases[u.id]=[code,node.id,u.nameOfficial,node.nameOfficial];
 }
 assert.equal(Object.keys(refs).length,new Set(Object.values(refs)).size);
 matches[k]={matched:Object.keys(refs).length,held:hold};
 d.historicalReferenceScope={version:p.version,date:p.date,unitCodes:refs};
 fs.writeFileSync(f,JSON.stringify(d)+'\n');
}
fs.writeFileSync(path.join(dir,'reference.json'),JSON.stringify({matches,aliases})+'\n');
console.log(Object.values(matches).reduce((a,v)=>[a[0]+v.matched,a[1]+v.held.length],[0,0]),Object.keys(aliases).length)
