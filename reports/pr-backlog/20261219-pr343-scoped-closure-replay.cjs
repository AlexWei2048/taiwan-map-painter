'use strict';
// Usage: node reports/pr-backlog/20261219-pr343-scoped-closure-replay.cjs <checkout at reviewed main or newer> <downloaded Pages files>
const a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),p=require('./20261219-pr343-scoped-closure.json');
const [repo,live]=process.argv.slice(2).map(x=>path.resolve(x));a.ok(repo&&live);
const sha=(b,alg='sha256')=>crypto.createHash(alg).update(b).digest('hex');
for(const item of p.archive){
 const b=fs.readFileSync(path.join(repo,item.path));a.equal(sha(Buffer.concat([Buffer.from('blob '+b.length+'\0'),b]),'sha1'),item.blob,item.path);
}
for(const [name,hash] of Object.entries(p.publicExactFiles)){
 const g=fs.readFileSync(path.join(repo,name)),bytes=fs.readFileSync(path.join(live,name));
 a.equal(sha(bytes),hash,name);a.ok(bytes.equals(g),name);
}
const dir=path.join(repo,'sources/history-expansion/research/1994-provincial-final-nine-rosters');
const csv=f=>fs.readFileSync(path.join(dir,f),'utf8').trim().split(/\r?\n/).slice(1).map(s=>s.split(','));
const P=require(path.join(live,'history-provincial-council.js'));
(async()=>{
 const d=await P.load(1994,async href=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(path.join(live,href.split('?')[0]),'utf8'))}));
 a.deepEqual(P.validate(d),[]);
 const prefix='provincial-council:1994:regional:', by=new Map(d.candidacies.map(c=>[c.candidacy_id,c]));
 const variants=new Map(p.displayCorrections.map(([district,n,name])=>[district+':'+n,name]));
 const roster=csv('roster.csv'),seen=new Set(),districts=new Set();let named=0,none=0,blank=0;
 for(const [,district,n,name,gender,party] of roster){
  const k=district+':'+n,c=by.get(prefix+k);a.ok(c&&!seen.has(k),k);seen.add(k);districts.add(district);
  a.equal(c.candidate_name,variants.get(k)??name);a.equal(c.gender,gender);
  if(!party)blank++;else if(party==='無')none++;else {a.equal(c.party_name_official,party,k);named++;}
 }
 a.deepEqual([districts.size,seen.size,named,none,blank],[9,101,71,4,26]);
 const winners=csv('taipei-elected.csv');a.equal(winners.length,12);
 for(const [n,name,votes] of winners){
  const c=by.get(prefix+'01|001:'+n);a.equal(c.candidate_name,name);a.equal(c.votes,Number(votes));a.equal(c.elected_official,true);
 }
 for(const [district,n,name,votes,mirrors,elected] of p.displayCorrections){
  const id=prefix+district+':'+n,c=by.get(id),rows=d.rows.filter(r=>r.candidacy_id===id);
  a.deepEqual([c.candidate_name,c.votes,c.elected_official,rows.length],[name,votes,elected,mirrors]);
  a.ok(rows.every(r=>r.name===name));
 }
 console.log(JSON.stringify({researchPR:343,verifiedRows:seen.size,printedParty:named,explicitNone:none,blank,taipeiWinners:winners.length,exactArchive:p.archive.length,exactPublic:Object.keys(p.publicExactFiles).length}));
})().catch(e=>{console.error(e);process.exitCode=1});
