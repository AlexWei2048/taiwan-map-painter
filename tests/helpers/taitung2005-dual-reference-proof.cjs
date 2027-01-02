'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),root=path.join(__dirname,'../..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p))),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const KC='taitungCity2005IndigenousStable84Reference',KG='taitungGuanshan2005Stable30Reference',PC='reports/research-handoffs/20270102-2005-taitung-city-indigenous84/proof.json',PG='reports/research-handoffs/20270102-2005-taitung-guanshan-stable30/proof.json';
function projectTt2005(s,C,keep='old'){
 if(!s[KC]&&!s[KG])return s;
 A.equal(s.year,2005);A.equal(s.countyCode,'10014');A.equal(s.nature,'regular');
 const city={...s},guan={...s},old={...s};delete city[KG];delete guan[KC];delete old[KC];delete old[KG];
 const pC=s[KC]?read(PC):null,pG=s[KG]?read(PG):null,c=pC?.ballots[s.ballot],g=pG?.ballots[s.office+'-'+s.ballot];
 const expected={};let cityCount=0,guanCount=0;
 if(c){A.deepEqual(s[KC],{...c,proofSHA256:hash(fs.readFileSync(path.join(root,PC)))});A.equal(hash(JSON.stringify(old)+'\n'),c.oldShardSHA256);Object.assign(expected,c.unitCodes);cityCount=Object.keys(c.unitCodes).length;A.equal(cityCount,s.ballot==='plains'?46:38);}
 if(g){const pin=s[KG];A.equal(pin.proofFile,PG);A.equal(pin.proofSHA256,hash(fs.readFileSync(path.join(root,PG))));A.equal(pin.oldShardSHA256,g.oldShardSHA256);A.equal(hash(JSON.stringify(old)+'\n'),g.oldShardSHA256);A.deepEqual(pin.unitCodes,Object.fromEntries(g.rows.map(r=>[r.id,r.mapId])));A.equal(pin.exactElectionDayBoundary,false);A.equal(g.rows.length,6);for(const [id,v]of Object.entries(pin.unitCodes)){A.ok(!Object.hasOwn(expected,id)&&!Object.values(expected).includes(v));expected[id]=v;}guanCount=6;}
 const registry=read('assets/village-geography.json'),geo=read(pG?.geometry.file||pC.geometry.path),p=C.shardGeometrySelection(registry,s),p0=C.shardGeometrySelection(registry,old),m=C.shardReferenceMatches(s,geo),m0=C.shardReferenceMatches(old,geo),gg=C.shardCombinedReferences(s,geo),gg0=C.shardCombinedReferences(old,geo),l=C.displayLocations(s,p,geo,m,gg,registry),l0=C.displayLocations(old,p0,geo,m0,gg0,registry);
 A.deepEqual(p,p0);A.equal(p.exactElectionDayBoundary,false);A.deepEqual(gg,gg0);A.equal(m.size,m0.size+cityCount+guanCount);A.equal(l.size,l0.size-guanCount);for(const[id,v]of m0)A.deepEqual(m.get(id),v);for(const[id,v]of Object.entries(expected)){A.equal(m.get(id)?.id,v);A.equal(m.get(id)?.exactElectionDayBoundary,false);}for(const[id,v]of l)A.deepEqual(l0.get(id),v);
 if(c){const mCity=C.shardReferenceMatches(city,geo);A.equal(mCity.size,m0.size+cityCount);for(const[id,v]of mCity)A.deepEqual(m.get(id),v);for(const row of pC.ballotEvidence[s.ballot].hold){A.equal(m.has(row.id),false);A.equal(l.has(row.id),false);}}
 if(g){const mGuan=C.shardReferenceMatches(guan,geo);A.equal(mGuan.size,m0.size+6);for(const[id,v]of mGuan)A.deepEqual(m.get(id),v);for(const row of g.rows){A.equal(l0.get(row.id)?.id,row.mapId);A.equal(l.has(row.id),false);A.deepEqual(s.units.find(u=>u.id===row.id).votes,row.votes);A.deepEqual(s.units.find(u=>u.id===row.id).statistics,row.statistics);}const hold=s.units.find(u=>u.townOfficial==='關山鎮'&&u.nameOfficial==='里壟里');A.ok(hold);A.ok(!m.has(hold.id)&&!l.has(hold.id));}
 return keep==='city'?city:keep==='guan'?guan:old;
}
module.exports={projectTt2005};
