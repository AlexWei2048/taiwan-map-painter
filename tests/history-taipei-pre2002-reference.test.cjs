const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'),crypto=require('node:crypto');
const d=process.env.PRE2002_LOCAL||path.resolve(__dirname,'..');const local=Boolean(process.env.PRE2002_LOCAL);
const load=(p)=>JSON.parse(fs.readFileSync(p,'utf8')),proof=load(local?path.join(d,'pre2002-proof.json'):path.join(d,'reports/research-handoffs/20261223-taipei-pre2002-reference-supplement/pre2002-proof.json'));
const C=require(path.join(d,'history-village-core.js')),g=load(path.join(d,local?'village-geography.json':'assets/village-geography.json'));
const geoPath=path.join(d,local?'63000-pre2002-unchanged-reference.json':'assets/village-history/2011-01-01/63000-pre2002-unchanged-reference.json');
const geo=load(geoPath),old=load(path.join(d,local?'base/pre2010.json':'assets/village-history/2011-01-01/63000-pre2010-reference.json'));
assert.equal(crypto.createHash('sha256').update(fs.readFileSync(geoPath)).digest('hex'),proof.referenceSHA256);
assert.equal(geo.length,370);assert.equal(new Set(geo.map(f=>f.id)).size,370);for(const f of geo){assert.deepEqual(f,old.find(x=>x.id===f.id));assert(f.d.endsWith('Z'))}
let added=0,removed=0,groups=0,positive=0,zero=0;
for(const [key,p] of Object.entries(proof.scopes)){
 const file=path.join(d,local?'base/'+key+'.json':'assets/village-elections/'+key+'/63000.json');
 const s=load(file),m=C.shardReferenceMatches(s,C.usableVillageFeatures(s,geo)),c=C.shardCombinedReferences(s,geo),plan=C.shardGeometrySelection(g,s);
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),p.sourceShardSHA256);
 assert.equal(plan.status,'historical_reference');assert.equal(plan.exactElectionDayBoundary,false);
 assert.equal(m.size,Object.keys(p.unitCodes).length);
 assert.deepEqual(Object.fromEntries([...m].map(([id,f])=>[id,f.id])),p.unitCodes);
 for(const id of p.removedOldUnitIds)assert(!m.has(id));
 for(const u of s.units)if(m.has(u.id)&&!Object.hasOwn(s.historicalReferenceScope.unitCodes,u.id)){if(u.votes.some(v=>v[1]>0))positive++;else zero++}
 assert.equal(c.size,key.endsWith('-plains')||key.endsWith('-mountain')?4:0);
 const broken=structuredClone(s);broken.units.find(u=>m.has(u.id)).nameOfficial='錯誤里';
 assert.equal(C.shardGeometrySelection(g,broken).status,'boundary_pending');assert.equal(C.shardReferenceMatches(broken,geo).size,0);
 const bad=structuredClone(geo);bad.find(x=>x.id===[...m.values()][0].id).townId='bad';assert.equal(C.shardReferenceMatches(s,bad).size,0);
 const wrongG=structuredClone(g);wrongG.taipeiPre2002ReferenceSupplement.sha256='bad';assert.equal(C.shardGeometrySelection(wrongG,s).status,'boundary_pending');
 added+=p.newCount;removed+=p.removedCount;groups+=c.size;
 console.log(key,m.size,c.size,p.newCount,p.removedCount);
}
assert.equal(added,3527);assert.equal(removed,75);assert.equal(groups,8);assert.equal(positive+zero,3527);console.log({added,removed,groups,positive,zero,net:added-removed});
