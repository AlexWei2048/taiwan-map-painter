'use strict';
const fs=require('fs'),A=require('node:assert/strict'),path=require('path'), crypto=require('crypto');
const root=process.argv[2],read=p=>JSON.parse(fs.readFileSync(path.join(root,p)));
const translate=require(path.join(root,'assets/opencc.js')).Converter({from:'t',to:'cn'});
const N=s=>s.normalize('NFC').trim().replaceAll('臺','台');
const local='assets/village-elections/2026-council-plains/67000.json',geom='assets/map-villages-current-2.json';
const shard=read(local),features=read(geom).filter(x=>x.county==='台南市'),raw=JSON.parse(fs.readFileSync('tainan.geojson'));
const official=new Map(),runtime=new Map(features.map(x=>[x.id,x])),area=new Map();
A.equal(runtime.size,features.length);
for(const f of raw.features){
 const z=f.properties;
 A.equal(z.COUNTYCODE,'67000');A.ok(!official.has(z.VILLCODE));
 official.set(z.VILLCODE,z);
 if(z.VILLNAME){const k=N(z.TOWNNAME)+'|'+N(z.VILLNAME);area.set(k,(area.get(k)||0)+1);}
}
const single=shard.units.filter(x=>x.unitType==='village'),joint=shard.units.filter(x=>x.unitType==='combined');
const k=(t,v)=>N(t)+'|'+N(v);
const combined=new Set(joint.flatMap(x=>x.printedVillageLabels.map(v=>k(x.townOfficial,v))));
const authorityURL='https://data.tainan.gov.tw/Resource/496ee2db-8883-486b-b947-1d7250ba5a26';
const shortAlias={
 '67000350024':['公[塭]里','公塭里','公󻕯里'],
 '67000350003':['[塭]南里','塭南里','󻕯南里'],
 '67000180018':['[那]拔里','𦰡拔里','𦰡拔里'],
 '67000140004':['[檨]林里','檨林里','檨林里']
};
const authorityBytes=fs.readFileSync('tainanvilcode.csv');
const authorityHash=crypto.createHash('sha256').update(authorityBytes).digest('hex');
A.equal(authorityHash,'72d954b7067f0fdbd2c7fc6e3bf282cd063be8827a4a1645e008b08b83cdcb00');
const authorityRows=authorityBytes.toString('utf8').replace(/^\uFEFF/,'').trim().split(/\r?\n/).slice(1).map(l=>l.split(','));
const aliases=[];
const ids=new Set(),maps={},held=[];
for(const u of single){
 const id=u.referenceMapId,n=k(u.townOfficial,u.nameOfficial),s=official.get(id),r=runtime.get(id);
 const alias=shortAlias[id],authority=authorityRows.filter(z=>z[3]===id);
 const okAlias=Boolean(alias&&s&&r&&authority.length===1&&s.VILLNAME===alias[0]&&u.nameOfficial===alias[1]&&authority[0][2]===alias[2]&&authority[0][0]===s.COUNTYCODE&&authority[0][1]===s.TOWNCODE&&area.get(k(u.townOfficial,s.VILLNAME))===1);
 const why=!s||!r?'shape_missing':ids.has(id)?'duplicate_reference':combined.has(n)?'overlapping_joint_labels':!okAlias&&area.get(n)!==1?'not_unique_official_label':
  N(s.TOWNNAME)!==N(u.townOfficial)||(!okAlias&&N(s.VILLNAME)!==N(u.nameOfficial))||s.TOWNCODE!==r.townId?'official_code_scope_conflict':
   r.town!==u.town||r.name!==u.name||!r.d||(!okAlias&&N(translate(s.VILLNAME))!==r.name&&N(s.VILLNAME)!==r.name)?'runtime_label_conflict':null;
 if(why){held.push({id:u.id,reference:u.referenceMapId,reason:why});continue;}
 maps[u.id]=[id,r.name];ids.add(id);if(okAlias)aliases.push({id,unit:u.id,officialMapLabel:s.VILLNAME,cityRegisterLabel:authority[0][2],returnLabel:u.nameOfficial,townCode:s.TOWNCODE});
}
const proof={local,geom,source:'https://data.gov.tw/dataset/7438',sourceDate:'2026-11-26',authorityURL,authorityHash,aliases,sourceZipSHA256:'892e12fb56b081fb5463f5c13a6b67ee48d658250b9b877250a5f809bcd9023d',isLegalElectionDayBoundary:false,officialFeatures:official.size,runtimeFeatures:runtime.size,single:single.length,combined:joint.length,refs:Object.keys(maps).length,held,priorShardSHA256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,local))).digest('hex'),unitCodes:maps};
A.equal(aliases.length,4);
fs.writeFileSync('tainan-plains-reference-proof.json',JSON.stringify(proof,null,2)+'\n');
console.log(JSON.stringify({...proof,unitCodes:undefined}));
