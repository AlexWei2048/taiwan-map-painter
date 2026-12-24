// node scripts/check-governor-direct.cjs <cache directory> [--fetch]
// Compare direct CEC town rows, published site rows and whole original village groups.
const fs=require('node:fs'),path=require('node:path'),a=require('node:assert/strict'),{createHash}=require('node:crypto');
const pins=require('../reports/research-handoffs/20261222-1994-governor/direct-pins.json').filter(([n])=>n.endsWith('-D.json'));
const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const d=require('../assets/history-governor-1994.json');
const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
const sum=rows=>rows.reduce((v,r)=>v.map((n,i)=>n+r[i]),Array(9).fill(0));
const hash=b=>createHash('sha256').update(b).digest('hex');
async function main(){
 const cache=process.argv[2];fs.mkdirSync(cache,{recursive:true});
 a.equal(pins.length,42);
 const data={},proof={pins:[],rows:[]};let groups=0;
 for(const [file,url,h] of pins){
  const dest=path.join(cache,file);
  if(!fs.existsSync(dest)&&process.argv.includes('--fetch')){
   const r=await fetch(url);a.ok(r.ok,url);fs.writeFileSync(dest,Buffer.from(await r.arrayBuffer()));
  }
  const buf=fs.readFileSync(dest);a.equal(hash(buf),h);proof.pins.push([url,h]);
  const key=url.split('/').pop().split('.')[0],x=JSON.parse(buf);a.deepEqual(Object.keys(x),[key]);
  for(const r of x[key]){
   const id=[r.prv_code,r.city_code,r.area_code,r.dept_code,r.li_code].join('_');
   const row=data[id]??={name:r.area_name,co:r.ris_prv_code+r.ris_city_code,votes:{}};
   a.equal(row.name,r.area_name);a.equal(row.co,r.ris_prv_code+r.ris_city_code);
   if(file.includes('tickets')){
    a.ok(!(r.cand_no in row.votes));a.equal(norm(r.cand_name),d.candidacies.find(c=>+c.ballot_number===r.cand_no).candidate_name);
    row.votes[r.cand_no]=r.ticket_num;
   }else{a.ok(!row.stats);row.stats=[r.votable_population,r.vote_ticket,r.valid_ticket,r.invalid_ticket]}
  }
 }
 const counties=new Map();
 for(const [id,r] of Object.entries(data)){
  const s=counts(r.co),us=s.units.filter(u=>u.originalTownKey.join('_')===id);
  a.ok(us.length,id);a.ok(us.every(u=>norm(u.townOfficial)===norm(r.name)&&u.formalParentTown===us[0].formalParentTown),id);
  const town=us[0].formalParentTown;
  a.deepEqual(Object.keys(r.votes),['1','2','3','4','5']);
  const v=[...r.stats,...Object.values(r.votes)];
  a.deepEqual(sum(us.map(u=>[...fields.map(f=>u.statistics[f]),...d.candidacies.map(c=>Object.fromEntries(u.votes)[c.candidacy_id])])),v,id);
  groups+=us.length;proof.rows.push([s.county,town,...v]);
 }
 function counts(co){
  if(!counties.has(co))counties.set(co,require('../assets/village-elections/1994-governor-regional/'+co+'.json'));
  return counties.get(co)
 }
 a.equal(groups,6563);a.equal(proof.rows.length,336);a.equal(counties.size,21);
 const all=[];
 for(const p of [...d.townProfiles,...d.countyProfiles]){
  const rows=proof.rows.filter(r=>r[0]===p.county&&(!p.town||r[1]===p.town));
  a.ok(rows.length&&(!p.town||rows.length===1),p.county+p.town);
  const votes=d.rows.filter(r=>r.county===p.county&&(r.town||'')===(p.town||'')).sort((a,b)=>a.number-b.number);
  a.deepEqual(votes.map(r=>r.number),['1','2','3','4','5']);
  const values=sum(rows.map(r=>r.slice(2)));
  a.deepEqual([...fields.map(f=>p[f]),...votes.map(r=>r.votes)],values);
  if(!p.town)all.push(values);
 }
 a.deepEqual(sum(all),[...fields.map(f=>d.national[f]),...d.candidacies.map(c=>c.votes)]);
 const json=JSON.stringify(proof);console.log(groups,proof.rows.length,all.length,hash(json));
 fs.writeFileSync('sources/history-expansion/governor-1994-direct-returns.json',json+'\n');
}
main().catch(e=>{console.error(e);process.exitCode=1});
