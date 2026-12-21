const fs=require('fs'),C=require('../release/history-village-core.js'),path=require('path');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),at=p=>read(path.join('release',p)),reg=at('assets/village-geography.json');
const o={};function key(u){return [u.townCode,u.id.split(':').at(-1),u.nameOfficial].join('|')}
for(const code of Object.keys(read('party2016/scope.json').counties)){
 const x=at('assets/village-elections/2016-president-regional/'+code+'.json'),y=read('party2016/'+code+'.json');
 const plan=C.shardGeometrySelection(reg,x);const fs=plan.files.flatMap(at),r=C.shardReferenceMatches(x,fs);
 const m=new Map(x.units.filter(u=>u.unitType==='village'&&r.has(u.id)).map(u=>[key(u),r.get(u.id)]));
 const joins={},h=[];
 for(const u of y.units){
  const f=m.get(key(u));if(!f||u.unitType!=='village'){h.push([u.id,u.nameOfficial,u.unitType]);continue}
  if(!f.d||f.townId!==u.townCode||f.county!==u.county)throw Error(u.id);
  joins[u.id]=f.id;
 }
 if(new Set(Object.values(joins)).size!==Object.keys(joins).length)throw Error(code);
 o[code]={version:plan.version,date:plan.date,legal:reg.versions.find(v=>v.version===plan.version)?.exactElectionDayBoundary,units:Object.keys(joins).length,knownPresidentSingles:m.size,joins,holds:h,aliases:y.units.flatMap(u=>{const f=m.get(key(u));return joins[u.id]&&f.nameOfficial!==u.nameOfficial?[[u.id,f.id,u.nameOfficial,f.nameOfficial]]:[]})};
 console.log(code,plan.version,plan.date,y.units.length,o[code].units,h.length,o[code].aliases);
}
fs.writeFileSync('party2016/reference-proof.json',JSON.stringify(o)+'\n');
