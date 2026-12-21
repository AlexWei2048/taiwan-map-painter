'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [root,input]=process.argv.slice(2).map(x=>path.resolve(x));
const V=require(root+'/history-village-core.js'),read=p=>JSON.parse(fs.readFileSync(p,'utf8')),at=p=>read(path.join(root,p)),reg=at('assets/village-geography.json');
const audit=read(path.join(input,'provisional-scope.json'));const proof={};
const pairs={};const key=u=>[u.townCode,u.id.split(':').at(-1),u.nameOfficial].join('|');
for(const code of Object.keys(audit)){
 const x=at('assets/village-elections/2016-president-regional/'+code+'.json');
 const target=path.join(input,code+'.json'), y=read(target), plan=V.shardGeometrySelection(reg,x);
 assert.equal(plan.date,'2015-10-01');assert.equal(plan.status,'historical_reference');assert.equal(reg.versions.find(v=>v.version===plan.version).exactElectionDayBoundary,false);
 const got=V.shardReferenceMatches(x,plan.files.flatMap(at));
 const m=new Map(x.units.filter(u=>u.unitType==='village'&&got.has(u.id)).map(u=>[key(u),got.get(u.id)]));
 const joins={},held=[];
 for(const u of y.units){
  const f=m.get(key(u));if(!f||u.unitType!=='village'){held.push([u.id,u.nameOfficial,u.unitType]);continue}
  assert.equal(f.townId,u.townCode);assert.equal(f.county,u.county);assert.ok(f.d);
  joins[u.id]=f.id;
  if(f.nameOfficial!==u.nameOfficial)pairs[u.id]=[code,f.id,u.nameOfficial,f.nameOfficial];
 }
 assert.equal(Object.keys(joins).length,new Set(Object.values(joins)).size);
 proof[code]={map: Object.keys(joins).length,held};
 y.historicalReferenceScope={version:plan.version,date:plan.date,unitCodes:joins};
 fs.writeFileSync(target,JSON.stringify(y)+'\n');
}
fs.writeFileSync(path.join(input,'reference-proof.json'),JSON.stringify({counts:proof,aliases:pairs})+'\n');
console.log(Object.values(proof).reduce((acc,r)=>[acc[0]+r.map,acc[1]+r.held.length],[0,0]),Object.keys(pairs).length);
