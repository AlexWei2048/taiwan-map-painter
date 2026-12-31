const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),digest=x=>crypto.createHash('sha256').update(x).digest('hex');
const pin={
 taichung2005Township92Reference:['10006',92,275,'reports/research-handoffs/20261231-2005-taichung-township-sameday92/proof.json','2022fd80afe09e1d3c06522b72dfb9f0652ab7ca481d6296e29da9db28700bdd'],
 pingtung2005Township86Reference:['10013',86,273,'reports/research-handoffs/20261231-2005-pingtung-township-sameday86/proof.json','6f10191c98ce17e3ce42610479a72928292dece7d5a03cd85599dde7af16a816']
};
function verifyAndPriorTaichungPingtung(s,C,provided){
 const keys=Object.keys(pin).filter(k=>s[k]);if(!keys.length)return s;
 a.equal(keys.length,1);const k=keys[0],[co,n,oldCount,file,sha]=pin[k],raw=fs.readFileSync(path.join(root,file));a.equal(digest(raw),sha);
 const p=JSON.parse(raw).pin,old={...s};delete old[k];
 a.deepEqual([s.countyCode,s.year,s.electionDate,s.nature,s.office,s.ballot],[co,2005,'2005-12-03','regular','township','regional']);
 a.deepEqual(s[k],p);a.equal(digest(JSON.stringify(old)+'\n'),p.oldShardSHA256);
 const f=p.files.flatMap(x=>JSON.parse(fs.readFileSync(path.join(root,x))));a.equal(f.length,p.geometryCount);a.equal(digest(JSON.stringify(f)+'\n'),p.geometrySHA256);if(provided)a.deepEqual(provided,f);
 const before=C.shardReferenceMatches(old,f),after=C.shardReferenceMatches(s,f),groups=C.shardCombinedReferences(s,f);a.equal(before.size,oldCount);a.equal(after.size,oldCount+n);a.deepEqual([...after].filter(([id])=>!Object.hasOwn(p.unitCodes,id)),[...before]);a.deepEqual(groups,C.shardCombinedReferences(old,f));
 a.deepEqual(new Map([...after].filter(([id])=>!before.has(id)).map(([id,g])=>[id,g.id])),new Map(Object.entries(p.unitCodes)));
 for(const [id,code] of Object.entries(p.unitCodes)){const u=s.units.find(x=>x.id===id),g=after.get(id);a.ok(u&&g);a.equal(g.id,code);a.equal(g.nameOfficial,u.nameOfficial);a.equal(g.townId,u.townCode);a.equal(g.sourceReportingKey,u.originalReportingKey);a.equal(g.exactElectionDayBoundary,false);}
 return old;
}
module.exports={verifyAndPriorTaichungPingtung};
