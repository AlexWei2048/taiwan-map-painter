'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p)),json=p=>JSON.parse(read(p)),gz=p=>JSON.parse(zlib.gunzipSync(read(p)));
const parent=json('assets/history-2026.json'),manifest=json('assets/village-elections/manifest.json'),dataset=manifest.datasets.find(d=>d.id==='2026-council-regional');
const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const sum=a=>a.reduce((x,y)=>x+y,0),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function archive(p){const b=zlib.gunzipSync(read(p)),out=new Map();for(let i=0;i+512<=b.length;){const h=b.subarray(i,i+512);if(h.every(x=>!x))break;const name=h.subarray(0,100).toString().split('\0')[0].split('/').pop(),size=parseInt(h.subarray(124,136).toString().replace(/\0/g,'').trim(),8);assert.ok(Number.isInteger(size)&&size>=0);if(h[156]===48||h[156]===0){assert.ok(!out.has(name));out.set(name,b.subarray(i+512,i+512+size));}i+=512+Math.ceil(size/512)*512;}return out}
function rows(b){return [...b.toString('utf8').matchAll(/<tbody[^>]*>([\s\S]*?)<\/tbody>/gi)].flatMap(x=>[...x[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map(t=>[...t[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(c=>c[1].replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').trim())))}
const specs=[{co:'10020',folder:'2026-chiayi-city-regional-council-villages',scope:'2026-chiayi-city-mayor-village-returns/0110020.json',archives:['ballot-pages-01.tgz','ballot-pages-02.tgz'],pages:227,units:84,stations:221,cells:1569},{co:'10018',folder:'2026-hsinchu-city-regional-council-villages',scope:'2026-hsinchu-city-mayor-village-returns/0110018.json',archives:Array.from({length:5},(_,i)=>'cec-source-0'+(i+1)+'.tar.gz'),pages:374,units:122,stations:359,cells:1413}];
const risProofPath='sources/history-expansion/research/2026-ris-cec-official-village-code-467/evidence.json',aliasProofPath='sources/history-expansion/research/2026-ris-cec-two-pua-village-code/regional-ballot-evidence.json';
const risProof=json(risProofPath),aliasProof=json(aliasProofPath);
function gitBlob(b){return crypto.createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex')}
function verifyOriginalUnprintedCode(shard,file){
 const rows=risProof.shards.find(p=>p.path===file),alias=aliasProof.accepted.filter(p=>p.path===file),original=structuredClone(shard);
 assert.ok(rows);assert.equal(rows.good.length+alias.length,shard.units.length);
 for(const [i,u] of shard.units.entries()){
  const r=rows.good.find(r=>r.id===u.id),v=alias.find(r=>r.unitId===u.id);
  assert.equal(Number(!!r)+Number(!!v),1,u.id);
  assert.equal(u.sourceCode,(r||v).code);assert.equal(u.sourceCodeStatus,'official_ris_election_period_corroborated');assert.equal(u.cecTownId,(r||v).cecDept);assert.equal(u.cecVillageId,(r||v).cecLi);
  assert.deepEqual(u.sourceCodeEvidence,{kind:'official_ris_cec_election_period',proofFile:r?risProofPath:aliasProofPath,risMonths:['11509','11510','11511'],electionDate:'2026-11-28'});
  assert.equal(u.nameOfficial,r?r.village:v.nameOfficial);assert.equal(u.townOfficial,(r||v).town);assert.equal(u.countyOfficial,(r||v).county);assert.deepEqual(u.stationIds,(r||v).stationIds);
  original.units[i].sourceCode=null;original.units[i].sourceCodeStatus='not_in_source_pending';delete original.units[i].sourceCodeEvidence;
 }
 assert.equal(gitBlob(Buffer.from(JSON.stringify(original,null,2)+'\n')),{'10018':'cdbbae38dee37290f54b80eda13dbc6fd38fdc73','10020':'4df9ea2ec9c06b0aaa4b35e5cfb2accdca5f827a'}[shard.countyCode]);
 return original;
}
const source='sources/history-expansion/research/',map=new Map([2,4].flatMap(i=>json('assets/map-villages-current-'+i+'.json')).map(x=>[x.id,x]));
for(const s of specs)test('2026 regional council original replay and formal village shard '+s.co,()=>{
 const d=source+s.folder+'/',p=dataset.counties.find(x=>x.code===s.co),shard=json(p.file),v=gz(d+'village-returns.json.gz'),st=gz(d+'station-returns.json.gz'),cross=json(d+'crosscheck.json');
 const sourceManifest=s.co==='10020'?json(d+'source-manifest.json'):gz(d+'source-manifest.json.gz'),scopePath=source+s.scope,scope=json(scopePath);
 assert.equal(hash(read(scopePath)),sourceManifest[s.scope.split('/').pop()].sha256);
 const pages=new Map();for(const file of s.archives)for(const [name,bytes] of archive(d+file)){assert.ok(!pages.has(name));assert.equal(hash(bytes),sourceManifest[name].sha256,name);pages.set(name,rows(bytes));}
 assert.equal(pages.size,s.pages);assert.equal(shard.units.length,s.units);assert.equal(v.length,s.units);assert.equal(st.length,s.stations);assert.equal(p.units,s.units);
 const byStation=new Map(st.map(x=>[x.station,x])),byScope=new Map(),seen=new Set(),byCandidate=new Map(parent.candidacies.map(c=>[c.contest_id+':'+c.ballot_number,c]));
 for(const t of scope.depts)for(const li of t.lis)for(const b of li.tboxs){assert.ok(!byScope.has(b.tboxNo));byScope.set(b.tboxNo,[t.deptCode,li.liCode,li.liName,b.ScopeLiName,b.neighbor]);}
 assert.equal(byScope.size,st.length);assert.equal(byStation.size,st.length);
 for(const x of st){assert.deepEqual(byScope.get(x.station),[x.townCecId,x.villageCecId,x.village,x.village,x.neighborRaw]);const raw=pages.get(x.source.votePage),stat=pages.get(x.source.statsPage).find(y=>y[0]===x.station);assert.equal(raw.length,Object.keys(x.candidateVotes).length);assert.ok(stat);fields.forEach((k,i)=>assert.equal(Number(stat[i+1].replace(/,/g,'')),x.statistics[k]));const ids=new Set();for(const row of raw){const c=byCandidate.get(x.contestId+':'+row[1]);assert.ok(c);assert.ok(!ids.has(c.candidacy_id));ids.add(c.candidacy_id);assert.equal(c.candidate_name_official,row[2]);assert.equal(c.gender,row[3]);assert.equal(x.candidateVotes[c.candidacy_id],Number(row[4].replace(/,/g,'')));}assert.equal(sum(Object.values(x.candidateVotes)),x.statistics.valid_votes);assert.equal(x.statistics.valid_votes+x.statistics.invalid_votes,x.statistics.ballots_cast);assert.ok(x.statistics.ballots_cast<=x.statistics.registered_voters);}
 const originalUnprinted=verifyOriginalUnprintedCode(shard,p.file);
 const byVillage=new Map(v.map(x=>[x.referenceMapId,x]));assert.equal(byVillage.size,v.length);assert.equal(sum(shard.units.map(u=>u.votes.length)),s.cells);
 for(const u of shard.units){const x=byVillage.get(u.referenceMapId),g=map.get(u.referenceMapId);assert.ok(x&&g);assert.equal(g.county,u.county);assert.equal(g.name,u.name);assert.equal(g.town,u.town);assert.equal(u.nameOfficial,x.village);assert.equal(u.contestId,x.contestId);assert.deepEqual(u.statistics,x.statistics);assert.deepEqual(Object.fromEntries(u.votes),x.candidateVotes);assert.deepEqual(u.stationIds,x.stationNumbers);assert.equal(originalUnprinted.units.find(z=>z.id===u.id).sourceCode,null);assert.equal(originalUnprinted.units.find(z=>z.id===u.id).sourceCodeStatus,'not_in_source_pending');assert.equal(u.boundaryStatus,'missing');assert.equal(u.comparability,'unverified');const sr=u.stationIds.map(id=>{assert.ok(!seen.has(id));seen.add(id);const a=byStation.get(id);assert.ok(a);assert.equal(a.referenceMapId,u.referenceMapId);assert.equal(a.contestId,u.contestId);return a});for(const k of fields)assert.equal(sum(sr.map(a=>a.statistics[k])),u.statistics[k]);for(const [id,n] of u.votes)assert.equal(sum(sr.map(a=>a.candidateVotes[id])),n);}
 assert.equal(seen.size,st.length);
 for(const d of cross.districtChecks){const c=parent.contests.find(x=>x.contest_id===d.contestId),us=shard.units.filter(x=>x.contestId===d.contestId);assert.ok(c);for(const k of fields)assert.equal(sum(us.map(x=>x.statistics[k])),c[k]);for(const [id,n] of Object.entries(d.candidateVotes)){const ca=parent.candidacies.find(x=>x.candidacy_id===id);assert.equal(ca.votes,n);assert.equal(sum(us.map(x=>Object.fromEntries(x.votes)[id])),n);const rr=parent.rows.filter(x=>x.type==='council'&&x.county===shard.county&&x.district===c.district_name&&x.electorate==='regional'&&x.level==='town'&&x.town===us[0].town&&x.candidateId===id);assert.equal(rr.length,1);assert.equal(rr[0].votes,n);}}
 assert.equal(dataset.coverage.includedCounties,dataset.counties.length);assert.equal(dataset.coverage.expectedCounties,22);
});
