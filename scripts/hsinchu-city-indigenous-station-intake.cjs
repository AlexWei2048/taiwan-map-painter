'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),prefix='assets/village-precincts/';
const manifestFile=prefix+'2026-council-indigenous-10018-intake.json';
const read=p=>fs.readFileSync(path.join(root,p)),json=p=>JSON.parse(read(p));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const scope={
 plains:{id:'council:10018:06',sheet:'第6選舉區',expected:[1753,879,840,39],n:718},
 mountain:{id:'council:10018:07',sheet:'第7選舉區',expected:[1838,1018,1002,16],n:1795},
};
function audit(){
 const m=json(manifestFile),h=json('assets/history-2026.json'),out={};
 const zip=read(m.sourceWorkbook.path), src=read(m.sourceResearch.path);
 assert.equal(sha(zip),m.sourceWorkbook.gzipSha256);
 assert.equal(sha(require('node:zlib').gunzipSync(zip)),m.sourceWorkbook.sha256);
 assert.equal(sha(src),m.sourceResearch.gzipSha256);
 assert.deepEqual(Object.keys(m.groups).sort(),['10018:mountain','10018:plains']);
 for(const [b,v] of Object.entries(scope)){
  const g=m.groups['10018:'+b],file=prefix+'2026-council-'+b+'-10018.json';assert.equal(g.file,file);
  assert.equal(sha(read(file)),g.sha256);
  const f=json(file),official=h.contests.filter(c=>c.election_id==='2026-council'&&c.contest_id.startsWith('council:10018:')&&c.electorate===b);
  assert.deepEqual(official.map(c=>c.contest_id),[v.id]);assert.equal(f.schemaVersion,2);
  assert.deepEqual([f.office,f.countyCode,f.ballot,f.date,f.noVillageAllocation],['council','10018',b,'2026-11-28',true]);
  assert.equal(f.source.hsinchuCity.sha256,m.sourceWorkbook.sha256);
  assert.equal(f.source.hsinchuCity.sourceHead,m.sourceHeads['761']);
  const oldPaths=fs.readdirSync(path.join(root,prefix)).filter(n=>new RegExp('^2026-council-'+b+'(?:-[^/]+)?[.]json$').test(n)&&prefix+n!==file);
  assert.ok(oldPaths.includes('2026-council-'+b+'.json'));
  for(const old of oldPaths){const of=json(prefix+old);assert.ok(Array.isArray(of.stations),old);for(const r of of.stations)assert.ok(r.countyCode!=='10018'&&!r.contestId?.startsWith('council:10018:'),old+' duplicate new county')}
  const roster=h.candidacies.filter(x=>x.contest_id===v.id),nums=new Map(roster.map(r=>[Number(r.ballot_number),r]));
  const total=fields.map(()=>0), sums=new Map(roster.map(c=>[c.candidacy_id,0])),towns=new Set(),seen=new Set(),sourceRows=new Set();let n=0,composite=0,zeros=0;
  for(const s of f.stations){
   assert.equal(s.countyCode,'10018');assert.equal(s.contestId,v.id);assert.equal(s.unitId,null);assert.match(s.station,/^[0-9]{4}$/);assert.ok(!seen.has(s.station));seen.add(s.station);towns.add(s.townOfficial);
   const loc=s.sourceLocator;assert.equal(loc.sheet,v.sheet);assert.equal(s.sourceKey,'hsinchuCity');
   assert.ok(Number.isInteger(loc.row)&&loc.row>=6);
   [loc.row,...loc.continuationRows].forEach((j,i)=>{assert.equal(j,loc.row+i);assert.ok(!sourceRows.has(j));sourceRows.add(j)});
   const combined=Boolean(loc.continuationRows.length);composite+=Number(combined);
   assert.equal(s.scopeStatus,combined?'source_multi_village_unsplit':'source_scope_only_no_village_assignment');
   assert.equal(s.originalLabels.length,loc.continuationRows.length+1);assert.equal(s.originalLabels.join(''),s.originalVillageLabel);
   const q=s.statistics;assert.deepEqual(Object.keys(q).sort(),[...fields].sort());
   fields.forEach((k,i)=>{assert.ok(Number.isSafeInteger(q[k])&&q[k]>=0);total[i]+=q[k]});
   assert.equal(q.valid_votes+q.invalid_votes,q.ballots_cast);assert.ok(q.ballots_cast<=q.registered_voters);
   assert.equal(s.votes.length,roster.length);const per=new Set();let valid=0;
   for(const [id,no,votes,col] of s.votes){const c=nums.get(no);assert.equal(c?.candidacy_id,id);assert.ok(c&&!per.has(no));per.add(no);assert.ok(Number.isSafeInteger(votes)&&votes>=0);assert.equal(col,String.fromCharCode(67+no));valid+=votes;sums.set(id,sums.get(id)+votes);n++;zeros+=Number(votes===0)}
   assert.equal(valid,q.valid_votes);
  }
  assert.deepEqual([...seen].sort(),Array.from({length:359},(_,i)=>String(i+1).padStart(4,'0')));
  assert.deepEqual(total,v.expected);assert.deepEqual(total,fields.map(k=>official[0][k]));
  roster.forEach(c=>assert.equal(sums.get(c.candidacy_id),c.votes,c.candidacy_id));
  assert.deepEqual([towns.size,composite,n,g.stationRows,g.voteCells,g.statisticsFields],[3,4,v.n,359,v.n,1436]);
  out[b]={rows:seen.size,voteCells:n,zeros,statisticsFields:1436,combined:composite,existingShardsChecked:oldPaths.length};
 }
 return out;
}
if(require.main===module)console.log(JSON.stringify(audit()));
module.exports={audit};
