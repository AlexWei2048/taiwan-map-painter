'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const crypto=require('node:crypto'),cp=require('node:child_process');
const [root,live,pdf]=process.argv.slice(2).map(p=>path.resolve(p));
const read=(d,p)=>fs.readFileSync(path.join(d,p));
const json=(d,p)=>JSON.parse(read(d,p));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const proof=json(root,'reports/pr-backlog/20261219-pr637-scoped-closure.json');
const evidence=json(root,proof.evidencePath);
for(const v of proof.archives){const b=read(root,v.path);assert.equal(crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),v.blob);}
for(const [p,h] of Object.entries(proof.publicFiles)){assert.equal(sha(read(root,p)),h);assert.equal(sha(read(live,p)),h);}
assert.equal(sha(fs.readFileSync(pdf)),evidence.sources.countyGazette.sha256);
const raw='assets/history-local-1998.json';
cp.execFileSync('python3',[path.join(root,path.dirname(proof.evidencePath),'verify.py'),pdf,path.join(root,raw)],{stdio:'pipe'});
const prefix='1998-council:新竹县:';
(async()=>{
 const seen=new Set(), unavailable=[];
 const ds=await require(path.join(live,'history-local.js')).load(1998,async url=>{
  const p=url.split('?')[0];seen.add(p);const file=path.join(live,p);
  if(!fs.existsSync(file)){unavailable.push(p);return {ok:false,status:404};}
  return {ok:true,status:200,json:async()=>JSON.parse(fs.readFileSync(file,'utf8'))};
 });
 const races=ds.contests.filter(c=>c.contest_id.startsWith(prefix)), rows=ds.candidacies.filter(c=>c.contest_id.startsWith(prefix));
 const wanted=new Map(evidence.incumbencyReview.map(x=>[x.recordId,x]));
 assert.equal(wanted.size,2);assert.equal(rows.length,75);assert.equal(races.length,11);
 const byId=new Map(rows.map(x=>[x.candidacy_id,x]));assert.equal(byId.size,75);
 for(const e of evidence.rows){
  const x=byId.get(e.candidate),v=e.original,patched=wanted.has(e.candidate);
  assert.ok(x,e.candidate);
  assert.deepEqual([x.candidate_name_official,x.gender,x.party_name_official,x.votes,Math.round(x.vote_share*100)/100,x.elected_official],v.slice(0,6));
  assert.equal(x.incumbent_at_election,patched?true:v[6]);
  if(patched){assert.equal(x.incumbent_at_election_original,false);assert.equal(evidence.term13Roster.includes(v[0]),true);}
 }
 for(const c of races){const rr=rows.filter(x=>x.contest_id===c.contest_id);assert.equal(rr.reduce((n,x)=>n+x.votes,0),c.valid_votes);assert.equal(rr.filter(x=>x.elected_official===true).length,c.seats);}
 const elected=rows.filter(x=>x.elected_official===true).length;
 assert.equal(elected,34);assert.equal(evidence.rows.filter(x=>x.original[5]===true).length,elected);
 assert.equal(races.reduce((n,c)=>n+c.seats,0),elected);
 assert.equal(seen.has(raw),true); assert.deepEqual(unavailable,[]);
 console.log(JSON.stringify({pr:637,archives:proof.archives.length,exactPublic:Object.keys(proof.publicFiles).length,rows:rows.length,races:races.length,elected,incumbency:wanted.size}));
})().catch(e=>{console.error(e);process.exitCode=1;});

