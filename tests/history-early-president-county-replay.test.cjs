const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const C=require('../history-coverage.js'),P=require('../history-presidential.js'),evidence=require('../reports/coverage-evidence-v2.json');
const fetcher=async url=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',url.split('?')[0])))});
for(const year of [1996,2000,2008,2012]){
 test(year+' county ballot and administrative roster verification, independent of boundary evidence',async()=>{
  const s=await P.load(year,fetcher);
  async function check(shard,read=fetcher){
   const opts=await C.prepareOptions(shard,'president',{evidence,fetcher:read});
   return opts.evidence.entries.filter(x=>x.year===year&&x.office==='president'&&x.county!=='全部地区');
  }
  const rows=await check(s);
  A.equal(rows.length,year<2010?25:22);
  for(const x of rows){
   A.equal(x.sourceVerified,true);A.equal(x.geographyVerified,true);A.equal(x.boundaryVerified,false);
   A.ok(x.voteVerificationReport.endsWith(year+'-county-replay.json'));
  }
  const county='南投县';
  for(const mutate of [
   v=>v.rows.find(r=>r.county===county&&r.level==='town').votes++,
   v=>v.candidacies.find(c=>c.contest_id.endsWith(county)).votes++,
   v=>v.contests.find(c=>c.county_name===county).invalid_votes++,
   v=>v.rows.find(r=>r.county===county).party_official='x',
   v=>v.townProfiles.find(r=>r.county===county).registered_voters++,
   v=>v.rows.find(r=>r.county===county&&r.level==='town').town_official='x',
   v=>v.rows.push(v.rows.find(r=>r.county===county))
  ]){
   const bad=structuredClone(s);mutate(bad);const got=await check(bad);
   A.equal(got.find(r=>r.county===county).sourceVerified,false);A.equal(got.filter(r=>r.sourceVerified).length,rows.length-1);
  }
  for(const broken of [async()=>({ok:false}),async()=>({ok:true,json:async()=>({})})]){
   A.equal((await check(s,broken)).some(x=>x.sourceVerified),false);
  }
 });
}
