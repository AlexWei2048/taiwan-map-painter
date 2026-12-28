const {test}=require('node:test'),assert=require('node:assert/strict');
const N=require('../candidate-name-normalization.js'),raw=require('../assets/opencc.js').Converter({from:'t',to:'cn'});
const convert=s=>N.convert(s,raw);
test('Preserve documented 乾 names from historical source spellings and current display names',()=>{
 for(const [official,display] of N.pairs){assert.equal(convert(official),display);assert.equal(convert(display),display)}
 assert.equal(convert('候選人：蕭文乾'),'候选人：萧文乾');
});
test('Only documented legacy aliases are corrected; real 干 and normal words remain',()=>{
 const snapshot=require('../assets/history-2022.json');
 for(const [wrong,correct] of Object.entries(N.aliases)){
  const records=snapshot.candidacies.filter(c=>c.candidate_name===wrong||c.candidate_name===correct);
  assert.equal(records.length,1);
  assert.equal(convert(records[0].candidate_name),correct);
  assert.equal(convert(records[0].candidate_name_official),correct);
 }
 assert.equal(convert('多烈-尤干'),'多烈-尤干');assert.equal(convert('乾燥'),'干燥');
});

test('Correct previously cached name strings without changing unrelated text',()=>{
 const mayor=require('../assets/history-trend-summary-v1/mayor-0.json');
 const township=require('../assets/history-trend-summary-v1/township-0.json');
 const cache=JSON.stringify([mayor,township]);
 // National 1998 township aggregate is intentionally withheld after the court correction;
 // both names are still preserved, exactly spelled, in their underlying original returns.
 const original=require('../assets/history-local-1998.json');
 const held={'陈明干':['陈明乾','陳明乾','1998-township:台中县:regional:沙鹿镇:3',7973],'江瑞干':['江瑞乾','江瑞乾','1998-township:新竹县:regional:尖石乡:3',1422]};
 for(const [wrong,correct] of Object.entries(N.cachedAliases)){
  assert.equal(N.correct(wrong),correct);
  if(!Object.hasOwn(held,wrong)){assert.ok(cache.includes('"name":"'+wrong+'"'));continue;}
  const [name,official,id,votes]=held[wrong],row=original.candidacies.find(c=>c.candidacy_id===id);
  assert.ok(row);assert.equal(row.candidate_name,name);assert.equal(row.candidate_name_official,official);assert.equal(row.votes,votes);assert.equal(convert(official),correct);assert.equal(convert(name),correct);
  const originalRow=original.rows.find(r=>r.type==='township'&&r.name===name&&r.votes===votes&&r.number==='3');assert.ok(originalRow);
  assert.ok(!cache.includes('"name":"'+wrong+'"'));
  for(const level of ['county','town']){const rows=township.years['1998'][level].voteRows;assert.equal(rows.length,1);assert.equal(rows[0].complete,false);assert.equal(rows[0].reason,'同范围有效票未能对账');assert.equal(rows[0].valid,null);assert.deepEqual(rows[0].votes,{});assert.equal(rows[0].candidateDetails,undefined);}
 }
 assert.equal(N.correct('魏耀干 · 乾燥 · 多烈-尤干'),'魏耀乾 · 乾燥 · 多烈-尤干');
});

test('Preserve 乾 in the nested 1994 Hsinchu council archive',()=>{
 const archive=require('../assets/history-local-1994-council.json');
 const district=archive.districts.find(d=>d.county==='新竹縣'&&d.number===4);
 const row=district.candidates.find(c=>c[0]===3);
 assert.equal(row[1],'莊乾槿');assert.equal(row[2],3463);
 assert.equal(convert(row[1]),'庄乾槿');assert.equal(convert('庄乾槿'),'庄乾槿');
});

test('1998 scoped runtime results preserve unaffected candidate and confirmed judicial vote',()=>{
 const J=require('../history-jianshi-recount.js'),Core=require('../history-core.js'),W=require('../history-workspace.js');
 const raw=require('../assets/history-local-1998.json'),data=J.adjudicate(raw),idx=Core.index(data),base={year:1998,office:'township',electorate:'all'};
 for(const [county,area,name,votes,initial] of [
  ['台中县','1998-township:台中县:regional:沙鹿镇','陈明乾',7973,null],
  ['新竹县','1998-township:新竹县:regional:尖石乡','江瑞乾',1423,1422]
 ]){
  for(const scope of ['county','town']){
   const selection={...base,scope,county,...(scope==='town'?{area}:{})},out=W.overviewRegionData(idx,selection);
   assert.ok(out);const row=out.result.candidacies.find(c=>c.candidacy_id===area+':3');
   assert.ok(row);assert.equal(row.candidate_name,name);assert.equal(row.votes,votes);
   if(initial!==null){assert.equal(row.initial_opening_votes,initial);assert.equal(out.judicialPartialScope,true);assert.equal(row.elected_official,null);}
   else{assert.equal(out.judicialPartialScope,false);assert.equal(row.elected_official,false);}
   const csv=W.historyCsv(out.result,selection);assert.ok(csv.includes(name));assert.ok(csv.includes('"'+votes+'"'));
  }
 }
});
