// node scripts/check-named-mayor-returns.cjs [directory-for-pinned-NCCU-pages] [--apply]
// --apply only accepts source-verified complete county/election permutations. No village inference.
// Two temporarily unavailable source pairs remain unchanged, awaiting original byte verification.
const deferred=new Set(["1997-10019","2001-10007"]);
const fs=require('node:fs'),a=require('node:assert/strict'),crypto=require('node:crypto'),path=require('node:path');
const proof=require('../reports/research-handoffs/20261223-1997-2001-town-label-adjudication/proof.json');
const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
async function verify(dir,apply=false) {
 const cc=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
 const pages=new Map(),data={},summary={scopes:0,towns:0,votes:0,stats:0};
 async function page(key,url,hash){
  if(!dir)return null;
  if(pages.has(key)){a.equal(hash,pages.get(key).hash);return pages.get(key).rows}
  const file=path.join(dir,key);
  if(!fs.existsSync(file)){
   const res=await fetch(url);a.ok(res.ok,url);fs.mkdirSync(dir,{recursive:true});
   fs.writeFileSync(file,Buffer.from(await res.arrayBuffer()));
  }
  const buf=fs.readFileSync(file);
  a.equal(crypto.createHash('sha256').update(buf).digest('hex'),hash,key);
  const rows=buf.toString().split(/<tr[^>]*>/i).map(t=>cc(t.replace(/<[^>]+>/g,' ').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n)).replace(/&nbsp;/g,' ')).trim().split(/\s+/));
  pages.set(key,{hash,rows});return rows;
 }
 if(apply)a.ok(dir,'Original files required');
 for(const [key,{county,heldCycles}] of Object.entries(proof.cycleScreen)){
  if(!heldCycles.length||deferred.has(key))continue;
  const [year,code]=key.split('-'),src=proof.directTownProfiles[key];
  const profiles=await page(key+'-p',src.sourceURL,src.sha256);
  const h=data[year]??=JSON.parse(fs.readFileSync('assets/history-local-'+year+'.json'));
  const village='assets/village-elections/'+year+'-mayor-regional/'+code+'.json';
  const existing=new Set(fs.existsSync(village)?JSON.parse(fs.readFileSync(village)).units.map(u=>u.town):[]);
  const planned=new Map();
  for(const cycle of heldCycles){
   const evidence=proof.diagnostic[key];
   a.deepEqual(cycle.map(t=>evidence[t].formalWrongLabelCandidate).sort(),cycle.slice().sort());
   for(const t of cycle){
    const d=evidence[t],name=d.currentNCCUPageName;
    a.ok(!planned.has(t));if(apply)a.ok(!existing.has(t),key+t);
    a.ok(d.directNCCUStatsExact&&d.directNCCUVotesExact);
    a.equal(name,t==='头份镇'?'头份市':t);
    a.deepEqual(src.rawTownProfiles[name],d.originalStats);
    const votes=await page(key+'-v',d.directNCCUVoteUrl,d.directNCCUVoteSHA256);
    if(profiles){
     const area=county+name;
     a.deepEqual(profiles.filter(r=>r[0]===area).map(r=>r.slice(1,5).map(Number)),[d.originalStats],area);
     const raw=votes.filter(r=>r[0]===area);
     a.equal(raw.length,Object.keys(d.originalVotes).length,area);
     a.deepEqual(Object.fromEntries(raw.map(r=>[String(Number(r[2])),Number(r[3])])),d.originalVotes,area);
    }
    const [reg,cast,valid,invalid]=d.originalStats;
    a.ok(reg>=cast);a.equal(cast,valid+invalid);
    a.equal(valid,Object.values(d.originalVotes).reduce((n,v)=>n+v,0));
    const label=apply?d.formalWrongLabelCandidate:t;
    const p=h.townProfiles.filter(r=>r.office==='mayor'&&r.county===county&&r.town===label);
    const rows=h.rows.filter(r=>r.type==='mayor'&&r.level==='town'&&r.county===county&&r.town===label);
    a.equal(p.length,1);a.deepEqual(fields.map(f=>p[0][f]),d.originalStats,key+label);
    a.equal(rows.length,Object.keys(d.originalVotes).length);
    a.deepEqual(Object.fromEntries(rows.map(r=>[r.number,r.votes])),d.originalVotes,key+label);
    planned.set(t,d);summary.towns++;summary.votes+=rows.length;summary.stats+=fields.length;
   }
  }
  if(apply){
   for(const r of h.townProfiles)if(r.office==='mayor'&&r.county===county&&planned.has(r.town))
    fields.forEach((f,i)=>r[f]=planned.get(r.town).originalStats[i]);
   for(const r of h.rows)if(r.type==='mayor'&&r.level==='town'&&r.county===county&&planned.has(r.town))
    r.votes=planned.get(r.town).originalVotes[r.number];
  }
  summary.scopes++;
 }
 if(apply)for(const [year,h] of Object.entries(data))fs.writeFileSync('assets/history-local-'+year+'.json',JSON.stringify(h)+'\n');
 return summary;
}
module.exports=verify;
if(require.main===module)verify(process.argv[2],process.argv[3]==='--apply').then(console.log);
