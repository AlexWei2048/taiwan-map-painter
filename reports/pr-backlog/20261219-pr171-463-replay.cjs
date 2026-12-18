'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const [repo,live,originals]=process.argv.slice(2).map(p=>path.resolve(p));
const read=(d,p)=>fs.readFileSync(path.join(d,p));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const proof=JSON.parse(read(repo,'reports/pr-backlog/20261219-pr171-463-scoped-closure.json'));
for(const {path:p,blob} of proof.archives){
 const b=read(repo,p);assert.equal(crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),blob,p);
}
for(const s of proof.sources)assert.equal(sha(read(originals,new URL(s.url).pathname.split('/').pop())),s.sha256,s.url);
for(const [p,h] of Object.entries(proof.publicFiles)){assert.equal(sha(read(repo,p)),h,p);assert.equal(sha(read(live,p)),h,p);}
const asset='sources/history-expansion/national-assembly-by-elections-staging.json';
const runtime=require(path.join(live,'history-coverage.js')).assemblyByElectionCoverage(JSON.parse(read(live,asset)));
const id='1993-10-02|臺中縣|第三選舉區';
const matches=runtime.records.filter(r=>r.id===id);
assert.equal(matches.length,1);
const [r]=matches;
const expected=[['蘇秀姃','女','中國國民黨',36278,true],['周家齊','男','民主進步黨',34566,true]];
assert.deepEqual(r.candidates.map(x=>[x.name,x.gender,x.party,x.votes,x.elected]),expected);
const csv=read(repo,'sources/history-expansion/research/1993-assembly-taichung-d3-by-election/official-winners.csv').toString().trim().split(/\r?\n/).slice(1).map(s=>s.split(','));
assert.deepEqual(csv.map(a=>[a[6],a[7],a[8],Number(a[9]),a[10]==='true']),expected);
assert.ok(r.candidates.every(x=>x.number===null&&x.incumbent===null));
assert.deepEqual(Object.values(r.statistics),[null,null,null,null]);
assert.deepEqual([r.archiveOnly,r.rosterComplete,r.tickets,r.town,r.townVotes,r.townsEvidence.geometryVerified],[true,false,'pending','pending',null,false]);
assert.deepEqual(r.towns,['沙鹿鎮','龍井鄉','大肚鄉','烏日鄉','梧棲鎮','清水鎮']);
const audit=JSON.parse(read(repo,proof.gapAudit));
const a=audit.records.find(x=>x.id===id);
assert.equal(a.rosterExplicitlyIncomplete,true);assert.equal(a.townVotes,false);assert.equal(a.missingStatistics.length,4);
console.log(JSON.stringify({archivalFiles:proof.archives.length,originals:proof.sources.length,publicExact:Object.keys(proof.publicFiles).length,verifiedWinners:expected.length,netNew:0,roster:'incomplete'}));
