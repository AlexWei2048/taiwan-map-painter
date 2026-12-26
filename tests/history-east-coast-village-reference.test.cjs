const test=require('node:test'),a=require('node:assert/strict'),C=require('../history-village-core.js');
const sha='a'.repeat(64), file='assets/village-history/2019-11-21/10015.json';
const version={date:'2019-11-21',version:'1081121',status:'historical_reference',available:true,sha256:sha,source:'official catalogue',attribution:'Source acknowledgement',countyFiles:{'10015':file},electionScope:{'2020-01-11':{legislative:['party','plains']}}};
const s={office:'legislative',ballot:'party',electionDate:'2020-01-11',countyCode:'10015',mapRenderable:false};
test('dated reference is opt-in even for an uncertified vote shard',()=>{
 const r=C.shardGeometrySelection({versions:[version]},s);
 a.equal(r.status,'historical_reference');a.deepEqual(r.files,[file]);a.equal(r.attribution,version.attribution);
});
test('scoped references do not widen to other elections, votes or counties or use current fallback',()=>{
 for(const excluded of [{office:'president'},{electionDate:'2020-01-12'},{countyCode:'10002'},{ballot:'mountain'}])
  a.equal(C.shardGeometrySelection({versions:[version]}, {...s,...excluded}).status,'boundary_pending');
 a.equal(C.geometrySelection({versions:[version]},s.electionDate,s.countyCode).status,'current_reference');
 a.equal(C.shardGeometrySelection({versions:[{...version,available:false}]},s).status,'boundary_pending');
 a.equal(C.shardGeometrySelection({versions:[{...version,electionScope:null}]},s).status,'boundary_pending');
 const unscoped={...version};delete unscoped.electionScope;
 a.equal(C.shardGeometrySelection({versions:[unscoped]},s).status,'boundary_pending');
 a.equal(C.shardGeometrySelection({versions:[unscoped]}, {...s,mapRenderable:true}).status,'historical_reference');
});

test('two dated packages bind only ten published legislative shards and preserve the Hualien combined result',()=>{
 const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
 const bytes=p=>fs.readFileSync(path.join(__dirname,'..',p));
 const read=p=>JSON.parse(bytes(p));
 const sha256=b=>crypto.createHash('sha256').update(b).digest('hex');
 const m=read('assets/village-elections/manifest.json'),registry=read('assets/village-geography.json');
 const v=registry.versions.filter(k=>k.electionScope);a.equal(v.length,95);
 const lanyu=v.filter(k=>['atlas-segis-201101-1994-lanyu-township-corroborated','atlas-segis-201101-1994-lanyu-council-mountain-corroborated'].includes(k.version));a.equal(lanyu.length,2);
 for(const [suffix,scope] of [['township-corroborated',{'1994-01-29':{township:['regional']}}],['council-mountain-corroborated',{'1994-01-29':{council:['mountain']}}]]){const k=lanyu.find(x=>x.version.endsWith(suffix));a.deepEqual(k.electionScope,scope);a.deepEqual(k.countyFiles,{'10014':'assets/village-history/2011-01-01/10014-1994-lanyu-township-reference.json'});a.equal(k.exactElectionDayBoundary,false);}
 const matsu=v.find(k=>k.version==='atlas-segis-201101-1992-lienchiang-village-group-reference');a.deepEqual(matsu.electionScope,{'1992-12-19':{legislative:['regional']}});a.deepEqual(Object.keys(matsu.countyFiles),['09007']);
 const mayor1993=v.find(k=>k.version==='atlas-segis-201101-1993-mayor-bracketed-rosters');a.deepEqual(mayor1993.electionScope,{'1993-11-27':{mayor:['regional']}});a.equal(Object.keys(mayor1993.countyFiles).length,16);
 const president=v.filter(k=>['atlas-segis-201101-2004-presidential-initial-corroborated','atlas-segis-201101-2004-lienchiang-president-whole-group'].includes(k.version));a.equal(president.length,2);for(const k of president)a.deepEqual(k.electionScope,{'2004-03-20':{president:['regional']}});a.deepEqual(Object.keys(president.find(k=>k.version.endsWith('whole-group')).countyFiles),['09007']);
 const taipei=v.find(k=>k.version==='atlas-segis-201101-2001-taipei-indigenous-corroborated');a.deepEqual(taipei.electionScope,{'2001-12-01':{legislative:['plains','mountain']}});a.deepEqual(Object.keys(taipei.countyFiles),['63000']);
 for(const t of v){
  const hashes=Object.entries(t.countyFiles).sort().map(([code,f])=>{const h=sha256(bytes(f));a.equal(h,t.renderSHA256ByCounty[code]);return h});
  a.equal(sha256(hashes.join('')),t.sha256);a.equal(t.exactElectionDayBoundary,false);
 }
 let count=0,singles=0,groups=0;
 for(const d of m.datasets)for(const county of d.counties.filter(x=>['10002','10015'].includes(x.code))){
  const s=read(county.file),plan=C.shardGeometrySelection(registry,s);
  const target=d.office==='legislative'&&(d.year===2016&&d.ballot==='party'||d.year===2020&&['regional','party','plains','mountain'].includes(d.ballot));
  if(!target){a.ok(!v.some(k=>k.version.endsWith('-east-reference')&&k.version===plan.version),county.file);continue}
  count++;a.equal(plan.status,'historical_reference');a.equal(s.mapRenderable,false);a.deepEqual(C.validate(s),[]);
  const features=read(plan.files[0]);const match=C.referenceMatches(s.units,features),combined=C.combinedReferences(s.units,features);
  a.equal(match.size+combined.size,s.units.length,county.file);
  singles+=match.size;groups+=combined.size;
  if(combined.size){
   a.equal(d.year,2016);a.equal(county.code,'10015');a.equal(C.geometryLabel(plan),'历史参考边界 2015-12');
   const [id,f]=combined.entries().next().value,u=s.units.find(x=>x.id===id);
   a.equal(u.nameOfficial,'民治里、民主里');a.deepEqual(f.memberIds.slice().sort(),['10015010011','10015010027']);
   a.equal([...match.values()].filter(x=>f.memberIds.includes(x.id)).length,0);
   a.deepEqual([u.statistics.registered_voters,u.statistics.ballots_cast,u.statistics.valid_votes,u.statistics.invalid_votes],[535,339,332,7]);
   a.equal(u.votes.reduce((n,x)=>n+x[1],0),332);
  }
 }
 a.deepEqual([count,singles,groups],[10,2044,1]);
});
