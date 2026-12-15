'use strict';
const fs=require('node:fs'),p=require('node:path'),a=require('node:assert/strict'),h=require('node:crypto');
const root=p.resolve(process.argv[2]),read=f=>JSON.parse(fs.readFileSync(p.join(root,f),'utf8')),
 local=f=>JSON.parse(fs.readFileSync(p.join(__dirname,f),'utf8'));
const candidate=local('incumbency-intake.json'), records=local('incumbency-sources.json');
const verifySource=(key, pattern)=>{
 const item=records[key], bytes=fs.readFileSync(p.join(__dirname,item.rawPath));
 a.equal(h.createHash('sha256').update(bytes).digest('hex'),item.sha256);
 const normalized=bytes.toString('utf8').trim();
 a.match(normalized,pattern);
 if(process.argv[3]) {
  const whole=fs.readFileSync(p.join(process.argv[3],item.fullArchiveFilename));
  a.equal(h.createHash('sha256').update(whole).digest('hex'),item.fullSourceSha256);
  const text=whole.toString('utf8').replace(/<[^>]*>|\s/g,'');
  a.ok(text.includes(normalized),key);
 }
};
verifySource('chukuang',/王大捷先生當選。任期從民國八十三年三月一日起至八十七年二月二十八日/);
verifySource('beigan',/王朝生任期民國87年3月1日至95年3月1日/);
verifySource('gazette',/八十七年三月一日出任鄉長，九十一年再獲連任/);
verifySource('news',/現任鄉長王朝生同額參選/);
const api=require(p.join(root,'history-local.js')), validations=[];
(async()=>{
 for(const c of candidate){
  a.ok(c.termStart<=c.date&&c.date<c.termEnd);
  const dest=c.asset, orig=read(dest);
  const acs=orig.candidacies.map((z,i)=>[z,i]).filter(([z])=>z.candidacy_id===c.id);
  const rs=orig.rows.map((r,i)=>[r,i]).filter(([r])=>r.type==='township'&&r.level==='town'&&r.electorate==='regional'&&r.county==='连江县'&&r.town===c.town&&Number(r.number)===c.ballot&&r.name===c.name);
  a.equal(acs.length,1);a.equal(rs.length,1);
  const [[ac,ci]]=acs,[[rc,ri]]=rs;
  a.deepEqual([ac.candidate_name,Number(ac.ballot_number),ac.votes,rc.votes,ac.incumbent_at_election,rc.incumbent],[c.name,c.ballot,c.votes,c.votes,false,false]);
  const baseline=await api.load(c.year,async f=>({ok:true,json:async()=>read(f.split('?')[0])}));
  a.equal(baseline.candidacies[ci].incumbent_at_election,false);a.equal(baseline.rows[ri].incumbent,false);
  const patched=structuredClone(orig);patched.candidacies[ci].incumbent_at_election=true;patched.rows[ri].incumbent=true;
  // Reload the actual adapter with a fresh module cache, without writing production files.
  delete require.cache[require.resolve(p.join(root,'history-local.js'))];
  const next=require(p.join(root,'history-local.js'));
  const trial=await next.load(c.year,async f=>({ok:true,json:async()=>f.split('?')[0]===dest?patched:read(f.split('?')[0])}));
  a.equal(trial.candidacies[ci].incumbent_at_election,true);a.equal(trial.rows[ri].incumbent,true);
  // Revert exactly the two fields in the simulation; every other effective value must match.
  trial.candidacies[ci].incumbent_at_election=false;trial.rows[ri].incumbent=false;
  a.equal(JSON.stringify(trial),JSON.stringify(baseline));
  validations.push({id:c.id,date:c.date,physicalFields:[`/candidacies/${ci}/incumbent_at_election`,`/rows/${ri}/incumbent`],
    votes:c.votes,old:false,proposed:true,result:'actual adapter preserves every other effective value'});
 }
 console.log(JSON.stringify(validations,null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
