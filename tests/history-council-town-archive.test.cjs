'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const Local=require('../history-local.js'),crypto=require('node:crypto');
const root=path.join(__dirname,'..');
const years=[1998,2002,2005,2006,2009,2010,2014,2018,2022];
for(const year of years)test('Council town detail validates all candidates and preserves base '+year,()=>{
 const raw=fs.readFileSync(path.join(root,'assets',year===2022?'history-2022.json':'history-local-'+year+'.json'));
 const s=JSON.parse(raw),a=JSON.parse(fs.readFileSync(path.join(root,'assets','history-council-town-'+year+'.json')));
 assert.equal(a.baseSnapshotSha256,crypto.createHash('sha256').update(raw).digest('hex'));
 const before=JSON.stringify(s);const by=Local.validateCouncilTownArchive(s,a);
 assert.equal(Object.keys(by).length,a.contests.length);assert.equal(JSON.stringify(s),before);
 assert.equal(Object.values(by).reduce((n,c)=>n+c.rows.length,0),a.contests.reduce((n,c)=>n+c.rows.length,0));
 const bad=structuredClone(a);bad.contests[0].rows[0].votes++;
 assert.throws(()=>Local.validateCouncilTownArchive(s,bad),/对账/);
 const dup=structuredClone(a);dup.contests[0].rows.push(dup.contests[0].rows[0]);
 assert.throws(()=>Local.validateCouncilTownArchive(s,dup),/重复/);
});

 test('1994 partial council town archives reconcile 69 contests and 1058 rows without mutating primary data',async()=>{
  const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
  const fetcher=async url=>({ok:true,json:async()=>read(url.split('?')[0])});
  const shard=await Local.loadCycle(1994,'council',fetcher);
  const before=JSON.stringify(shard);
  const municipal=read('sources/history-1994-municipal-council-town.json'),single=read('sources/history-1994-single-town-council.json');
  const a=Local.assemble1994CouncilTownArchive(shard,municipal,single),by=Local.validateCouncilTownArchive(shard,a);
  assert.equal(Object.keys(by).length,69);
  assert.equal(Object.values(by).reduce((n,c)=>n+c.rows.length,0),1058);
  assert.equal(JSON.stringify(shard),before);
  const uncovered=shard.contests.find(c=>c.election_id==='1994-council-counties'&&!by[c.contest_id]);assert.ok(uncovered);
  const bad=structuredClone(a);bad.contests[0].rows[0].votes++;
  assert.throws(()=>Local.validateCouncilTownArchive(shard,bad),/对账/);
  const dropped=structuredClone(a);dropped.contests.pop();
  assert.throws(()=>Local.validateCouncilTownArchive(shard,dropped),/覆盖/);
  const renamed=structuredClone(single);renamed.districts[0].candidates[0].name+='误';
  assert.throws(()=>Local.assemble1994CouncilTownArchive(shard,municipal,renamed),/对账/);
  assert.deepEqual(await Local.loadCouncilTownArchive(shard,fetcher),by);
 });

 test('1994 municipal regional council township turnout reconciles all 23 profiles and retains the erroneous Xinxing subtotal',async()=>{
 const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
 const fetcher=async url=>({ok:true,json:async()=>read(url.split('?')[0])});
 const shard=await Local.loadCycle(1994,'council',fetcher);
 const municipal=read('sources/history-1994-municipal-council-town.json'),single=read('sources/history-1994-single-town-council.json');
 const archive=Local.assemble1994CouncilTownArchive(shard,municipal,single),by=Local.validateCouncilTownArchive(shard,archive);
 const profiles=Object.values(by).flatMap(a=>a.town_profiles||[]);
 assert.equal(profiles.length,23);assert.equal(profiles.reduce((n,p)=>n+p.station_count,0),901);
 const x=profiles.find(p=>p.town==='新兴区');assert.deepEqual([x.registered_voters,x.ballots_cast,x.valid_votes,x.invalid_votes],[47784,38306,37360,946]);assert.equal(x.original_town_subtotal.valid_votes,111266);
 const bad=structuredClone(archive);bad.contests[0].town_profiles[0].registered_voters++;
 assert.throws(()=>Local.validateCouncilTownArchive(shard,bad),/投票统计/);
 });
