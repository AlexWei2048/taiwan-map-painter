'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const H=require('../history-coverage'),norm=require('../assets/opencc').Converter({from:'t',to:'cn'});
const read=p=>JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p.split('?')[0])));
const fetcher=mutate=>async p=>({ok:true,json:()=>{const d=read(p);mutate?.(d,p);return d}});
const run=mutate=>H.loadEarlyLocalCoverage('mayor',1989,norm,fetcher(mutate));
for(const [key,original,values,page] of [['新竹县','新竹縣',[98569,94411],118],['原台中市','臺中市',[131924,207959],121]]){
 test(key+' checks both candidates and leaves turnout and town fields open',async()=>{
  const out=await run(),e=out.counties.find(c=>c.county===key),d=e.earlyMayor1989[0];
  a.equal(e.status,'core');a.equal(e.verificationStatus,'partial');a.equal(e.rosterVerified,true);
  a.equal(e.mayorRollReview.printedPage,page);
  a.deepEqual(e.mayorRollReview.dispatch.map(r=>r[1]),[...values].sort((a,b)=>b-a));
  a.deepEqual(d.candidates.map(c=>c.votes),values);
  a.equal(d.candidates.find(c=>c.elected).name,e.mayorRollReview.dispatch[0][0]);
  for(const k of ['registered_voters','ballots_cast','valid_votes','invalid_votes'])a.equal(d[k],null);
  a.equal(e.townRows,0);a.equal(out.all.status,'conflict');
 });
 test(key+' offsetting vote edits cannot pass despite unchanged sum',async()=>{
  let hit=false;
  try{
   const out=await run((s,p)=>{
    if(!p.endsWith('mayor-1989-secondary-staging.json'))return;
    const xs=s.contests.find(c=>c.county===original).candidates;
    xs[0].votes++;xs[1].votes--;hit=true;
   });
   a.notEqual(out.counties.find(c=>c.county===key).status,'core');
  }catch(err){a.match(err.message,/核验|核对|不符|对账|校验|当选|来源|票数|原件/)}
  a.ok(hit);
 });
}
