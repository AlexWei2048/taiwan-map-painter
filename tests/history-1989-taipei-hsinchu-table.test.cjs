'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const coverage=require('../history-coverage.js'),map=require('../history-early-mayor-map.js');
const norm=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const proof='sources/history-expansion/mayor-1989-taipei-hsinchu-table1.json';
function review(change=()=>{}){
 return coverage.loadEarlyLocalCoverage('mayor',1989,norm,async p=>{
  const data=JSON.parse(fs.readFileSync(path.resolve(__dirname,'..',p),'utf8'));
  if(p===proof)change(data);
  return {ok:true,json:async()=>data};
 });
}
test('1989 county returns, original party cells and archive records remain distinct',async()=>{
 const out=await review(),r=map.records(out.all.earlyMayor1989,norm);
 for(const [county,area,count,votes] of [['新北市／台北县','台北县',6,1284441],['新竹市','新竹市',4,135070]]){
  const e=out.counties.find(c=>c.county===county),xs=r.filter(x=>x.county===area);
  a.equal(e.status,'core');a.equal(e.rosterVerified,true);a.equal(e.verificationStatus,'partial');
  a.equal(xs.length,count);a.equal(xs.reduce((s,x)=>s+x.votes,0),votes);
  a.equal(xs.filter(x=>x.elected).length,1);
  a.deepEqual(xs.map(x=>x.number),Array.from({length:count},(_,i)=>i+1));
  a.deepEqual(xs.filter(x=>norm(x.party)==='无党籍').map(x=>x.number),count===6?[1,2,5]:[2,3]);
  if(count===6){a.equal(e.townRows,174);a.equal(e.mayorTaipeiTownArchive.candidates.filter(x=>x.printed_nomination==='無').length,3);}
  else a.equal(e.earlyMayor1989[0].candidates.filter(x=>x.source_party_as_printed===null).length,2);
 }
 a.equal(out.all.status,'conflict');
 a.equal(out.counties.find(x=>x.county==='嘉义市').status,'conflict');
 a.equal(out.counties.find(x=>x.county==='南投县').status,'partial_verified');
});
test('1989 table definition and individual rows must match before applying the decision',async()=>{
 for(const change of [p=>p.study.definition='',p=>p.study.sha256='',p=>p.study.definitionPage=122,p=>p.rows[0][6]='民提',p=>p.rows[6][5]++,p=>p.rows.pop(),p=>p.date='1993-11-27'])
  await a.rejects(review(change),/表1提名/);
});
